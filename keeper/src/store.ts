import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import {
  book,
  scene,
  asset,
  attach,
  uid,
  run,
  clone,
  entry,
  branch,
  type Workspace,
  type Book,
  type Run,
  type Scene,
  type Kind,
  type Asset,
} from './model'
import { load, schedule, oldRooms, installGuard, hasPending } from './storage'
export const useDesk = defineStore('desk', () => {
  const data = ref<Workspace>({ version: 1, books: [], runs: [], versions: [] })
  const ready = ref(false),
    error = ref(''),
    editing = ref(''),
    hosting = ref(''),
    selected = ref(''),
    view = ref<'graph' | 'doc' | 'assets'>('graph')
  const category = ref<Kind>('NPC'),
    cardId = ref(''),
    inspect = ref(''),
    locate = ref(0)
  const active = computed(() => data.value.runs.find((r) => r.id === hosting.value))
  const current = computed(
    () => active.value?.snapshot || data.value.books.find((b) => b.id === editing.value)!,
  )
  const node = computed(
    () =>
      current.value.scenes.find((s) => s.id === (active.value?.current || selected.value)) ||
      entry(current.value),
  )
  const card = computed(() => current.value.library.find((a) => a.id === cardId.value))
  const lookup = (id: string) => current.value.library.find((a) => a.id === id)!
  const title = (id: string) => current.value.scenes.find((s) => s.id === id)?.name || '未命名'
  const past = ref<string[]>([]),
    future = ref<string[]>([])
  let before = '',
    last = 0,
    restoring = false
  async function init() {
    try {
      if (navigator.locks)
        await new Promise<void>((resolve, reject) => {
          void navigator.locks
            .request('keeper-editor', { ifAvailable: true }, (lock) => {
              if (!lock) {
                reject(Error('已有工作台打开。请在原标签页继续，或关闭它后刷新。'))
                return
              }
              resolve()
              return new Promise<void>(() => {})
            })
            .catch(reject)
        })
      data.value = await load()
      ready.value = true
      installGuard()
      watch(data, (doc) => schedule(doc), { deep: true })
      if (hasPending()) schedule(data.value)
    } catch (e) {
      error.value = String(e)
    }
  }
  function home() {
    editing.value = ''
    hosting.value = ''
    inspect.value = ''
    view.value = 'graph'
    past.value = []
    future.value = []
  }
  function open(b: Book) {
    home()
    editing.value = b.id
    selected.value = entry(b).id
    before = JSON.stringify(b)
    last = 0
  }
  function create(name: string, system: string) {
    if (!name || !system) return
    const b = book(name)
    b.system = system
    data.value.books.unshift(b)
    open(b)
  }
  function copy(b: Book, suffix = '副本') {
    const next = clone(b)
    next.id = uid()
    next.name += ' · ' + suffix
    next.updated = Date.now()
    data.value.books.unshift(next)
  }
  function resume(r: Run) {
    home()
    hosting.value = r.id
    r.updated = Date.now()
  }
  function start(b: Book) {
    const name = prompt(
      '本次团名',
      b.name + ' · ' + (data.value.runs.filter((r) => r.snapshot.id === b.id).length + 1) + ' 团',
    )?.trim()
    if (name) {
      const r = run(b, name)
      data.value.runs.unshift(r)
      resume(r)
    }
  }
  watch(
    () => (editing.value ? JSON.stringify(current.value) : ''),
    (now) => {
      if (!now || restoring || now === before) return
      if (Date.now() - last > 650) {
        past.value.push(before)
        if (past.value.length > 60) past.value.shift()
      }
      last = Date.now()
      future.value = []
      current.value.updated = last
      before = JSON.stringify(current.value)
    },
  )
  function undo(redo = false) {
    const value = (redo ? future : past).value.pop()
    if (!value) return
    restoring = true
    ;(redo ? past : future).value.push(JSON.stringify(current.value))
    const b: Book = JSON.parse(value)
    data.value.books.splice(data.value.books.indexOf(current.value), 1, b)
    before = value
    last = 0
    restoring = false
  }
  function select(s: Scene, center = false) {
    if (active.value) {
      active.value.trail.push(active.value.current)
      active.value.current = s.id
    } else {
      selected.value = s.id
      if (view.value === 'assets') view.value = 'graph'
      if (center) locate.value++
    }
  }
  function append(copy = false, connect = true) {
    const prev = node.value,
      b = current.value
    const next = copy ? clone(prev) : scene('新场景', prev.chapter)
    next.id = uid()
    next.x = prev.x
    next.y = prev.y + 170
    while (b.scenes.some((s) => Math.abs(s.x - next.x) < 245 && Math.abs(s.y - next.y) < 130)) next.x += 278
    if (copy) {
      next.name += ' · 副本'
      if (next.type === '开始') next.type = '叙事'
      next.routes.forEach((r) => (r.id = uid()))
    } else if (connect) prev.routes.push(branch(next.id))
    b.scenes.push(next)
    select(next, true)
  }
  function removeScene() {
    const s = node.value,
      b = current.value
    if (b.scenes.length < 2 || !confirm('删除「' + s.name + '」以及相连的分支？')) return
    b.scenes = b.scenes.filter((v) => v !== s)
    for (const v of b.scenes) v.routes = v.routes.filter((r) => r.to !== s.id)
    select(entry(b), true)
  }
  function library(kind: Kind, a?: Asset) {
    category.value = kind
    view.value = 'assets'
    cardId.value = a?.id || current.value.library.find((a) => a.kind === kind)?.id || ''
  }
  function addCard(kind: Kind, name = '新' + kind, bind = false) {
    const a = asset(kind, name)
    current.value.library.push(a)
    if (bind) attach(node.value, a)
    library(kind, a)
    return card.value!
  }
  function migrate() {
    const rooms = oldRooms()
    if (!rooms.length) return alert('此账号在本机没有旧团记录')
    if (!confirm('将 ' + rooms.length + ' 个旧团复制为独立存档？原始记录会保留。')) return
    for (const room of rooms) {
      const b = book(room.name)
      b.library = room.clues.map((c) => ({ ...asset('线索', c.text), value: '是' }))
      b.library.forEach((a) => attach(b.scenes[0], a))
      const r = run(b, b.name)
      r.revealed = b.library.filter((_, i) => room.clues[i].revealed).map((a) => a.id)
      r.notes = room.notes
      r.round = room.round
      r.rolls = room.rolls.map((v) => v.time + ' ' + v.detail + ' = ' + v.total)
      r.party = room.participants.map((p) => ({ ...p, id: uid(), status: '' }))
      r.turn = r.party[room.participants.findIndex((p) => p.id === room.currentId)]?.id || ''
      data.value.runs.unshift(r)
    }
  }
  return {
    data,
    ready,
    error,
    init,
    editing,
    hosting,
    selected,
    view,
    category,
    cardId,
    inspect,
    locate,
    active,
    current,
    node,
    card,
    lookup,
    title,
    past,
    future,
    home,
    open,
    create,
    copy,
    resume,
    start,
    select,
    append,
    removeScene,
    library,
    addCard,
    migrate,
    undo,
  }
})
