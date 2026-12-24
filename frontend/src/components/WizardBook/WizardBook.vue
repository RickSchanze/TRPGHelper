<template>
  <view class="wizard-book create-wizard">
    <view class="muted">书中 {{ book.length }} 个法术 · 已准备 {{ preparedCount }} / {{ limit }}</view>
    <view v-if="signatures.length" class="muted">招牌法术始终准备，不占名额 · {{ signatures.join('、') }}</view>
    <view class="book-actions">
      <button v-for="tab in tabs" :key="tab.key" :class="{ active: mode === tab.key }"
        :disabled="saving" @tap="open(tab.key)">{{ tab.label }}</button>
    </view>
    <view v-if="mode">
      <button v-if="failed" @tap="load">法表读取失败，点此重试</button>
      <view v-else-if="!catalog.length" class="muted">正在读取法表…</view>
      <template v-else>
        <view v-if="mode === 'browse'" class="muted">高亮为已有法术或戏法。扩展按团规选用。</view>
        <view v-else-if="mode === 'prepare'" class="muted">
          长休后从法术书准备，数量为法师等级 + 智力调整值，至少 1 个。仪式施法无需准备。
          <view>已选 {{ picks.length }} / {{ limit }} · 准备至少需要 {{ minutes }} 分钟</view>
        </view>
        <view v-else-if="mode === 'copy'" class="muted">
          仅抄录冒险中实际获得的法术。每环 2 小时、50 金币，本学派减半。请自行记录开销，卷轴抄录须另作奥秘检定。
          <view>合计 {{ cost.hours }} 小时 · {{ cost.gold }} 金币</view>
        </view>
        <view v-else class="muted">花费 8 小时学习，可更换精通法术。各选一个一环和二环法术，准备后可按原环阶随意施放。</view>
        <template v-if="mode !== 'browse'">
          <view class="picked">{{ sortedPicks.join('、') || '尚未选择' }}</view>
          <view class="book-actions">
            <button :disabled="saving" @tap="mode = ''">取消</button>
            <button class="active" :disabled="saving || !valid" @tap="save">{{ saveLabel }}</button>
          </view>
        </template>
        <view class="book-ranks">
          <button v-for="level in ranks" :key="level" :class="{ active: rank === level }"
            @tap="rank = level">{{ spellLevelLabel(level).replace('法术', '') }}</button>
        </view>
        <SpellList v-if="rows.length" :key="mode + rank" :spells="rows" caster="法师"
          :browse="mode === 'browse'" @pick="toggle($event)" />
        <view v-else class="muted">本环暂无可选法术</view>
      </template>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { request } from '../../api/http'
import type { CharacterDetail, SpellOption } from '../../api/types'
import { compareSpells, sortedSpellNames, spellRanks } from '../../utils/spellOrder'
import { spellLevelLabel, spellSlotsForClass } from '../../utils/spellProgression'
import { isBookSpell, isSignature, preparationLimit, preparedNote, transcriptionCost } from '../../utils/wizardSpells'
import SpellList from '../create/steps/SpellList.vue'

