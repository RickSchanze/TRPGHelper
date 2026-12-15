<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  BookOpen,
  Plus,
  Archive,
  Download,
  Upload,
  Undo2,
  Redo2,
  Play,
  Home,
  Copy,
  Trash2,
  Network,
  ScrollText,
  ChevronRight,
  Save,
  BookMarked,
  Feather,
  Settings2,
  LibraryBig,
  Search,
  AudioLines,
} from 'lucide-vue-next'
import { useDesk } from './store'
import { account, status, failure, retry, resetConflict, download, unpack, api } from './storage'
import { uid, clone, type Book } from './model'
import Story from './Story.vue'
import Library from './Library.vue'
import Host from './Host.vue'
import Mixer from './Mixer.vue'

const d = useDesk()
const newBook = ref<HTMLDialogElement>()
const bookName = ref('')
const rule = ref('')
function beginBook() {
  bookName.value = ''
  rule.value = ''
  newBook.value?.showModal()
}
function saveBook() {
  if (!bookName.value.trim() || !rule.value) return
  newBook.value?.close()
  d.create(bookName.value.trim(), rule.value)
}
const historyDialog = ref<HTMLDialogElement>()
function checkpoint() {
  const name = prompt('版本名称，例如「第一章定稿」')?.trim()
  if (name) d.data.versions.unshift({ id: uid(), name, snapshot: clone(d.current), created: Date.now() })
}
function removeVersion(id: string) {
  if (confirm('删除这份历史版本？')) d.data.versions = d.data.versions.filter((v) => v.id !== id)
}
const query = ref(''),
  settings = ref<HTMLDialogElement>(),
  systems = ref(['COC 7', 'DND 5e']),
  busy = ref(false)
const books = computed(() =>
  d.data.books.filter((b) => b.name.includes(query.value)).sort((a, b) => b.updated - a.updated),
)
const runs = computed(() =>
  d.data.runs
    .filter((r) => (r.name + r.snapshot.name).includes(query.value))
    .sort((a, b) => b.updated - a.updated),
)
const date = (n: number) =>
  new Date(n).toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
