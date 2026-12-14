<script setup lang="ts">
import { computed, ref, watch, nextTick } from 'vue'
import { useDesk } from './store'
import {
  types,
  categories,
  scene,
  branch,
  attach,
  options,
  paragraphs,
  clean,
  type Scene,
  type Kind,
} from './model'
import {
  ChevronUp,
  ChevronDown,
  Copy,
  Trash2,
  Plus,
  LockKeyhole,
  Link2,
  Search,
  GitFork,
  Paperclip,
  BookOpen,
  FileInput,
  MapPin,
  X,
  ArrowRight,
} from 'lucide-vue-next'
import Graph from './Graph.vue'
import Rich from './Rich.vue'
import Picture from './Picture.vue'
import { api } from './storage'
const d = useDesk()
const s = computed(() => d.node),
  b = computed(() => d.current)
const vars = computed(() => options(b.value))
const search = ref(''),
  batch = ref<HTMLDialogElement>(),
  raw = ref(''),
  kind = ref<Kind>('NPC'),
  target = ref(''),
  resource = ref(''),
  keyword = ref('')
const chapters = computed(() => [...new Set(b.value.scenes.map((x) => x.chapter))])
const listing = computed(() =>
  chapters.value
    .map((name) => ({
      name,
      items: b.value.scenes.filter(
        (x) => x.chapter === name && (x.name + x.text + x.secret + x.chapter).includes(search.value),
      ),
    }))
    .filter((c) => c.items.length),
)
const available = computed(() =>
  b.value.library.filter((a) => a.kind === kind.value && !s.value.assets.some((x) => a.id === x.id)),
)
const batchScenes = computed(() => {
  const result: Scene[] = []
  let chapter = s.value.chapter,
    lines: string[] = [],
    secrets: string[] = [],
    privateText = false
  function finish() {
    const last = result.at(-1)
    if (last) {
      last.text = paragraphs(lines.join('\n').trim())
      last.secret = secrets.join('\n').trim()
      lines = []
      secrets = []
      privateText = false
    }
  }
  for (const line of raw.value.split(/\r?\n/)) {
    if (/^#\s+/.test(line)) chapter = line.slice(2).trim()
    else if (/^##\s+/.test(line)) {
      finish()
      result.push(scene(line.slice(3).trim(), chapter))
    } else if (line.trim() === ':::kp') privateText = true
    else if (line.trim() === ':::') privateText = false
    else if (privateText) secrets.push(line)
    else lines.push(line)
  }
  finish()
  return result
})
function insert() {
  let prev = s.value
  for (const x of batchScenes.value) {
    x.x = prev.x
    x.y = prev.y + 170
    while (b.value.scenes.some((n) => Math.abs(n.x - x.x) < 250 && Math.abs(n.y - x.y) < 128)) x.x += 270
    prev.routes.push(branch(x.id))
    b.value.scenes.push(x)
    prev = x
  }
  d.select(batchScenes.value[0], true)
  raw.value = ''
  batch.value?.close()
}
function shift(step: number) {
  const scenes = b.value.scenes,
    i = scenes.indexOf(s.value)
  if (scenes[i + step]) scenes.splice(i + step, 0, ...scenes.splice(i, 1))
}
function changeType() {
  if (s.value.type === '开始')
    for (const n of b.value.scenes) if (n !== s.value && n.type === '开始') n.type = '叙事'
}
function addLink() {
  if (target.value) {
    s.value.routes.push(branch(target.value))
    target.value = ''
  }
}
function bind() {
  if (resource.value) {
    attach(s.value, d.lookup(resource.value))
    resource.value = ''
  }
}
function chapter() {
  const name = prompt('新章节名称')?.trim()
  if (name) {
    d.append()
    d.node.chapter = name
  }
}
const describe = (id: string) => {
  const a = d.lookup(id)
  d.library(a.kind, a)
}
async function scroll() {
  await nextTick()
  document.getElementById('doc-' + s.value.id)?.scrollIntoView({ block: 'start' })
}
watch([() => d.locate, () => d.view], scroll)
watch(
  () => s.value.id,
  () => {
    target.value = ''
    resource.value = ''
    document.querySelector('.properties')?.scrollTo(0, 0)
  },
)
let glossary: { key: string; title: string; summary: string; content: string }[] = []
async function explain() {
  try {
    if (!glossary.length) glossary = await (await api('keywords')).json()
    const x = glossary.find((x) => x.key === keyword.value.trim() || x.title === keyword.value.trim())
    alert(x ? [x.title, x.summary, x.content].filter(Boolean).join('\n') : '没有找到这个关键词')
  } catch {
    alert('暂时无法连接规则库')
  }
}
</script>
<template>
  <main class="workspace">
    <aside class="scroll outline">
      <div class="row">
        <h3 class="grow">剧情大纲</h3>
        <button title="新章节" @click="chapter">＋ 章</button>
      </div>
      <label class="search"><Search /><input v-model="search" placeholder="搜索场景与正文" /></label>
      <details v-for="c in listing" :key="c.name" open>
        <summary>
          {{ c.name || '未分章' }} <small>{{ c.items.length }}</small>
        </summary>
        <button
          class="line"
          v-for="x in c.items"
          :key="x.id"
          :class="{ on: x === s }"
          @click="d.select(x, true)"
        >
          <span class="dot" /><span class="truncate grow">{{ x.name || '未命名' }}</span
          ><small>{{ x.type }}</small>
        </button>
      </details>
      <button class="line" @click="d.append()"><Plus />后续场景</button>
      <button class="line" @click="batch?.showModal()"><FileInput />批量录入章节</button>
      <hr />
      <h3>模组素材</h3>
      <button v-for="k in categories" class="line" @click="d.library(k)">
        <span class="grow">{{ k }}</span
        ><small>{{ b.library.filter((a) => a.kind === k).length }}</small>
      </button>
    </aside>
    <Graph v-if="d.view === 'graph'" />
    <section v-else class="scroll manuscript">
      <article
        v-for="x in b.scenes"
        :key="x.id"
        :id="'doc-' + x.id"
        :class="{ chosen: x === s }"
        @click="d.select(x)"
      >
        <small>{{ x.chapter }}　/　{{ x.type }}</small>
        <h2>{{ x.name }}</h2>
        <template v-if="x === s"
          ><Rich v-model="x.text" /><label class="secret"
            ><LockKeyhole /> 守秘人秘密<textarea
              v-model="x.secret"
              placeholder="记录真相、触发条件或临场提示…"
            /></label
        ></template>
        <template v-else
          ><div class="prose" v-html="clean(x.text)" />
          <p class="secret">{{ x.secret }}</p></template
        >
      </article>
    </section>
    <aside class="scroll properties">
      <div class="row">
        <h3 class="grow">场景设置</h3>
        <button title="上移" @click="shift(-1)"><ChevronUp /></button
        ><button title="下移" @click="shift(1)"><ChevronDown /></button
        ><button title="复制场景" @click="d.append(true)"><Copy /></button
        ><button class="danger" title="删除场景" :disabled="b.scenes.length === 1" @click="d.removeScene">
          <Trash2 />
        </button>
      </div>
      <input class="big" aria-label="场景名" v-model="s.name" placeholder="场景名称" />
      <div class="row">
        <input list="chapters" v-model="s.chapter" placeholder="所属章节" /><datalist id="chapters">
          <option v-for="name in chapters">{{ name }}</option></datalist
        ><select v-model="s.type" @change="changeType">
          <option v-for="t in types">{{ t }}</option>
        </select>
      </div>
      <template v-if="d.view === 'graph'"
        ><h4><BookOpen /> 玩家可读文本</h4>
        <Rich :key="s.id" v-model="s.text" />
        <h4 class="secret"><LockKeyhole /> 守秘人秘密</h4>
        <textarea v-model="s.secret" placeholder="只有主持人能看到的提示…" />
      </template>
      <label>场景检定骰式<input v-model="s.dice" placeholder="例如 1d100 或 1d20+3" /></label>
      <hr />
      <h3>
        <GitFork /> 剧情分支 <small>{{ s.routes.length }}</small>
      </h3>
      <div class="sub" v-for="(r, i) in s.routes" :key="r.id">
        <div class="row">
          <input v-model="r.label" placeholder="分支标题" /><button
            class="danger ghost"
            title="删除分支"
            @click="s.routes.splice(i, 1)"
          >
            <X />
          </button>
        </div>
        <div class="row">
          <ArrowRight /><select v-model="r.to">
            <option v-for="n in b.scenes" :value="n.id">{{ n.chapter }} · {{ n.name }}</option></select
          ><button
            title="定位目标"
            @click="
              d.select(
                b.scenes.find((n) => n.id === r.to)!,
                true,
              )
            "
          >
            <MapPin />
          </button>
        </div>
        <template v-for="field in ['when', 'then'] as const">
          <div v-for="(rule, j) in r[field]" class="row compact">
            <small>{{ field === 'when' ? '当' : '则' }}</small>
            <select v-model="rule.key">
              <option v-for="v in vars" :value="v.key">{{ v.name }}</option>
            </select>
            <select v-model="rule.op">
              <option
                v-for="v in field === 'when' ? ['等于', '不等于', '≥', '≤', '>', '<'] : ['设为', '增加']"
              >
                {{ v }}
              </option>
            </select>
            <input v-model="rule.value" placeholder="是 / 否" />
            <button class="ghost" @click="r[field].splice(j, 1)"><X /></button></div
        ></template>
        <div class="row">
          <button class="ghost" @click="r.when.push({ key: 'roll', op: '≥', value: '10' })">＋ 条件</button
          ><button class="ghost" @click="r.then.push({ key: 'time', op: '增加', value: '10' })">
            ＋ 结果
          </button>
        </div>
      </div>
      <div class="row">
        <select v-model="target">
          <option value="">选择已有场景…</option>
          <option v-for="x in b.scenes" :value="x.id">{{ x.chapter }} · {{ x.name }}</option></select
        ><button :disabled="!target" @click="addLink"><Link2 />连接</button>
      </div>
      <button class="line" @click="d.append()">＋ 新建后续场景</button>
      <hr />
      <h3><Paperclip /> 关联素材</h3>
      <div v-for="(a, i) in s.assets" :key="a.id" class="sub">
        <div class="row">
          <button class="ghost grow truncate" @click="describe(a.id)">
            {{ d.lookup(a.id).kind }} · {{ d.lookup(a.id).name }}</button
          ><button class="ghost" title="解除关联" @click="s.assets.splice(i, 1)"><X /></button>
        </div>
        <Picture v-if="d.lookup(a.id).kind === '图片'" :asset="d.lookup(a.id)" />
        <template v-if="d.lookup(a.id).kind === '怪物'"
          ><div class="row">
            数量<input
              type="number"
              min="1"
              max="100"
              :value="a.n"
              @change="
                a.n = Math.min(100, Math.max(1, Math.floor(+($event.target as HTMLInputElement).value)))
              "
            />第<input
              type="number"
              min="1"
              :value="a.round"
              @change="a.round = Math.max(1, Math.floor(+($event.target as HTMLInputElement).value))"
            />轮
          </div>
          <input v-model="a.trigger" placeholder="手动出场条件（可选）"
        /></template>
      </div>
      <div class="row">
        <select v-model="kind" @change="resource = ''">
          <option v-for="k in categories">{{ k }}</option></select
        ><select v-model="resource" @change="bind">
          <option value="">选择关联…</option>
          <option v-for="a in available" :value="a.id">{{ a.name }}</option>
        </select>
      </div>
      <button class="line" @click="d.addCard(kind, '新' + kind, true)">＋ 新建并关联{{ kind }}</button>
      <label
        >音乐淡入淡出（秒）<input type="range" min="0" max="8" step=".5" v-model.number="s.fade" />
        {{ s.fade }}</label
      >
      <hr />
      <div class="row">
        <input v-model="keyword" placeholder="查询规则关键词" @keyup.enter="explain" /><button
          @click="explain"
        >
          查询
        </button>
      </div>
    </aside>
  </main>
  <dialog ref="batch">
    <form class="stack" method="dialog">
      <h2>批量录入章节</h2>
      <p>
        用 # 标记章名，## 标记场景名。正文默认可朗读。独占一行的 :::kp 开始秘密段落，用 ::: 或下一场景结束。
      </p>
      <textarea
        rows="12"
        v-model="raw"
        placeholder="# 第一章&#10;## 序幕&#10;第一段朗读词…&#10;:::kp&#10;这里记录主持提示。&#10;:::&#10;## 第二场&#10;下一段朗读词…"
      />
      <small
        >顺序连接到「{{ s.name }}」之后　·　含秘密的场景
        {{ batchScenes.filter((x) => x.secret).length }} 个</small
      >
      <div class="row">
        <button>取消</button><span class="grow" /><button
          class="primary"
          type="button"
          :disabled="!batchScenes.length"
          @click="insert"
        >
          追加 {{ batchScenes.length }} 个场景
        </button>
      </div>
    </form>
  </dialog>
</template>