const props = defineProps<{ card: CharacterDetail }>()
const emit = defineEmits<{ saved: [card: CharacterDetail] }>()
type Mode = 'browse' | 'prepare' | 'copy' | 'mastery'
const tabs = computed<{ key: Mode; label: string }[]>(() => {
  const list: { key: Mode; label: string }[] = [
    { key: 'browse', label: '查看法师法表' }, { key: 'prepare', label: '长休后重新准备' }, { key: 'copy', label: '抄录法术' },
  ]
  if (props.card.level >= 18) list.push({ key: 'mastery', label: '更换法术精通' })
  return list
})
const mode = ref<Mode | ''>('')
const rank = ref(0)
const catalog = ref<SpellOption[]>([])
const picks = ref<string[]>([])
const failed = ref(false)
const saving = ref(false)
const spells = computed(() => props.card.sheet.spells ?? [])
const book = computed(() => spells.value.filter(isBookSpell))
const signatures = computed(() => book.value.filter(s => isSignature(props.card, s)).sort(compareSpells).map(s => s.name))
const ordinary = computed(() => book.value.filter(s => !isSignature(props.card, s)))
const prepared = computed(() => ordinary.value.filter(s => s.note === preparedNote).map(s => s.name))
const preparedCount = computed(() => prepared.value.length)
const limit = computed(() => {
  const int = props.card.sheet.attributes.find(a => a.key === 'INT' || a.label === '智力')?.value ?? 10
  return Math.min(ordinary.value.length, preparationLimit(props.card.level, Math.floor((int - 10) / 2)))
})
const maxRank = computed(() => spellSlotsForClass('wizard', '', props.card.level).length)
const ranks = computed(() => {
  if (mode.value === 'browse') return spellRanks(9, true)
  if (mode.value === 'mastery') return spellRanks(2)
  if (mode.value === 'prepare') return [...new Set(ordinary.value.map(s => s.level))].sort((a, b) => b - a)
  return spellRanks(maxRank.value)
})
const rows = computed(() => {
  const names = new Set(book.value.map(s => s.name))
  const marked = new Set(mode.value === 'browse' ? spells.value.map(s => s.name) : picks.value)
  return catalog.value.filter(s => {
    if (s.level !== rank.value) return false
    if (mode.value === 'browse') return true
    if (mode.value === 'copy') return !names.has(s.name)
    return names.has(s.name) && !signatures.value.includes(s.name)
  }).map(s => ({ ...s, chosen: marked.has(s.name) }))
})
const sortedPicks = computed(() => sortedSpellNames(picks.value, catalog.value))
const selected = computed(() => catalog.value.filter(s => picks.value.includes(s.name)))
const cost = computed(() => transcriptionCost(props.card.subclassName, selected.value))
const minutes = computed(() => selected.value.reduce((sum, s) => sum + s.level, 0))
const valid = computed(() => {
  if (picks.value.length !== selected.value.length) return false
  if (mode.value === 'prepare') return picks.value.length === limit.value && limit.value > 0
  if (mode.value === 'mastery') return [1, 2].every(level => selected.value.some(s => s.level === level))
  return mode.value === 'copy' && picks.value.length > 0
})
const saveLabel = computed(() => mode.value === 'copy' ? '确认抄录' : mode.value === 'prepare' ? '保存准备法术' : '保存精通')

async function load() {
  failed.value = false
  try {
    catalog.value = await request<SpellOption[]>({
      url: '/api/generator/spells?systemCode=dnd5e&classId=wizard', auth: false, silent: true,
    })
    failed.value = !catalog.value.length
  } catch {
    failed.value = true
  }
}

function open(next: Mode) {
  if (mode.value === next) { mode.value = ''; return }
  mode.value = next
  rank.value = ranks.value[0] ?? 1
  picks.value = next === 'prepare' ? [...prepared.value] : next === 'mastery'
    ? [1, 2].map(i => props.card.sheet.featureChoices?.['spellMastery' + i + ':18']).filter(Boolean) : []
  if (!catalog.value.length) void load()
}

function toggle(spell: SpellOption) {
  if (saving.value || mode.value === 'browse') return
  if (picks.value.includes(spell.name)) {
    picks.value = picks.value.filter(name => name !== spell.name)
    return
  }
  if (mode.value === 'prepare' && picks.value.length >= limit.value) {
    uni.showToast({ title: '请先取消一个已准备的法术', icon: 'none' })
    return
  }
  if (mode.value === 'mastery') picks.value = selected.value.filter(s => s.level !== spell.level).map(s => s.name)
  picks.value.push(spell.name)
}

async function save() {
  if (!valid.value || saving.value) return
  const current = props.card
  const sheet = { ...current.sheet }
  if (mode.value === 'copy') {
    sheet.spells = [...spells.value, ...selected.value.map(({ name, level }) => ({ name, level }))]
  } else if (mode.value === 'prepare') {
    sheet.spells = spells.value.map(s => isBookSpell(s)
      ? { ...s, note: picks.value.includes(s.name) ? preparedNote : undefined } : s)
  } else {
    sheet.featureChoices = { ...sheet.featureChoices }
    for (const s of selected.value) sheet.featureChoices['spellMastery' + s.level + ':18'] = s.name
  }
  saving.value = true
  try {
    const updated = await request<CharacterDetail>({
      url: '/api/characters/' + current.id, method: 'PUT',
      data: { sheet, expectedUpdatedAt: current.updatedAt },
    })
    mode.value = ''
    emit('saved', updated)
    uni.showToast({ title: '法术书已更新', icon: 'none' })
  } catch {
    // 请求层已提示错误。保留选择，允许重试。
  } finally {
    saving.value = false
  }
}
</script>

<style scoped lang="scss">
.wizard-book { margin-bottom: 20rpx; }
.book-actions, .book-ranks { display: flex; flex-wrap: wrap; gap: 10rpx; margin: 14rpx 0; }
.book-ranks { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); }
button { margin: 0; padding: 0 14rpx; font-size: 24rpx; background: #f5eee4; color: $trpg-accent-deep; }
.book-ranks button { width: 100%; padding: 0; }
button.active { background: $trpg-accent-deep; color: white; }
button[disabled] { opacity: .5; }
.picked { margin-top: 10rpx; font-size: 25rpx; }
</style>
