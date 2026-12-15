<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useDesk } from './store'
import { api } from './storage'
import {
  clean,
  travel,
  meets,
  actor,
  uid,
  scene,
  branch,
  options,
  sound,
  type Route,
  type Asset,
  type Person,
  type Scene,
  isCoc,
  isDnd,
} from './model'
import Picture from './Picture.vue'
import {
  Dices,
  LockKeyhole,
  ArrowRight,
  History,
  Plus,
  X,
  Swords,
  NotebookPen,
  GitFork,
  Check,
  BookOpen,
} from 'lucide-vue-next'
const d = useDesk()
const r = computed(() => d.active!),
  s = computed(() => d.node),
  b = computed(() => d.current)
const vars = computed(() => options(b.value))
const attached = computed(() => s.value.assets.map((link) => d.lookup(link.id)))
const monsters = computed(() => s.value.assets.filter((link) => d.lookup(link.id).kind === '怪物'))
const order = computed(() => [...r.value.party].sort((a, b) => (+b.initiative || 0) - (+a.initiative || 0)))
const detail = ref<HTMLDialogElement>(),
  inspected = computed(() => (d.inspect ? d.lookup(d.inspect) : undefined))
const coc = computed(() => isCoc(b.value.system))
const expression = ref(isDnd(b.value.system) ? '1d20' : '1d100'),
  rolling = ref(false),
  tab = ref('场景'),
  search = ref(''),
  player = ref(''),
  combat = ref(false)