function erase(b: Book) {
  if (confirm('删除模组「' + b.name + '」？已开团存档会保留。'))
    d.data.books = d.data.books.filter((x) => x.id !== b.id)
}
function removeRun(id: string) {
  if (confirm('确定删除这个团的进度和快照？')) d.data.runs = d.data.runs.filter((r) => r.id !== id)
}
async function importZip(e: Event) {
  const input = e.target as HTMLInputElement,
    file = input.files?.[0]
  if (!file) return
  busy.value = true
  try {
    const result = await unpack(file)
    d.data.books.unshift(...result.books)
    d.data.runs.unshift(...result.runs)
    d.data.versions.unshift(...result.versions)
    query.value = ''
    alert('已导入 ' + result.books.length + ' 个模组、' + result.runs.length + ' 份存档')
  } catch {
    alert('无法导入，请选择完整的秘密屋 ZIP 备份。')
  } finally {
    input.value = ''
    busy.value = false
  }
}
onMounted(async () => {
  await d.init()
  try {
    const rules: { name: string; available: boolean }[] = await (await api('systems')).json()
    systems.value = rules.filter((s) => s.available).map((s) => s.name)
  } catch {}
})
watch(
  () => d.current?.name,
  (n) => (document.title = (n ? n + ' · ' : '') + '守秘人的秘密屋'),
)
window.addEventListener('keydown', (e) => {
  if (!d.ready) return
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault()
    retry(d.data)
  }
  if (!d.editing || (e.target as HTMLElement)?.closest('input,textarea,[contenteditable],dialog')) return
  if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key)) {
    e.preventDefault()
    d.undo(e.shiftKey || e.key === 'y')
  }
})
</script>
<template>
  <div v-if="!d.ready" class="center">
    <h2>{{ d.error || '正在打开秘密屋…' }}</h2>
    <a href="/">返回跑团手记</a>
  </div>
  <template v-else>
    <header>
      <button class="brand ghost" @click="d.current ? d.home() : null"><BookOpen />守秘人的秘密屋</button>
      <template v-if="d.current">
        <ChevronRight /><button v-if="d.editing" class="ghost truncate" @click="settings?.showModal()">
          {{ d.current.name }} <Settings2 />
        </button>
        <strong v-else class="truncate">{{ d.active?.name }}</strong>
        <div v-if="d.editing" class="tabs">
          <button :class="{ on: d.view === 'graph' }" @click="d.view = 'graph'"><Network />剧情画布</button>
          <button :class="{ on: d.view === 'doc' }" @click="d.view = 'doc'"><ScrollText />文档</button>
          <button :class="{ on: d.view === 'assets' }" @click="d.library(d.category, d.card)">
            <LibraryBig />素材库
          </button>
        </div>
      </template>
      <span class="grow"></span>
      <button class="ghost muted save" @click="retry(d.data)" title="立即保存 Ctrl+S">
        <Save />{{ status }}
      </button>
      <template v-if="d.editing">
        <button title="撤销" :disabled="!d.past.length" @click="d.undo()"><Undo2 /></button>
        <button title="重做" :disabled="!d.future.length" @click="d.undo(true)"><Redo2 /></button>
        <button class="primary" @click="d.start(d.current)"><Play />开始主持</button>
      </template>
      <button v-else-if="d.active" @click="d.home()"><Home />保存并退出</button>
      <template v-else
        ><span class="account">{{ account }}</span
        ><a href="/"><Home />跑团手记</a></template
      >
    </header>
    <div v-if="failure" class="warning row">
      {{ failure }}<button @click="retry(d.data)">重试</button
      ><button @click="download(d.data, '本机备份')">导出本机</button
      ><button v-if="failure.includes('冲突')" @click="resetConflict">读取云端</button>
    </div>
    <template v-if="d.current">
      <Host v-if="d.active" :key="d.active.id" />
      <Library v-else-if="d.view === 'assets'" />
      <Story v-else />
      <Mixer :key="d.hosting || d.editing" />
      <dialog ref="settings">
        <form method="dialog" class="stack">
          <h2>模组设置</h2>
          <label>模组名<input v-model="d.current.name" required /></label>
          <label
            >规则系统<select v-model="d.current.system">
              <option v-for="v in new Set([...systems, '通用', d.current.system])" :key="v">{{ v }}</option>
            </select></label
          >
          <label>简介<textarea v-model="d.current.summary" /></label>
          <button type="button" @click="checkpoint">保存命名版本</button>
          <small
            >版本记录可在模组首页查看。已有
            {{ d.data.versions.filter((v) => v.snapshot.id === d.editing).length }} 个版本。</small
          >
          <button class="primary">完成</button>
        </form>
      </dialog>
    </template>
    <main v-else class="dashboard scroll">
      <div class="wrap">
        <dialog ref="newBook">
          <form class="stack" @submit.prevent="saveBook">
            <h2>新建模组</h2>
            <label
              >模组名称<input
                v-model="bookName"
                autofocus
                required
                maxlength="100"
                placeholder="输入模组名称"
            /></label>
            <label
              >规则系统<select v-model="rule" required>
                <option disabled value="">请选择本团使用的规则</option>
                <option v-for="name in systems" :key="name" :value="name">{{ name }}</option>
                <option value="通用">通用（自定规则）</option>
              </select></label
            >
            <small>规则决定人物属性、默认骰式和行动顺序。开团时会随模组一起保存。</small>
            <div class="row">
              <button type="button" @click="newBook?.close()">取消</button><span class="grow" />
              <button class="primary" :disabled="!bookName.trim() || !rule">创建并编辑</button>
            </div>
          </form>
        </dialog>
        <section class="hero">
          <div class="eyebrow"><Feather /> 跑团手记　/　守秘人手册</div>
          <h1>我的模组</h1>
          <p>共 {{ d.data.books.length }} 个模组　 ·　 {{ d.data.runs.length }} 个团进行中</p>
          <div class="row">
            <button class="primary" @click="beginBook"><Plus />新建模组</button>
            <label class="btn"
              ><Upload />{{ busy ? '导入中…' : '导入备份'
              }}<input type="file" hidden accept=".zip" :disabled="busy" @change="importZip"
            /></label>
            <button @click="download(d.data, '秘密屋完整备份')"><Archive />完整备份</button>
          </div>
        </section>
        <div class="row section">
          <h2><BookMarked /> 最近编辑</h2>
          <span class="grow" /><button @click="historyDialog?.showModal()">版本记录</button
          ><label class="search"><Search /><input placeholder="搜索模组和团名" v-model="query" /></label>
        </div>
        <dialog ref="historyDialog">
          <form class="stack" method="dialog">
            <h2>版本记录</h2>
            <p>在编辑器顶部点击模组名即可保存命名版本。恢复时会创建副本。</p>
            <article class="sub" v-for="v in d.data.versions" :key="v.id">
              <h3>{{ v.snapshot.name }} · {{ v.name }}</h3>
              <div class="row">
                <small class="grow">{{ date(v.created) }}</small>
                <button
                  @click="
                    d.copy(v.snapshot, v.name);
                    query = ''
                  "
                >
                  恢复为副本
                </button>
                <button class="danger" type="button" @click="removeVersion(v.id)"><Trash2 /></button>
              </div>
            </article>
            <button>关闭</button>
          </form>
        </dialog>
        <div class="grid">
          <article v-for="b in books" :key="b.id" class="book" @dblclick="d.open(b)">
            <div class="row">
              <span class="tag">{{ b.system }}</span><small class="grow">{{ date(b.updated) }}</small>
              <button class="ghost" title="复制模组" @click="d.copy(b)"><Copy /></button>
              <button
                class="ghost"
                title="导出模组及素材"
                @click="download({ version: 1, books: [b], runs: [], versions: [] }, b.name)"
              >
                <Download />
              </button>
              <button class="ghost danger" title="删除模组" @click="erase(b)"><Trash2 /></button>
            </div>
            <h2 @click="d.open(b)">{{ b.name || '未命名' }}</h2>
            <p class="truncate">
              {{
                b.summary ||
                (b.scenes.length === 1 && !b.scenes[0].text
                  ? '空白模组 · 打开编辑器，开始编写场景'
                  : b.scenes
                      .slice(0, 3)
                      .map((s) => s.name)
                      .join(' / '))
              }}
            </p>
            <small
              >{{ new Set(b.scenes.map((s) => s.chapter)).size }} 章节　 {{ b.scenes.length }} 场景　
              {{ b.library.length }} 素材</small
            >
            <div class="row actions">
              <button class="grow" @click="d.open(b)"><Feather />编辑模组</button
              ><button class="grow" @click="d.start(b)"><Play />开始主持</button>
            </div>
          </article>
        </div>
        <div class="section row">
          <h2><AudioLines /> 进行中的团</h2>
          <span class="grow" /><button class="ghost" @click="d.migrate">复制旧版团记录</button
          ><a href="/#/pages/keeper/keeper">简易主持工具 ↗</a>
        </div>
        <div v-for="r in runs" class="row run" :key="r.id">
          <strong class="grow">{{ r.name }}</strong><small
            >{{ r.snapshot.name }}　/　{{ r.snapshot.scenes.find((s) => s.id === r.current)?.name }}　 ·　
            {{ date(r.updated) }}</small
          >
          <button @click="d.copy(r.snapshot)">另存模组</button
          ><button class="primary" @click="d.resume(r)">继续主持 <ChevronRight /></button>
          <button class="ghost danger" title="删除存档" @click="removeRun(r.id)"><Trash2 /></button>
        </div>
        <p class="empty" v-if="!runs.length">暂无进行中的团。点击「开始主持」创建独立存档。</p>
        <p v-if="account === '访客'" class="muted">
          访客数据仅保存在当前浏览器，清除站点数据前请先完整备份。登录后可导入备份。
        </p>
      </div>
    </main>
  </template>
</template>
