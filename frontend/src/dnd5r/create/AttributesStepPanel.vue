<template>
  <view class="panel">
    <view class="attr-head">
      <view class="panel-title attr-head-title">{{ page.title }}</view>
      <button class="btn attr-roll" @tap="roll">{{ h.method === methods[2] ? '重掷' : '投掷' }}</button>
    </view>
    <view class="attr-chips">
      <view v-for="m in methods" :key="m" class="attr-chip" :class="{ 'attr-chip-on': h.method === m }"
        @tap="changeMethod(m)">{{ m }}</view>
    </view>
    <view class="attr-choice-hint muted">{{ h.job }}建议优先提升{{ primary }}。
      <text v-if="buy">从 8 起购，升到 14 和 15 各花 2 点，其余每次 1 点。剩余 {{ model.left }} / 27 点。</text>
      <text v-else-if="h.method === methods[2]">每项掷 4d6 去掉最低一颗，点两个基础值交换。重掷会替换全部六项。</text>
      <text v-else>点两个基础值交换位置。</text>
    </view>
    <view class="attr-grid">
      <view v-for="(row, i) in model.sheet.attributes" :key="row.key" class="attr-card attr-card-ready">
        <view class="attr-card-head">
          <RuleText class="attr-name" :text="row.label" />
          <text class="attr-snap-link">{{ modifier(row.value) }}</text>
        </view>
        <view v-if="buy" class="attr-input-wrap point-buy">
          <view class="adjust" @tap="adjust(i, -1)">−</view>{{ h.scores[i] }}<view class="adjust" @tap="adjust(i, 1)">＋</view>
        </view>
        <view v-else class="attr-input-wrap" @tap="exchange(i)">
          <view class="attr-input attr-input-readonly" :class="{ swapping: swap === i }">{{ h.scores[i] }}</view>
        </view>
      </view>
    </view>
    <view class="attr-choice">
      <view class="attr-choice-title">{{ h.origin }} · 背景加值</view>
      <view class="attr-choice-hint muted">选两项分别加 2 和 1，或三项各加 1。最终属性最高 20，每逢偶数调整值提高 1。</view>
      <view class="attr-chips">
        <template v-for="(row, i) in model.sheet.attributes" :key="row.key">
          <view v-if="model.bg?.abilities.includes(row.key)" class="attr-chip bonus"
            :class="{ 'attr-chip-on': h.bonuses[i] }" @tap="h.bonuses[i] = (h.bonuses[i] + 1) % 3">
            {{ row.label }} +{{ h.bonuses[i] }}
          </view>
        </template>
      </view>
      <view class="attr-choice-row">
        <view class="attr-chips">
          <view v-if="h.method === methods[0]" class="attr-chip" @tap="recommend">按职业分配</view>
          <view class="attr-chip" @tap="pairedBonus">推荐 +2 / +1</view>
          <view class="attr-chip" @tap="evenBonus">三项各 +1</view>
          <view class="attr-chip" @tap="h.bonuses.fill(0)">清空加值</view>
        </view>
      </view>
    </view>
    <view class="attr-final">
      <view class="attr-final-head">
        <view class="attr-final-title">最终属性</view>
        <view class="attr-final-hint muted">初始值 + 背景加值，点任意一项看来源</view>
      </view>
      <view class="attr-final-grid">
        <view v-for="row in model.sheet.attributes" :key="row.key" class="attr-final-cell"
          @tap="showSource(row.label, row.formula || String(row.value), row.value)">
          <view class="attr-final-value">{{ row.value }}</view>
          <view class="attr-final-label muted">{{ row.label }}</view>
        </view>
      </view>
    </view>
    <view class="attr-snapshot">
      <view v-for="item in snapshot" :key="item.label" class="attr-snap">
        <view class="attr-snap-value">{{ item.value }}</view>
        <view class="attr-snap-label muted">{{ item.label }}</view>
      </view>
    </view>
  </view>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import RuleText from '../RuleText.vue'
import { useCreation } from './useCreation'
import { costs, labels, methods, resetScores } from '../rules'
import { suggested } from '../guidance'
import { openKeyword } from '../../stores/keywords'
import { attributeSourceLines } from '../../utils/format'
const { h, page, model } = useCreation()
const primary = computed(() => model.value.job?.primary.map(k => labels[k]).join('、'))
const snapshot = computed(() => {
  const combat = model.value.sheet.combat
  return [
    { label: '生命上限', value: combat.hitPoints },
    { label: 'AC', value: combat.armorClass },
    { label: '先攻', value: combat.initiative },
    { label: '被动察觉', value: combat.passivePerception },
  ]
})
function modifier(score: number) {
  const n = Math.floor((score - 10) / 2)
  return '调整值 ' + (n >= 0 ? '+' : '') + n
}
function showSource(label: string, formula: string, value: number) {
  const key = '5R/属性来源/' + label
  openKeyword(key, { key, title: label, summary: '属性值 ' + value + ' · ' + modifier(value), content: '' },
    attributeSourceLines(formula))
}
function pairedBonus() {
  const order = (model.value.bg?.abilities || []).map((k) => labels[k])
  const choices = model.value.sheet.attributes
    .map((a, i) => ({ ...a, i }))
    .filter((a) => order.includes(a.label) && h.value.scores[a.i] < 20)
  const weight = (i: number) => suggested[h.value.job][i]
  choices.sort((a, b) => weight(b.i) - weight(a.i))
  if (choices.length < 2) return
  h.value.bonuses = h.value.scores.map((_, i) => (i === choices[0].i ? 2 : i === choices[1].i ? 1 : 0))
}
function recommend() {
  swap.value = -1
  h.value.scores = [...suggested[h.value.job]]
}
function evenBonus() {
  h.value.bonuses = model.value.sheet.attributes.map((a) => Number(model.value.bg?.abilities.includes(a.key)))
}
const buy = computed(() => h.value.method === methods[1])
const swap = ref(-1)
function changeMethod(m: string) {
  if (m === h.value.method) return
  swap.value = -1
  resetScores(h.value, m)
}
function roll() {
  swap.value = -1
  resetScores(h.value, methods[2])
}
function adjust(i: number, delta: number) {
  const scores = h.value.scores
  const next = scores[i] + delta
  if (next >= 8 && next <= 15 && costs[next - 8] - costs[scores[i] - 8] <= model.value.left) scores[i] = next
}
function exchange(i: number) {
  if (swap.value < 0) {
    swap.value = i
    return
  }
  const scores = h.value.scores
  const j = swap.value
  ;[scores[i], scores[j]] = [scores[j], scores[i]]
  swap.value = -1
}
</script>
<style scoped>
.point-buy {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 16px;
}
.adjust {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  background: #f4eadb;
}
.swapping {
  outline: 2px solid #805437;
  background: #f4eadb;
}
</style>
