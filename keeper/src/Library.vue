<script setup lang="ts">
import { computed, ref, onMounted, watch } from 'vue'
import { useDesk } from './store'
import { categories, actor, sound, attach, uid, clone, isCoc, isDnd, type Asset } from './model'
import { saveFile, api } from './storage'
import Picture from './Picture.vue'
import Relations from './Relations.vue'
import { Plus, Star, Trash2, Copy, ChevronLeft, Link2, Play, X, Upload, Search } from 'lucide-vue-next'
import { play } from './audio'
const d = useDesk()
const relations = ref<HTMLDialogElement>(),
  graphOpen = ref(false)
function viewPerson(id: string) {
  d.cardId = id
  relations.value?.close()
}
const q = ref(''),
  onlyFav = ref(false),
  uploading = ref(false)
const b = computed(() => d.current),
  a = computed(() => d.card!),
  k = computed(() => d.category)
const items = computed(() =>
  b.value.library.filter(
    (x) =>
      x.kind === k.value &&
      (!onlyFav.value || x.favorite) &&
      (x.name + x.tag + x.description + x.secret).includes(q.value),
  ),
)
const refs = computed(() => b.value.scenes.filter((s) => s.assets.some((x) => x.id === a.value.id)))
const npc = computed(() => b.value.library.filter((x) => x.kind === 'NPC' && x !== a.value))
const coc = computed(() => isCoc(b.value.system))
const systems = ref<{ name: string; attributes: { label: string }[] }[]>([]),
  characters = ref<{ name: string; id: string }[]>([])