function show(a: Asset) {
  d.inspect = a.id
  detail.value?.showModal()
}
async function roll(expr: string) {
  if (rolling.value || !expr.trim()) return
  rolling.value = true
  const game = r.value
  try {
    const res = await api('generator/roll', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expression: expr }),
    })
    const v = await res.json()
    game.values.roll = String(v.total)
    game.rolls.unshift(expr + '　' + v.detail)
    game.rolls.splice(30)
  } catch {
    alert('暗骰失败，请检查骰式和网络')
  } finally {
    rolling.value = false
  }
}
function go(route: Route) {
  if (!meets(r.value, route) && !confirm('条件尚未满足，仍要进入并应用分支结果？')) return
  travel(r.value, route)
}
function back() {
  const id = r.value.trail.pop()
  if (id) r.value.current = id
}
function improvise() {
  const name = prompt('临时剧情名称')?.trim()
  if (!name) return
  const parent = s.value
  const next = scene(name, '即兴场景', parent.x + 290, parent.y + 170)
  next.secret = prompt('临时提示') || ''
  next.routes.push(branch(parent.id, '回到原场景'))
  parent.routes.push(branch(next.id, name))
  b.value.scenes.push(next)
  d.select(next)
}
function add(name: string, a?: Asset, encounter?: string) {
  if (!name.trim()) return
  r.value.party.push({
    id: uid(),
    name,
    hp: a?.hp || '',
    san: a?.san || '',
    initiative: (coc.value && a?.fields['敏捷']) || a?.initiative || '',
    status: '',
    encounter,
  })
  player.value = ''
  combat.value = true
}
function deployed(id: string) {
  return r.value.deployed.includes(s.value.id + ':' + id)
}
function spawn(link: Scene['assets'][number]) {
  if (deployed(link.id)) return
  const a = d.lookup(link.id)
  for (let i = 1; i <= link.n; i++) add(a.name + (link.n > 1 ? ' ' + i : ''), a, s.value.id)
  r.value.deployed.push(s.value.id + ':' + link.id)
}
function auto() {
  for (const x of monsters.value) if (!x.trigger && x.round <= r.value.round) spawn(x)
}
function begin() {
  r.value.round = 1
  r.value.turn = ''
  combat.value = true
  auto()
}
function finish() {
  if (!confirm('结束遭遇并移除本场景按配置加入的怪物？手动加入的角色会保留。')) return
  const game = r.value
  game.party = game.party.filter((p) => p.encounter !== s.value.id)
  game.deployed = game.deployed.filter((key) => !key.startsWith(s.value.id + ':'))
  game.round = 1
  game.turn = ''
  combat.value = false
}
function next() {
  const game = r.value
  if (!order.value.length) {
    game.round++
    auto()
    return
  }
  let index = order.value.findIndex((x) => x.id === game.turn) + 1
  if (index === order.value.length) {
    game.round++
    auto()
    index = 0
  }
  game.turn = order.value[index]?.id || ''
}
function remove(p: Person) {
  if (r.value.turn === p.id) {
    if (order.value.length > 1) next()
    else r.value.turn = ''
  }
  r.value.party = r.value.party.filter((x) => x.id !== p.id)
}
function condition(key: string) {
  return vars.value.find((v) => v.key === key)?.name
}
watch(
  () => s.value.id,
  () => {
    document.querySelector('.reading')?.scrollTo(0, 0)
    tab.value = '场景'
  },
)
</script>
<template>
  <main class="workspace host">
    <aside class="scroll outline">
      <div class="row">
        <h3 class="grow">主持进度</h3>
        <button title="返回上一场景，保留当前状态" :disabled="!r.trail.length" @click="back">
          <History />
        </button>
      </div>
      <small>模组快照 · {{ b.name }}</small>
      <div class="tabs">
        <button
          v-for="v in ['剧情', '状态']"
          @click="tab = v"
          :class="{ on: v === '剧情' ? tab !== '状态' : tab === v }"
        >
          {{ v }}
        </button>
      </div>
      <template v-if="tab !== '状态'">
        <input v-model="search" placeholder="搜索场景" />
        <template v-for="c in [...new Set(b.scenes.map((x) => x.chapter))]">
          <h4>{{ c }}</h4>
          <button
            class="line"
            v-for="x in b.scenes.filter((n) => n.chapter === c && n.name.includes(search))"
            :class="{ on: x === s }"
            @click="x !== s && d.select(x)"
          >
            <Check v-if="r.trail.includes(x.id)" /><span v-else class="dot" />{{ x.name }}
          </button>
        </template>
        <button class="line" @click="improvise"><Plus />即兴场景</button>
        <hr />
        <h3>获得的线索与物品</h3>
        <template
          v-for="a in b.library.filter((a) => ['线索', '物品'].includes(a.kind) && r.values[a.id] === '是')"
          ><button class="line" @click="show(a)">
            {{ a.name }} <small>{{ r.revealed.includes(a.id) ? '已公开' : '' }}</small>
          </button></template
        >
      </template>
      <template v-else
        ><label v-for="v in vars">{{ v.name }}<input v-model="r.values[v.key]" /></label
      ></template>
    </aside>
    <section class="scroll reading">
      <div class="row">
        <small class="grow">{{ s.chapter }}　/　{{ s.type }}</small
        ><button @click="tab = '状态'">游戏时间 {{ r.values.time }} 分钟</button>
      </div>
      <h1>{{ s.name }}</h1>
      <Picture v-for="a in attached.filter((a) => a.kind === '图片')" :asset="a" />
      <h4><BookOpen /> 玩家可读文本</h4>
      <div class="prose" v-html="clean(s.text)" />
      <div v-if="s.secret" class="hiddenNotes">
        <h4><LockKeyhole /> 守秘人秘密</h4>
        {{ s.secret }}
      </div>
      <button v-if="s.dice" @click="roll(s.dice)"><Dices />检定 {{ s.dice }}</button>
      <div class="row wrapline">
        <button v-for="a in attached.filter((a) => !sound(a.kind) && a.kind !== '图片')" @click="show(a)">
          {{ a.kind }} · {{ a.name }}
        </button>
      </div>
      <template v-if="monsters.length || combat || r.party.length">
        <hr />
        <div class="row wrapline">
          <h3 class="grow"><Swords />遭遇 · 第 {{ r.round }} 轮</h3>
          <button v-if="monsters.length && !monsters.some((x) => deployed(x.id))" @click="begin">
            开始战斗
          </button>
          <button v-if="monsters.some((x) => deployed(x.id))" @click="finish">结束战斗</button>
          <button @click="next">{{ r.turn ? '下一位' : '开始行动' }}</button>
        </div>
        <button class="line" v-for="x in monsters.filter((x) => !deployed(x.id))" @click="spawn(x)">
          手动加入 {{ d.lookup(x.id).name }} × {{ x.n }}
          <small>{{ x.trigger || '第 ' + x.round + ' 轮' }}</small>
        </button>
        <div class="combat labels">
          <span>参战者</span><span>{{ coc ? '敏捷' : '先攻' }}</span
          ><span>HP</span><span>SAN</span><span>状态</span>
        </div>
        <div class="combat" v-for="p in order" :key="p.id" :class="{ on: r.turn === p.id }">
          <strong>{{ p.name }}</strong><input v-model.lazy="p.initiative" /><input v-model="p.hp" /><input
            v-model="p.san"
          /><input v-model="p.status" /><button class="ghost" @click="remove(p)"><X /></button>
        </div>
      </template>
      <hr />
      <h3><GitFork /> 下一步</h3>
      <div v-for="route in s.routes" class="route">
        <button class="line" :class="{ locked: !meets(r, route) }" @click="go(route)">
          <LockKeyhole v-if="!meets(r, route)" />{{ route.label }}<span class="grow" /><span>{{
            d.title(route.to)
          }}</span
          ><ArrowRight />
        </button>
        <small v-for="c in route.when"
          >条件 · {{ condition(c.key) }} {{ c.op }} {{ c.value }}（当前 {{ r.values[c.key] }}）　</small
        >
        <small v-for="c in route.then">结果 · {{ condition(c.key) }} {{ c.op }} {{ c.value }}　</small>
      </div>
      <p v-if="!s.routes.length" class="muted">
        {{ s.type === '结局' ? '已到达结局。' : '还没有分支，可从左侧跳转或添加即兴场景。' }}
      </p>
    </section>
    <aside class="scroll properties">
      <h3><Dices /> 暗骰</h3>
      <div class="row">
        <input v-model="expression" @keyup.enter="roll(expression)" /><button
          @click="roll(expression)"
          :disabled="rolling"
        >
          投掷
        </button>
      </div>
      <div class="row">
        <button v-for="n in [6, 10, 20, 100]" class="grow" @click="roll('1d' + n)">d{{ n }}</button>
      </div>
      <div class="roll" v-for="v in r.rolls.slice(0, 5)">{{ v }}</div>
      <hr />
      <h3>参战角色</h3>
      <div class="row">
        <input v-model="player" placeholder="玩家或临时角色" @keyup.enter="add(player)" /><button
          @click="add(player)"
        >
          加入
        </button>
      </div>
      <button
        v-if="r.party.length"
        class="line"
        @click="
          r.round = 1;
          r.turn = ''
        "
      >
        重置行动轮次
      </button>
      <hr />
      <h3><NotebookPen /> 主持笔记</h3>
      <textarea rows="6" v-model="r.notes" placeholder="记录玩家选择、待办和临场发挥…" />
      <hr />
      <h3>全部素材</h3>
      <details v-for="k in ['NPC', '怪物', '线索', '物品', '图片']">
        <summary>{{ k }}</summary>
        <button class="line" v-for="a in b.library.filter((a) => a.kind === k)" @click="show(a)">
          {{ a.name }}
        </button>
      </details>
    </aside>
  </main>
  <dialog ref="detail">
    <div v-if="inspected" class="stack">
      <div class="row">
        <h2 class="grow">{{ inspected.name }}</h2>
        <button @click="detail?.close()"><X /></button>
      </div>
      <Picture :asset="inspected" />
      <p>{{ inspected.description }}</p>
      <div v-if="inspected.secret" class="hiddenNotes">{{ inspected.secret }}</div>
      <template v-if="actor(inspected.kind)">
        <div class="row">
          HP {{ inspected.hp || '—' }}　SAN {{ inspected.san || '—' }}　{{ coc ? '敏捷' : '先攻' }}
          {{ (coc && inspected.fields['敏捷']) || inspected.initiative || '—'
          }}<button @click="add(inspected.name, inspected)">加入战斗</button>
        </div>
        <div class="row">
          <label
            >存活<select v-model="r.values[inspected.id]">
              <option>是</option>
              <option>否</option>
            </select></label
          ><label>好感度<input v-model="r.values[inspected.id + '-favor']" /></label>
        </div>
        <button v-if="inspected.dice" @click="roll(inspected.dice)">
          <Dices />{{ inspected.dice }}　{{ r.rolls[0] }}
        </button>
      </template>
      <template v-if="['线索', '物品'].includes(inspected.kind)">
        <label
          >获得状态<select v-model="r.values[inspected.id]">
            <option>是</option>
            <option>否</option>
          </select></label
        >
        <label
          ><input type="checkbox" v-model="r.revealed" :value="inspected.id" />
          标记为已公开（仅本团记录）</label
        ></template
      >
      <input v-if="inspected.kind === '变量'" v-model="r.values[inspected.id]" />
      <div v-for="(value, name) in inspected.fields" v-show="value">
        <small>{{ name }}</small>　{{ value }}
      </div>
      <button v-for="link in inspected.links" @click="d.inspect = link.target">
        {{ link.label }} → {{ d.lookup(link.target)?.name }}
      </button>
    </div>
  </dialog>
</template>
