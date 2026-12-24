<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CharacterDetail } from '../api/types'
import CardResourcePanel from '../components/CardResourcePanel/CardResourcePanel.vue'
import { adjust, ageRule, derived, half, fifth, fields, finances, credit, myth, type Points } from './rules'
import { explain, part } from '../utils/statSources'
import { check, modes as dice } from './checks'
import CombatPanel from './CombatPanel.vue'
import RuleLink from './RuleLink.vue'
import { request } from '../api/http'
const props = defineProps<{ card: CharacterDetail; readOnly?: boolean }>()
const emit = defineEmits<{ saved: [card: CharacterDetail]; resources: [{ resourceValues: Record<string, number>; updatedAt: string }] }>()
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
const attributes = computed(() => {
  const original = c.value ? adjust(c.value).sources : {}
  return props.card.sheet.attributes.map(a => {
    const value = a.key === 'Luck' ? current('luck', a.value) : a.value
    const sources = explain(original[a.key] || [], a.value)
    if (value !== a.value) sources.push(...explain([part('当前调整', value - a.value)]))
    return { ...a, value, sources }
  })
})
const agePenalty = computed(() => ageRule(props.card.age || 25).tier)
const movement = computed(() => [
  '力量 ' + v.value.STR, '敏捷 ' + v.value.DEX, '体型 ' + v.value.SIZ,
  '基础移动率 ' + (stats.value.MOV + agePenalty.value),
  ...(agePenalty.value ? ['年龄调整 −' + agePenalty.value] : []),
])
const buildSources = computed(() => ['力量 ' + v.value.STR, '体型 ' + v.value.SIZ, '查表合计 ' + (v.value.STR + v.value.SIZ)])
function skillSources(note: string | undefined, value: number) {
  if (!note) return explain([], value)
  return note.split(' · ').filter(line => !/^(本职|兴趣) 0$/.test(line))
    .map(line => line.replace(/^(本职|兴趣|成长) (\d+)$/, '$1 +$2'))
}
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
      sources: ['体质 ' + v.value.CON, '体型 ' + v.value.SIZ, '合计 ÷ 10 向下取整'],
    },
    {
      key: 'mp',
      label: '魔法 MP',
      maximum: MP,
      current: current('mp', MP),
      description: '意志的五分之一，向下取整。',
      sources: ['意志 ' + v.value.POW, '除以 5 向下取整'],
    },
    {
      key: 'san',
      label: '理智 SAN',
      maximum,
      current: current('san', SAN),
      description: '初始理智 ' + SAN + '，最大理智为 99 减去克苏鲁神话。',
      sources: ['初始意志 ' + SAN, '上限基础 99', '克苏鲁神话 −' + (99 - maximum)],
    },
    {
      key: 'luck',
      label: '幸运',
      maximum: 99,
      current: current('luck', v.value.Luck),
      description: '初始幸运 ' + v.value.Luck + '。',
      sources: ['初始幸运 ' + v.value.Luck, '上限 99'],
    },
  ]
})
const query = ref(''),
  all = ref(false),
  result = ref(''),
  busy = ref(false)
