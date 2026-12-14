import { get, set } from 'idb-keyval'
import JSZip from 'jszip'
import {
  allBooks,
  mediaList,
  mediaSchema,
  uid,
  workspace,
  empty,
  type Workspace,
  type Media,
  clone,
} from './model'
import { ref } from 'vue'
const token = localStorage.getItem('trpg_token')
const owner = token ? localStorage.getItem('trpg_draft_owner') : null
const partSize = 524288
export const account = ref('访客')
export const status = ref('读取中…')
export const failure = ref('')
export const blocked = ref(false)
let key = 'keeper.1.' + (owner || 'guest')
let rev = 0,
  dirty = false,
  cloud = false,
  working = false,
  generation = 0
let pending: Workspace | undefined
let timer: number
export async function api(url: string, init: RequestInit = {}) {
  if (token !== localStorage.getItem('trpg_token')) throw Error('账号已切换，请刷新')
  const response = await fetch('/api/' + url, {
    signal: AbortSignal.timeout(30000),
    ...init,
    headers: { ...init.headers, ...(token ? { Authorization: 'Bearer ' + token } : {}) },
  })
  if (!response.ok)
    throw Error(
      response.status === 409
        ? '版本冲突，请先导出备份，再读取云端'
        : response.status === 401
          ? '登录过期，请重新登录'
          : '请求失败 ' + response.status,
    )
  return response
}
type Draft = { rev: number; dirty: boolean; doc: Workspace }
const cache = (doc: Workspace) => set(key, { rev, dirty, doc } satisfies Draft)
export async function load(): Promise<Workspace> {
  let draft = await get<Draft>(key)
  if (token) {
    try {
      const user = await (await api('auth/me')).json()
      account.value = user.nickName
      key = 'keeper.1.' + user.id
      draft = await get<Draft>(key)
      cloud = true
      const res = await api('keeper/workspace')
      const remote = res.status === 204 ? null : await res.json()
      if (!draft?.dirty) {
        rev = remote?.revision || 0
        const doc = remote ? workspace.parse(remote.document) : empty()
        await cache(doc)
        status.value = remote ? '已同步' : '等待编辑'
        return doc
      }
    } catch (e) {
      cloud = false
      if (!draft || !owner || String(e).includes('登录过期'))
        throw Error('无法读取账号工作台，请检查网络或重新登录')
      account.value = '离线草稿'
      failure.value = String(e)
    }
  }
  rev = draft?.rev || 0
  dirty = !!draft?.dirty
  status.value = dirty ? '待同步' : '本机保存'
  return draft ? workspace.parse(draft.doc) : empty()
}
export function schedule(doc: Workspace) {
  pending = doc
  generation++
  status.value = '保存中…'
  clearTimeout(timer)
  timer = window.setTimeout(flush, 300)
}
export function retry(doc: Workspace) {
  schedule(doc)
  void flush()
}
export async function flush() {
  if (working || !pending) return
  working = true
  while (pending) {
    const doc = clone(pending)
    pending = undefined
    const current = generation
    try {
      workspace.parse(doc)
      dirty = !!token
      await cache(doc)
      blocked.value = false
      status.value = dirty ? '本机已存 · 同步中' : '本机已保存'
      if (token) {
        if (!cloud) throw Error('本机已保存，请联网刷新后同步')
        for (const media of mediaList(doc)) await upload(media)
        const res = await api('keeper/workspace', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ revision: rev, document: doc }),
        })
        rev = (await res.json()).revision
        dirty = false
        await cache(doc)
        status.value = '已同步'
      }
      failure.value = ''
    } catch (e) {
      blocked.value = status.value === '保存中…' && generation === current
      status.value = blocked.value ? '保存失败' : '同步暂停'
      failure.value = String(e).slice(0, 120)
    }
  }
  working = false
}
export function installGuard() {
  window.addEventListener('beforeunload', (e) => {
    if (working || pending || blocked.value) {
      e.preventDefault()
      e.returnValue = true
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void flush()
  })
}
export async function resetConflict() {
  if (!cloud || working || !confirm('请确认已导出本地修改。读取云端会替换此设备上的工作台。')) return
  const res = await api('keeper/workspace')
  if (res.status === 204) return
  const remote = await res.json()
  await set(key, { rev: remote.revision, dirty: false, doc: workspace.parse(remote.document) })
  location.reload()
}
export async function saveFile(blob: Blob) {
  const m = mediaSchema.parse({ id: uid(), mime: blob.type, size: blob.size })
  await set(key + m.id, blob)
  return m
}
async function upload(m: Media) {
  if (await get(key + m.id + '.sent')) return
  const local = await get<Blob>(key + m.id)
  if (!local) return
  for (let i = 0; i < m.size; i += partSize)
    await api('keeper/media/' + m.id + '/' + i / partSize, {
      method: 'PUT',
      body: local.slice(i, i + partSize),
    })
  await set(key + m.id + '.sent', true)
}
export async function blobFor(m: Media) {
  const existing = await get<Blob>(key + m.id)
  if (existing) return existing
  const parts: Blob[] = []
  for (let i = 0; i < m.size; i += partSize)
    parts.push(await (await api('keeper/media/' + m.id + '/' + i / partSize)).blob())
  const blob = new Blob(parts, { type: m.mime })
  if (blob.size !== m.size) throw Error('媒体文件不完整')
  await set(key + m.id, blob)
  await set(key + m.id + '.sent', true)
  return blob
}
const urls = new Map<string, string>()
export async function source(m: Media) {
  if (!urls.has(m.id)) urls.set(m.id, URL.createObjectURL(await blobFor(m)))
  return urls.get(m.id)!
}
export async function download(doc: Workspace, name: string) {
  try {
    const data = clone(doc)
    const zip = new JSZip()
    zip.file('keeper.json', JSON.stringify(data))
    for (const m of mediaList(data)) zip.file(m.id, await blobFor(m))
    const a = document.createElement('a')
    a.href = URL.createObjectURL(await zip.generateAsync({ type: 'blob' }))
    a.download = name + '.zip'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  } catch (e) {
    alert('备份失败，请检查素材是否完整。' + e)
  }
}
export async function unpack(file: File) {
  const zip = await JSZip.loadAsync(file)
  const data = workspace.parse(JSON.parse(await zip.file('keeper.json')!.async('string')))
  const ids = new Map<string, string>()
  for (const m of mediaList(data)) {
    const bytes = await zip.file(m.id)!.async('arraybuffer')
    if (bytes.byteLength !== m.size) throw Error('媒体大小不一致')
    const saved = await saveFile(new Blob([bytes], { type: m.mime }))
    ids.set(m.id, saved.id)
  }
  const bookIds = new Map(allBooks(data).map((b) => [b.id, uid()]))
  for (const b of allBooks(data)) {
    b.id = bookIds.get(b.id) || uid()
    for (const a of b.library) if (a.media) a.media.id = ids.get(a.media.id)!
  }
  for (const r of data.runs) r.id = uid()
  for (const v of data.versions) v.id = uid()
  return data
}
export function oldRooms() {
  const raw = localStorage.getItem('trpg_keeper_1:' + (owner || 'guest'))
  if (!raw) return []
  return JSON.parse(raw).rooms as {
    name: string
    round: number
    notes: string
    currentId: number | null
    participants: { id: number; name: string; hp: string; san: string; initiative: string }[]
    clues: { text: string; revealed: boolean }[]
    rolls: { detail: string; total: number; time: string }[]
  }[]
}
export const hasPending = () => dirty
