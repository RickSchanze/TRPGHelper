<template>
  <view class="prep">
    <button @tap="toggle">{{ job }} · {{ open ? '取消调整' : '长休后调整准备法术' }}</button>
    <template v-if="open">
      <view class="info"
        >{{
          single ? '每次长休可替换一道已准备的职业法术。' : '取消已选法术后，可补选相同数量的法术。'
        }}始终准备的法术不占名额。</view
      >
      <view v-if="book" class="info">法术书中的仪式法术无需准备。阅读法术书并多花 10 分钟即可施展，不消耗法术位。</view>
      <input v-model="search" placeholder="按名称、环阶或仪式筛选" />
      <view class="info">已准备 {{ selected.length }} / {{ count }}</view>
      <view class="wrap">
        <ChoiceCard
          v-for="s in core"
          :key="s.name"
          role="option"
          kind="法术"
          :item="s"
          :selected="s.picked"
          @pick="choose"
      /></view>
      <BookOptions kind="法术" :options="shown" :selected="selected" @pick="choose" />
      <button :disabled="busy || selected.length !== count || !changed" @tap="save">保存准备法术</button>
    </template>
  </view>
</template>
<script setup lang="ts">
import ChoiceCard from './ChoiceCard.vue'
import { computed, ref } from 'vue'
import type { CharacterDetail } from '../api/types'
import { request } from '../api/http'
import { careers, slots, ranks } from './combat'
import { featNote, expandedList, featNames } from './featRules'
import { spellList, bookOf, isRitual } from './books'
import { partition, classLevel } from './multiclass'
import BookOptions from './BookOptions.vue'
const props = defineProps<{ card: CharacterDetail; job: string }>()
const emit = defineEmits<{ (e: 'saved', card: CharacterDetail): void }>()
const open = ref(false)
const busy = ref(false)
const selected = ref<string[]>([])
const search = ref('')
const single = computed(() => ['游侠', '圣武士'].includes(props.job || ''))
const book = computed(() => props.job === '法师')
const current = computed(() => partition(props.card, props.job).own)
const original = computed(() => current.value.filter((s) => s.note === '已准备').map((s) => s.name))
const count = computed(() => original.value.length)
const changed = computed(() => original.value.filter((name) => !selected.value.includes(name)).length)
const available = computed(() => {
  const job = props.job!
  const max = slots(careers[job].type, classLevel(props.card, job)).filter((n) => n > 0).length
  const expanded = expandedList(featNames(props.card.sheet), max)
  const source = book.value
    ? current.value.filter((s) => s.note === '已准备' || s.note === '法术书')
    : spellList.filter((s) => (s.classes.includes(job) || expanded.includes(s.name)) && s.level <= max)
  const fixed = current.value.filter((s) => s.note === '子职' || s.note === '始终准备').map((s) => s.name)
  fixed.push(...(props.card.sheet.spells || []).filter((s) => featNote(s.note)).map((s) => s.name))
  return source
    .filter((s) => s.level > 0 && !fixed.includes(s.name))
    .map((s) => ({ name: s.name, level: s.level, label: ranks[s.level] + ' · ' + s.name }))
    .sort((a, b) => a.level - b.level)
})
const shown = computed(() =>
  available.value
    .filter((x) => (x.label + (isRitual(x.name) ? ' 仪式' : '')).includes(search.value.trim()))
    .map((x) => ({ ...x, picked: selected.value.includes(x.name) }))
)
const core = computed(() => shown.value.filter((x) => !bookOf('法术', x.name)))
function toggle() {
  if (busy.value) return
  search.value = ''
  selected.value = [...original.value]
  open.value = !open.value
}
function choose(name: string) {
  if (busy.value) return
  if (selected.value.includes(name)) {
    if (single.value && changed.value && original.value.includes(name)) {
      uni.showToast({ title: '每次长休可替换一道', icon: 'none' })
      return
    }
    selected.value = selected.value.filter((x) => x !== name)
  } else if (selected.value.length < count.value) selected.value.push(name)
  else uni.showToast({ title: '请先取消一道已准备的法术', icon: 'none' })
}
async function save() {
  if (busy.value || selected.value.length !== count.value || !changed.value || (single.value && changed.value > 1))
    return
  const spells = current.value.filter((s) => s.note !== '已准备' && (!book.value || s.note !== '法术书'))
  for (const s of available.value) {
    const prepared = selected.value.includes(s.name)
    if (prepared || book.value) spells.push({ name: s.name, level: s.level, note: prepared ? '已准备' : '法术书' })
  }
  if (book.value)
    for (const s of current.value.filter((x) => x.note === '法术书' && !available.value.some((a) => a.name === x.name)))
      spells.push(s)
  busy.value = true
  try {
    const saved = await request<CharacterDetail>({
      url: '/api/characters/' + props.card.id,
      method: 'PUT',
      data: {
        expectedUpdatedAt: props.card.updatedAt,
        sheet: { ...props.card.sheet, spells: partition(props.card, props.job).combine(spells) },
      },
    })
    emit('saved', saved)
    open.value = false
  } catch {
    /* request displays the error, keep the choices for retry */
  } finally {
    busy.value = false
  }
}
</script>
<style scoped>
.prep {
  font-size: 26rpx;
  margin: 18rpx 0;
}
button,
input {
  padding: 14rpx;
  font-size: 26rpx;
  color: #693419;
  background: #f4eadb;
  border-radius: 12rpx;
  line-height: 1.5;
}
.wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-bottom: 14rpx;
}

.info {
  margin: 14rpx 0;
  color: #735d4c;
}
</style>