const checks = computed(() => c.value?.checks || [])
const development = ref<string[]>([])
const saving = ref(false)
const mode = ref(0)
const difficulty = ref(0)
const levels = ['常规','困难','极难']
async function develop(skill?: string) {
  if (saving.value || !c.value) return
  saving.value = true
  try {
    const response = await request<{ card: CharacterDetail; results: string[] }>({
      url: '/api/characters/' + props.card.id + '/development',
      method: 'POST',
      data: { skill, resolve: !skill, expectedUpdatedAt: props.card.updatedAt },
    })
    emit('saved', response.card)
    if (!skill) development.value = response.results
  } catch {
    uni.showToast({ title: '请刷新核对成长记录', icon: 'none' })
  } finally { saving.value = false }
}
function confirmPhase() {
  if (!checks.value.length || saving.value) return
  uni.showModal({
    title: '结算调查员成长',
    content: '请确认守秘人已宣布成长阶段。以下技能将分别检定并清除标记，结算后无法撤销。\n' + checks.value.join('、'),
    confirmText: '结算成长',
    success: (r) => { if (r.confirm) void develop() },
  })
}
const skills = computed(() =>
  props.card.sheet.skills.filter((x) =>
    query.value
      ? x.name.includes(query.value)
      : all.value ||
        !c.value ||
        x.name === credit ||
        checks.value.includes(x.name) ||
        c.value.improvements?.[x.name] ||
        c.value.choices.includes(x.name) ||
        c.value.interest[x.name],
  ),
)
async function test(name: string, n: number) {
  if (busy.value) return
  busy.value = true
  try {
    const rolled = await check(n,mode.value)
    result.value = name + '　' + rolled.text + ' · ' + levels[difficulty.value] +
      (rolled.rank >= difficulty.value + 2 ? '通过' : '未通过')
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
      <CardResourcePanel :read-only="readOnly" enforce-maximum :card-id="card.id" :resources="resources" @saved="$emit('resources', $event)" />
      <view class="stats">
        <view><RuleLink name="移动率" :value="stats.MOV" :sources="movement">移动 MOV　{{ stats.MOV }}</RuleLink></view>
        <view><RuleLink name="体格" :value="stats.体格" :sources="buildSources">体格　{{ stats.体格 }}</RuleLink></view>
        <view><RuleLink name="伤害加值" :value="stats.DB" :sources="buildSources">DB　{{ stats.DB }}</RuleLink></view>
      </view>
    </view>
    <CombatPanel v-if="v.DEX" :card="card" :dex="v.DEX" :db="stats.DB" />
    <view id="investigator-stats" class="paper">
      <view class="between">
        <view class="title">属性检定</view>
        <picker :range="dice" :value="mode + 2" :disabled="busy" @change="mode = Number($event.detail.value) - 2">
          <view class="roll-mode">{{ dice[mode + 2] }} ▾</view>
        </picker>
      </view>
      <view class="between">
        <RuleLink name="检定难度" />
        <picker :range="levels" :value="difficulty" :disabled="busy" @change="difficulty=Number($event.detail.value)">
          <view class="roll-mode">{{ levels[difficulty] }} ▾</view>
        </picker>
      </view>
      <view class="hint">点属性或技能掷 D100。奖励骰和惩罚骰共用个位，分别取最低和最高结果。</view>
      <view class="inset" v-if="result">{{ result }}</view>
      <view class="checkline dim legend"><text>属性</text><text>常规</text><text>困难</text><text>极难</text></view>
      <view class="checkline" v-for="a in attributes" :key="a.key" @tap="test(a.label, a.value)">
        <view>{{ a.label }} · {{ a.key }} <RuleLink :name="a.label" :sources="a.sources" :value="a.value">详情</RuleLink></view>
        <text class="total">{{ a.value }}</text
        ><text>{{ half(a.value) }}</text
        ><text>{{ fifth(a.value) }}</text>
      </view>
    </view>
    <view id="investigator-skills" class="paper">
      <view class="between"
        ><view class="title">调查技能</view
        ><button class="mini" @tap="all = !all">{{ all ? '仅本职与已投入' : '全部技能' }}</button></view
      >
      <view v-if="c && !readOnly" class="phase">
        <view class="between">
          <text>成长标记 · {{ checks.length }}</text>
          <button class="mini" :disabled="saving || !checks.length" @tap="confirmPhase">结算成长</button>
        </view>
        <view class="hint"><RuleLink name="技能成长" /> · 成功使用后按守秘人裁定标记。D100 超过当前技能值或大于 95 时增加 1D10。</view>
        <view v-if="checks.length">{{ checks.join('、') }}</view>
        <view v-for="line in development" :key="line" class="outcome">{{ line }}</view>
      </view>
      <view class="between search">
        <input v-model="query" class="flex" placeholder="搜索全部技能" />
        <picker :range="levels" :value="difficulty" :disabled="busy" @change="difficulty=Number($event.detail.value)">
          <view class="roll-mode">{{ levels[difficulty] }} ▾</view>
        </picker>
        <picker :range="dice" :value="mode + 2" :disabled="busy" @change="mode = Number($event.detail.value) - 2">
          <view class="roll-mode">{{ dice[mode + 2] }} ▾</view>
        </picker>
      </view>
      <view v-if="result" class="outcome">{{ result }}</view>
      <view class="checkline dim legend" :class="{ markable: c && !readOnly && !readOnly }">
        <text>技能</text><text>常规</text><text>困难</text><text>极难</text><text v-if="c && !readOnly">成长</text>
      </view>
      <view v-if="!skills.length" class="hint">没有匹配的技能，请更换关键词。</view>
      <view v-for="x in skills" :key="x.name" class="checkline" :class="{ markable: c && !readOnly }" @tap="test(x.name, x.value)">
        <view>
          {{ x.name }} <RuleLink :name="x.name" :sources="skillSources(x.note, x.value)" :value="x.value">详情</RuleLink>
          <text v-if="x.name === '母语' && c?.motherTongue"> · {{ c.motherTongue }}</text>
        </view>
        <text class="total">{{ x.value }}</text><text>{{ half(x.value) }}</text
        ><text>{{ fifth(x.value) }}</text>
        <button v-if="c && !readOnly && x.name !== credit && x.name !== myth" class="mark" :class="{ chosen: checks.includes(x.name) }"
          :disabled="saving" :aria-label="'成长标记 · ' + x.name" @tap.stop="develop(x.name)">{{ checks.includes(x.name) ? '✓' : '＋' }}</button>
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
    <view id="investigator-assets" class="paper">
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
.coc {
  .phase { background: #edf2e9; padding: 12px; border-radius: 12px; margin-bottom: 12px; font-size: 14px; }
  .legend { display: grid; font-size: 12px; cursor: default; font-weight: 600; }
  .markable { grid-template-columns: minmax(0, 1fr) repeat(3, minmax(28px, .24fr)) 38px; }
  .mark {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    font-size: 17px;
    line-height: 1;
    padding: 0;
    margin: 0;
  }
  .roll-mode { font-size: 13px; color: #225347; padding: 9px 10px; border-radius: 8px; background: #e5eee6; }
  .outcome { margin: 8px 0; color: #195846; font-size: 14px; }
  .search input { min-width: 0; width: auto; }
}
</style>
