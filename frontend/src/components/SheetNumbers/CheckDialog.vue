<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { CharacterDetail } from '../../api/types'
import type { SheetNumber } from '../../utils/sheetNumbers'
import { rollCombatDice, rollModes, signedBonus, type CombatRoll, type RollMode } from '../../utils/combatRoll'
import { findKeyword } from '../../stores/keywords'
import { checkPlan } from '../../utils/checkPlan'
import RuleText from '../../dnd5r/RuleText.vue'
import KeywordText from '../KeywordText/KeywordText.vue'
import NumberSources from './NumberSources.vue'

const props = defineProps<{ card: CharacterDetail; row: SheetNumber; concentration?: number }>()
const emit = defineEmits<{ close: []; resolve: [success: boolean] }>()
const mode = ref<RollMode>('normal')
const dc = ref(props.concentration ? String(props.concentration) : '')
const busy = ref(false)
const result = ref<CombatRoll>()
const revised = computed(() => props.card.systemCode === 'dnd5r')
const save = computed(() => props.row.key.startsWith('save-'))
const skill = computed(() => props.row.key.startsWith('skill-'))
const name = computed(() => props.row.label.replace(/豁免$/, ''))
const keyword = computed(() => (findKeyword(name.value) ? '[' + name.value + ']' : name.value))
const selected = ref(['floor', 'aura', 'might', ...(props.concentration ? ['focus'] : []), ...(revised.value ? ['danger'] : [])])
const plan = computed(() => checkPlan(props.card, props.row, mode.value, selected.value))
const attribute = computed(() => props.row.key.startsWith('attribute-'))
const sources = computed(() => {
  const { row } = props
  if (!attribute.value) return [...row.sources, ...plan.value.notes]
  const lines = [row.label + '调整值（向下取整） ' + row.caption]
  if (row.bonus != null && row.bonus !== Number(row.caption))
    lines.push('万事通（熟练加值的一半） ' + signedBonus(row.bonus - Number(row.caption)))
  return lines.concat(plan.value.notes)
})
function toggle(key: string) {
  if (busy.value) return
  selected.value = selected.value.includes(key) ? selected.value.filter((k) => k !== key) : [...selected.value, key]
}
watch(plan, () => {
  result.value = undefined
})
async function roll() {
  if (busy.value) return
  busy.value = true
  try {
    const current = plan.value
    result.value = current.apply(await rollCombatDice(current.expression))
  } catch {
    uni.showToast({ title: '检定失败，请重试', icon: 'none' })
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <view class="cast-mask" @tap.self="emit('close')">
    <view class="cast-panel" role="dialog" aria-modal="true">
      <view class="cast-heading">
        <view class="cast-title">
          <RuleText v-if="revised" :text="name" :kind="skill ? '技能' : ''" />
          <KeywordText v-else :text="keyword" />{{ save ? '豁免' : '检定' }}
        </view>
        <button class="cast-close" aria-label="关闭检定" @tap="emit('close')">×</button>
      </view>
      <view class="cast-body">
        <view class="cast-overview">
          <text>{{ plan.rollMode.name }} · {{ plan.expression }}</text>
          <text class="cast-result-range">{{ signedBonus(plan.bonus) }}</text>
        </view>
        <NumberSources v-if="attribute" :heading="row.label + '值 ' + row.display + ' 的来源'" :lines="row.sources" />
        <NumberSources :heading="attribute ? '检定加值' : '数值来源'" :lines="sources" />
        <view v-if="plan.up.length || plan.down.length" class="cast-condition">
          <view v-for="line in plan.up" :key="line">优势 · {{ line }}</view>
          <view v-for="line in plan.down" :key="line">劣势 · {{ line }}</view>
          <view v-if="plan.rollMode.key !== mode">已合并所选状况，优势与劣势同时存在时互相抵消。</view>
        </view>
        <view v-for="o in plan.options" :key="o.key" class="condition-row">
          <button
            class="cast-pill"
            :class="{ 'cast-pill-on': selected.includes(o.key) }"
            :disabled="busy"
            :aria-pressed="selected.includes(o.key)"
            @tap="toggle(o.key)"
          >
            {{ selected.includes(o.key) ? '✓ ' : '' }}{{ o.label }}
          </button>
          <view class="cast-meta">
            <RuleText v-if="revised" :text="o.label" />
            <KeywordText v-else :text="findKeyword(o.label) ? '[' + o.label + ']' : o.label" />
            · {{ o.hint }}
          </view>
        </view>
        <view class="cast-pills">
          <button
            v-for="m in rollModes"
            :key="m.key"
            :disabled="busy"
            class="cast-pill"
            :class="{ 'cast-pill-on': mode === m.key }"
            @tap="mode = m.key"
          >
            {{ m.name }}
          </button>
        </view>
        <view class="cast-roll-row">
          <view v-if="concentration" class="cast-field">维持专注 · DC {{concentration}}</view>
          <input v-else v-model="dc" class="cast-input" type="number" maxlength="3" placeholder="难度等级 DC（可选）" />
          <button class="cast-roll" :disabled="busy" @tap="roll">掷检定</button>
        </view>
        <view v-if="result" class="cast-roll-result"
          >{{ result.total }}{{ dc !== '' ? (result.total >= Number(dc) ? ' · 成功' : ' · 失败') : '' }}
          <text class="cast-meta">{{ result.detail }}</text>
          <button v-if="concentration" class="cast-roll" @tap="emit('resolve', result.total >= concentration)">
            {{result.total >= concentration ? '确认维持专注' : '确认专注中断'}}
          </button>
        </view>
      </view>
    </view>
  </view>
</template>
<style lang="scss" scoped src="../combat-modal.scss"></style>
<style scoped>
.condition-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin: 16rpx 0;
}
.condition-row .cast-pill {
  flex: none;
  margin: 0;
}
.condition-row .cast-meta {
  flex: 1;
  min-width: 0;
  margin: 0;
}
</style>