const attrs = computed(
  () =>
    systems.value.find((x) => x.name === b.value.system)?.attributes.map((x) => x.label) ||
    (coc.value
      ? ['力量', '体质', '体型', '敏捷', '外貌', '智力', '意志', '教育', '幸运']
      : ['力量', '敏捷', '体质', '智力', '感知', '魅力']),
)
const fields = computed(() => {
  const keys =
    k.value === 'NPC'
      ? [
          '身份',
          '年龄',
          ...(coc.value ? ['技能', 'MP', 'MOV', '体格', 'DB'] : ['阵营']),
          '当前位置',
          '好感度',
          '外貌与性格',
          '口癖与语气',
          '动机',
          '对话与触发条件',
        ]
      : k.value === '怪物'
        ? coc.value
          ? ['类型', 'MP', 'MOV', '体格', 'DB', '护甲', '技能', '理智损失', '特殊能力']
          : ['类型', '挑战等级', 'AC', '速度', '特性', '动作', '抗性与免疫', '传奇动作', '掉落']
        : ['获取条件', '关联人物']
  return [...new Set([...keys, ...Object.keys(a.value.fields).filter((x) => !attrs.value.includes(x))])]
})
function clear() {
  q.value = ''
  onlyFav.value = false
}
watch(k, clear)
onMounted(async () => {
  try {
    systems.value = await (await api('systems')).json()
    if (localStorage.getItem('trpg_token'))
      characters.value = (
        await (
          await api(
            'characters?pageSize=100' +
              (coc.value ? '&systemCode=coc7' : isDnd(b.value.system) ? '&systemCode=dnd5e' : ''),
          )
        ).json()
      ).items
  } catch {}
})
async function fromPlayer(id: string) {
  if (!id) return
  try {
    const player = await (await api('characters/' + id)).json(),
      sheet = player.sheet || {}
    const next = d.addCard('NPC', player.name)
    next.description = player.summary || ''
    next.hp = String(sheet.resourceValues?.hp ?? sheet.combat?.hitPoints ?? '')
    const investigator = player.systemCode === 'coc7'
    const pow = sheet.attributes?.find((x: { key: string }) => x.key === 'POW')?.value ?? 0
    if (investigator) next.san = String(sheet.resourceValues?.san ?? pow)
    next.initiative = investigator ? '' : String(sheet.combat?.initiative ?? '')
    next.fields = {
      身份: player.occupation || player.className || '',
      年龄: String(player.age ?? ''),
      外貌与性格: sheet.appearance || '',
      ...(investigator
        ? {
            MP: String(sheet.resourceValues?.mp ?? Math.floor(pow / 5)),
            MOV: String(sheet.combat?.speed ?? ''),
          }
        : { 阵营: player.alignmentName || '', AC: String(sheet.combat?.armorClass ?? '') }),
      技能: (sheet.skills || [])
        .map((x: { name: string; value: number }) => x.name + ' ' + x.value)
        .join('、'),
      背景: sheet.background || '',
    }
    for (const x of sheet.attributes || []) {
      const value = investigator && x.key === 'Luck' ? (sheet.resourceValues?.luck ?? x.value) : x.value
      next.fields[x.label] = String(value)
    }
  } catch {
    alert('无法读取角色卡')
  }
}
function custom() {
  const key = prompt('新属性名')?.trim()
  if (key && !Object.hasOwn(a.value.fields, key) && !(key in Object.prototype)) a.value.fields[key] = ''
}
function duplicate() {
  const x = clone(a.value)
  x.id = uid()
  x.name += ' · 副本'
  b.value.library.push(x)
  d.library(x.kind, x)
}
function erase() {
  const id = a.value.id
  if (
    b.value.scenes.some((s) =>
      s.routes.some((r) => [...r.when, ...r.then].some((x) => x.key === id || x.key === id + '-favor')),
    )
  )
    return alert('请先移除引用此素材的分支条件和结果。')
  if (!confirm('删除「' + a.value.name + '」并解除所有场景和人物关联？')) return
  for (const s of b.value.scenes) s.assets = s.assets.filter((x) => x.id !== id)
  for (const c of b.value.library) c.links = c.links.filter((x) => x.target !== id)
  b.value.library = b.value.library.filter((x) => x.id !== id)
  d.library(k.value)
}
async function upload(e: Event, replace?: Asset) {
  const input = e.target as HTMLInputElement,
    files = Array.from(input.files || []),
    kind = k.value
  uploading.value = true
  try {
    for (const file of files) {
      if (!file.type.startsWith(sound(kind) ? 'audio/' : 'image/')) throw Error('素材类型不匹配')
      const m = await saveFile(file)
      const next = replace || d.addCard(kind, file.name.replace(/\.[^.]+$/, ''))
      next.media = m
      if (next.name === '新' + kind) next.name = file.name.replace(/\.[^.]+$/, '')
    }
  } catch {
    alert('请检查文件格式、浏览器空间和大小（单个上限 64 MiB）。')
  } finally {
    input.value = ''
    uploading.value = false
  }
}
</script>
<template>
  <main class="workspace library">
    <aside class="scroll outline">
      <button class="line" @click="d.view = 'graph'"><ChevronLeft />返回剧情</button>
      <hr />
      <h3>素材分类</h3>
      <button v-for="c in categories" class="line" :class="{ on: c === k }" @click="d.library(c)">
        <span class="grow">{{ c }}</span><small>{{ b.library.filter((x) => x.kind === c).length }}</small>
      </button>
    </aside>
    <section class="scroll shelf stack">
      <div class="row">
        <h2 class="grow">{{ k }}库</h2>
        <button
          @click="
            clear();
            d.addCard(k)
          "
          class="primary"
        >
          <Plus />新建{{ k }}
        </button>
      </div>
      <button
        v-if="k === 'NPC'"
        @click="
          relations?.showModal();
          graphOpen = true
        "
      >
        人物关系图
      </button>
      <dialog style="width: 76vw" ref="relations" @close="graphOpen = false">
        <div class="row">
          <h2 class="grow">人物关系图</h2>
          <button @click="relations?.close()">关闭</button>
        </div>
        <p>在 NPC 卡片底部添加人物关系。箭头指向关联的人物。</p>
        <Relations v-if="graphOpen" @choose="viewPerson" />
      </dialog>
      <div class="row">
        <label class="search grow"><Search /><input v-model="q" placeholder="搜索名称、标签、介绍" /></label
        ><button title="只看收藏" :class="{ on: onlyFav }" @click="onlyFav = !onlyFav"><Star /></button>
      </div>
      <label v-if="sound(k) || k === '图片'" class="btn"
        ><Upload />{{ uploading ? '导入中…' : '批量导入' + k
        }}<input
          hidden
          type="file"
          multiple
          :accept="sound(k) ? 'audio/*' : 'image/*'"
          :disabled="uploading"
          @change="upload($event)"
      /></label>
      <select
        v-if="k === 'NPC' && characters.length"
        value=""
        @change="
          fromPlayer(($event.target as HTMLSelectElement).value)
          ;($event.target as HTMLSelectElement).value = ''
        "
      >
        <option value="">从我的角色卡复制…</option>
        <option v-for="c in characters" :value="c.id">{{ c.name }}</option>
      </select>
      <button class="line" v-for="x in items" :class="{ on: x === a }" @click="d.cardId = x.id">
        <span class="grow truncate">{{ x.name || '未命名' }}</span><small class="truncate">{{ x.tag }}</small
        ><Star v-if="x.favorite" />
      </button>
      <p class="empty" v-if="!items.length">暂无匹配的{{ k }}</p>
    </section>
    <section v-if="a" :key="a.id" class="scroll sheet">
      <div class="stack">
        <div class="row">
          <small class="grow">{{ b.system }}　/　{{ k }}详情</small
          ><button title="收藏" :class="{ on: a.favorite }" @click="a.favorite = !a.favorite"><Star /></button
          ><button title="复制" @click="duplicate"><Copy /></button
          ><button title="删除" class="danger" @click="erase"><Trash2 /></button>
        </div>
        <input class="big" v-model="a.name" aria-label="素材名" placeholder="名称" />
        <input v-model="a.tag" placeholder="分类标签" />
        <div class="row wrapline">
          <button v-if="!refs.includes(d.node)" @click="attach(d.node, a)">
            <Link2 />关联到「{{ d.node.name }}」
          </button>
          <button v-for="s in refs" @click="d.select(s, true)">已关联 · {{ s.name }} ↗</button>
        </div>
        <template v-if="k !== '变量'">
          <Picture :asset="a" />
          <div class="row">
            <label class="btn"
              ><Upload />{{ a.media ? '替换' : '上传' }}{{ sound(k) ? '音频' : '图片'
              }}<input
                hidden
                type="file"
                :accept="sound(k) ? 'audio/*' : 'image/*'"
                @change="upload($event, a)"
            /></label>
            <small v-if="a.media">{{ (a.media.size / 1048576).toFixed(1) }} MiB</small>
            <button v-if="sound(k) && a.media" @click="play(a)"><Play />试听</button>
          </div></template
        >
        <template v-if="sound(k)"
          ><label
            >默认音量 {{ Math.round(a.volume * 100) }}%<input
              type="range"
              min="0"
              max="1"
              step=".01"
              v-model.number="a.volume" /></label
          ><label><input type="checkbox" v-model="a.loop" /> 循环播放</label
          ><small>场景使用每类首个音乐和环境音，进入时播放关联的音效。</small></template
        >
        <template v-if="actor(k)">
          <div class="row">
            <label>HP<input v-model="a.hp" /></label><label>SAN<input v-model="a.san" /></label
            ><label v-if="!coc">先攻<input v-model="a.initiative" /></label
            ><label
              >初始存活<select v-model="a.value">
                <option>是</option>
                <option>否</option>
              </select></label
            >
          </div>
          <label>常用骰式<input v-model="a.dice" :placeholder="coc ? '1d100' : '1d6+2'" /></label>
          <div class="stats">
            <label v-for="f in attrs">{{ f }}<input v-model="a.fields[f]" /></label>
          </div>
        </template>
        <div v-if="['变量', '物品', '线索'].includes(k)" class="row">
          <label v-if="k === '变量'"
            >类型<select
              v-model="a.dataType"
              @change="a.value = a.dataType === '开关' ? '否' : a.dataType === '数字' ? '0' : ''"
            >
              <option>开关</option>
              <option>数字</option>
              <option>文本</option>
            </select></label
          >
          <label
            >初始{{ k === '变量' ? '值' : '获得状态'
            }}<select v-if="a.dataType === '开关'" v-model="a.value">
              <option>是</option>
              <option>否</option></select
            ><input v-else v-model="a.value"
          /></label>
        </div>
        <label>介绍 / 玩家可见描述<textarea rows="4" v-model="a.description" /></label>
        <label class="secret">守秘人秘密<textarea v-model="a.secret" /></label>
        <template v-if="actor(k) || k === '物品' || k === '线索'">
          <div class="fields">
            <label v-for="f in fields">{{ f }}<textarea v-model="a.fields[f]" rows="2" /></label>
          </div>
          <button @click="custom">＋ 自定义属性</button>
        </template>
        <template v-if="k === 'NPC'">
          <h3>人物关系</h3>
          <div class="row" v-for="(link, i) in a.links">
            <select v-model="link.target">
              <option v-for="x in npc" :value="x.id">{{ x.name }}</option></select
            ><input v-model="link.label" placeholder="关系描述" /><button @click="a.links.splice(i, 1)">
              <X />
            </button>
          </div>
          <button :disabled="!npc.length" @click="a.links.push({ target: npc[0].id, label: '' })">
            ＋ 关联其他 NPC
          </button>
        </template>
      </div>
    </section>
    <div v-else class="center">
      <h2>新建{{ k }}后，在这里编辑详情</h2>
    </div>
  </main>
</template>
