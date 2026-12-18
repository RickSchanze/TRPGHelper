<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CharacterDetail } from '../api/types'
import CardResourcePanel from '../components/CardResourcePanel/CardResourcePanel.vue'
import { derived, half, fifth, fields, finances, credit, myth, type Points } from './rules'
import { rollCombatDice } from '../utils/combatRoll'
const props = defineProps<{ card: CharacterDetail }>()
defineEmits<{ resources: [{ resourceValues: Record<string, number>; updatedAt: string }] }>()
const c = computed(() => props.card.sheet.investigator)
const v = computed(() =>
  props.card.sheet.attributes.reduce<Points>((p, a) => {
    p[a.key] = a.value
    return p
  }, {}),
)
const stats = computed(() => derived(v.value, props.card.age || 25))
const cr = computed(() => props.card.sheet.skills.find((s) => s.name === credit)?.value || 0)
const wealth = computed(() => finances(cr.value, !!c.value?.modern))
const current = (key: string, n: number) => props.card.sheet.resourceValues?.[key] ?? n
const attributes = computed(() =>
  props.card.sheet.attributes.map((a) => (a.key === 'Luck' ? { ...a, value: current('luck', a.value) } : a)),
)
const resources = computed(() => {
  const { HP, MP, SAN } = stats.value
  const maximum = 99 - (props.card.sheet.skills.find((s) => s.name === myth)?.value || 0)
  return [
    {
      key: 'hp',
      label: '生命 HP',
      maximum: HP,
      current: current('hp', HP),
      description: '体质与体型之和的十分之一，向下取整。',
    },
    {
      key: 'mp',
      label: '魔法 MP',
      maximum: MP,
      current: current('mp', MP),
      description: '意志的五分之一，向下取整。',
    },
    {
      key: 'san',
      label: '理智 SAN',
      maximum,
      current: current('san', SAN),
      description: '初始理智 ' + SAN + '，最大理智为 99 减去克苏鲁神话。',
    },
    {
      key: 'luck',
      label: '幸运',
      maximum: 99,
      current: current('luck', v.value.Luck),
      description: '初始幸运 ' + v.value.Luck + '。',
    },
  ]
})
const query = ref(''),
  all = ref(false),
  result = ref(''),
  busy = ref(false)
const skills = computed(() =>
  props.card.sheet.skills.filter((x) =>
    query.value
      ? x.name.includes(query.value)
      : all.value ||
        !c.value ||
        x.name === credit ||
        c.value.choices.includes(x.name) ||
        c.value.interest[x.name],
  ),
)
async function test(name: string, n: number) {
  if (busy.value) return
  busy.value = true
  try {
    const { total } = await rollCombatDice('1d100')
    const outcome =
      total === 1
        ? '大成功'
        : total === 100 || (n < 50 && total >= 96)
          ? '大失败'
          : total <= fifth(n)
            ? '极难成功'
            : total <= half(n)
              ? '困难成功'
              : total <= n
                ? '常规成功'
                : '失败'
    result.value = name + '　' + total + ' / ' + n + '　' + outcome
    uni.showToast({ title: result.value, icon: 'none' })
  } catch {
    uni.showToast({ title: '检定失败，请重试', icon: 'none' })
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <view class="coc">
    <view v-if="v.POW" class="paper">
      <view class="title">调查员状态</view>
      <view v-if="c" class="hint">{{ c.method === 'buy' ? '购点 · ' + (c.pointBudget ?? 460) + ' 点' : '天命 · 标准掷骰' }}</view>
      <CardResourcePanel enforce-maximum :card-id="card.id" :resources="resources" @saved="$emit('resources', $event)" />
      <view class="stats"
        ><view>移动 MOV　{{ stats.MOV }}</view
        ><view>体格　{{ stats.体格 }}</view
        ><view>DB　{{ stats.DB }}</view></view
      >
    </view>
    <view class="paper">
      <view class="title">属性检定</view
      ><view class="hint">点击属性或技能投掷 D100。数值依次为常规、困难、极难。</view>
      <view class="inset" v-if="result">{{ result }}</view>
      <view class="checkline" v-for="a in attributes" :key="a.key" @tap="test(a.label, a.value)">
        <text>{{ a.label }} · {{ a.key }}</text
        ><text class="total">{{ a.value }}</text
        ><text>{{ half(a.value) }}</text
        ><text>{{ fifth(a.value) }}</text>
      </view>
    </view>
    <view class="paper">
      <view class="between"
        ><view class="title">调查技能</view
        ><button class="mini" @tap="all = !all">{{ all ? '仅本职与已投入' : '全部技能' }}</button></view
      >
      <input v-model="query" placeholder="搜索全部技能" />
      <view v-for="x in skills" :key="x.name" class="checkline" @tap="test(x.name, x.value)">
        <view
          >{{ x.name }}<text v-if="x.name === '母语' && c?.motherTongue"> · {{ c.motherTongue }}</text
          ><view class="small">{{ x.note }}</view></view
        >
        <text class="total">{{ x.value }}</text><text>{{ half(x.value) }}</text
        ><text>{{ fifth(x.value) }}</text>
      </view>
    </view>
    <view class="paper" v-if="c">
      <view class="title">个人档案 · {{ c.modern ? '现代' : '1920 年代' }}</view>
      <view>{{ card.sheet.gender }}　{{ c.birth || '出生地未填' }} → {{ c.home || '居住地未填' }}</view>
      <view v-for="k in fields" :key="k"
        ><view class="story" v-if="c.story[k]"
          ><text class="dim">{{ k }} {{ k === c.key ? '★ 关键连接' : '' }}</text
          ><view class="prose">{{ c.story[k] }}</view></view
        ></view
      >
      <view v-if="c.companions" class="story"
        >调查员同伴<view class="prose">{{ c.companions }}</view></view
      >
    </view>
    <view class="paper">
      <view class="title">资产与装备</view>
      <view class="between slot"><text>信用评级</text><text class="total">{{ cr }}%</text></view>
      <template v-if="c">
        <view class="between slot" v-for="(value, k) in wealth" :key="k"
          ><text>{{ k }}</text
          ><text>{{ value }}</text></view
        >
        <view class="prose">{{ c.assets }}</view>
      </template>
      <view v-for="(item, i) in card.sheet.items" :key="i">· {{ item }}</view>
      <view v-if="!c" class="prose">{{ card.sheet.background }}</view>
      <view v-if="card.sheet.notes" class="prose">{{ card.sheet.notes }}</view>
    </view>
  </view>
</template>
<style scoped lang="scss">
@use './sheet' as *;
</style>
