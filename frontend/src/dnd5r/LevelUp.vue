<template>
  <view class="panel level-up">
    <view class="eyebrow">{{ describe(card) }}　/　总等级　{{ card.level }} → {{ result.next.level }} 级</view>
    <view class="heading">本级提升哪个职业？</view>
    <view class="options">
      <view
        v-for="c in current"
        :key="c.name"
        class="pick"
        :class="{ active: job === c.name }"
        @tap="chooseJob(c.name)"
        >{{ c.label }}</view
      >
      <view class="pick" @tap="more = !more">{{ more ? '收起兼职' : '+ 新增兼职' }}</view>
    </view>
    <view v-if="more">
      <view class="hint"
        >新旧职业都要满足属性要求。兼职只获得指定训练，不重复获得起始装备、豁免熟练或叠加额外攻击。</view
      >
      <view class="grid"
        ><ChoiceCard
          v-for="c in available"
          :key="c.name"
          role="pick"
          kind="职业"
          :item="c"
          :selected="job === c.name"
          @pick="chooseJob"
      /></view>
      <BookOptions kind="职业" :options="extraJobs" :selected="[job]" @pick="chooseJob" />
    </view>
    <view class="title">本级成长 · {{ job }} {{ classLevel(card, job) + 1 }} 级</view>
    <view class="summary">
      <view>生命上限　{{ card.sheet.combat.hitPoints }} → {{ combat.hitPoints }}　(+{{ result.hpGain }})</view>
      <view
        ><RuleText text="熟练加值" />　+{{ combat.proficiencyBonus }}　　<RuleText text="护甲等级" />　{{
          combat.armorClass
        }}</view
      >
      <view v-if="result.gains.length"><RuleText :text="result.gains.join('、')" :owners="featureOwners" /></view>
      <view v-if="gains" class="hint">更新后的上限　<RuleText :text="gains" /></view>
    </view>
    <view v-if="swaps.length" class="summary swaps">
      <view class="swap-title">升级替换 · 可选</view>
      <view class="hint">点选要换出的法术或戏法。每类限换一道，不占新增名额。</view>
      <view v-for="g in swaps" :key="g.title" class="swap">
        <view class="swap-header">
          <view class="swap-title">{{ g.title === '替换旧法术' ? '替换法术' : '替换戏法' }}</view>
          <view class="pick" :class="{ active: g.selected.includes('保留全部') }" @tap="pick(g, '保留全部')">不替换</view>
        </view>
        <view class="spell-grid">
          <view v-for="name in g.outgoing" :key="name" class="pick" :class="{ active: g.selected.includes(name) }"
            @tap="pick(g, name)">{{ spellLabel(name) }}</view>
        </view>
        <view v-if="g.incoming" class="block">
          <view v-if="g.incoming.selected.length" class="swap-result">
            <text>{{ g.selected[0] }} → {{ g.incoming.selected[0] }}</text>
            <view class="pick" @tap="clearIncoming(g)">重新选择</view>
          </view>
          <template v-else>
            <view class="heading">{{ g.incoming.title }} · 替换「{{ g.selected[0] }}」</view>
            <LevelUpOptions :key="job + g.selected[0]" :group="g.incoming" @pick="pick" />
          </template>
        </view>
      </view>
    </view>
    <view class="heading">新增生命值</view>
    <view class="options">
      <view class="pick" :class="{ active: !roll }" @tap="roll = 0">固定值 {{ result.fixed }}</view>
      <view class="pick" :class="{ active: roll }" @tap="roll = 1 + Math.floor(Math.random() * sides)"
        >掷 d{{ sides }}{{ roll ? '　' + roll : '' }}</view
      >
    </view>
    <view class="hint">体质调整值变化时，前几级的生命也会重算。</view>
    <view v-for="g in visible" :key="g.title" class="block">
      <view class="heading"
        >{{ g.title }}　<text class="hint">{{ g.selected.length }} / {{ g.count }}</text></view
      >
      <view v-if="g.title === '专长' && featHint" class="summary"><RuleText :text="featHint" /></view>
      <view v-if="g.hint" class="hint"><RuleText :text="g.hint" /></view>
      <view v-if="g.title === '子职'">
        <ChoiceCard
          v-for="p in corePaths"
          :key="p.name"
          role="pick path"
          kind="子职"
          :item="p"
          :selected="g.selected.includes(p.name)"
          @pick="pick(g, $event)"
        />
        <BookOptions kind="子职" :options="extraPaths" :selected="g.selected" @pick="pick(g, $event)" />
      </view>
      <LevelUpOptions v-else :key="job + g.title" :group="g" :locked="g.title === '专长' ? result.locked : []"
        @pick="pick" />
    </view>
    <view class="summary">
      <view v-if="result.missing.length">还需完成　{{ pending }}</view>
      <view v-else>已完成本级选择，保存后进入 {{ result.next.level }} 级。</view>
      <view class="hint">升级保留已消耗的资源。保存后不能在这里撤回。</view>
    </view>
    <button class="btn submit" :disabled="saving || !result.ready" @tap="save">
      {{ saving ? '保存中…' : '保存升级' }}
    </button>
  </view>
</template>

<script setup lang="ts">
import RuleText from './RuleText.vue'
import ChoiceCard from './ChoiceCard.vue'
import LevelUpOptions from './LevelUpOptions.vue'
import { computed, ref } from 'vue'
import type { CharacterDetail } from '../api/types'
import { request } from '../api/http'
import { advance, spellLabel, type Picks, type Selection } from './growth'
import data from './progression.json'
import { labels } from './rules'

import { describe, classLevel, jobOptions, tracks } from './multiclass'
import { books, bookOf } from './books'
import BookOptions from './BookOptions.vue'
import { careers, hitDie } from './combat'
const props = defineProps<{ card: CharacterDetail }>()
const roll = ref(0)
const saving = ref(false)
const picks = ref<Picks>({})
const job = ref(props.card.className!)
const more = ref(false)
const choices = computed(() => jobOptions(props.card))
const current = computed(() => choices.value.filter((x) => classLevel(props.card, x.name)))
const fresh = computed(() => choices.value.filter((x) => !classLevel(props.card, x.name)))
const available = computed(() => fresh.value.filter((x) => !bookOf('职业', x.name)))
const extraJobs = computed(() => fresh.value.filter((x) => bookOf('职业', x.name)))
const drafts = new Map<string, { roll: number; picks: Picks }>()
function chooseJob(name: string) {
  if (saving.value || name === job.value) return
  drafts.set(job.value, { roll: roll.value, picks: picks.value })
  job.value = name
  roll.value = drafts.get(name)?.roll || 0
  picks.value = drafts.get(name)?.picks || {}
}
const sides = computed(() => hitDie(job.value))
const result = computed(() => advance(props.card, picks.value, roll.value, job.value))
const featureOwners = computed(() => [job.value, tracks(result.value.next).find((t) => t.name === job.value)?.sub || ''])
const combat = computed(() => result.value.next.sheet.combat)
const featHint = computed(() => {
  const feat = [...data.feats, ...books.feats].find((x) => x.name === picks.value.专长?.[0])
  if (feat?.name === '强效龙纹') return '龙纹施法属性 +1。获得龙纹专用法术位，短休或长休恢复。'
  return feat?.stats.length
    ? (feat.epic ? '传奇恩惠' : '通用专长') + '　' + feat.stats.map((k) => labels[k]).join('、') + '中一项 +1'
    : ''
})
const pending = computed(() => result.value.missing.map((x) => x.title).join('、'))
const gains = computed(() =>
  result.value.increases
    .filter((p) => p.key !== 'hp' && p.group !== '伙伴状态')
    .map((p) => p.label + ' × ' + p.max)
    .join('、')
)
const paths = computed(() => Object.keys(careers[job.value].paths).map((name) => ({ name })))
const corePaths = computed(() => paths.value.filter((p) => !bookOf('子职', p.name)))
const extraPaths = computed(() => paths.value.filter((p) => bookOf('子职', p.name)))
const isSwap = (title: string) => /^(替换旧|换入)(法术|戏法)$/.test(title)
const incomingTitle = (g: Selection) => g.title.replace('替换旧', '换入')
const swaps = computed(() => {
  const { groups } = result.value
  return groups.filter((g) => g.title.startsWith('替换旧')).reverse().map((g) => ({
    ...g,
    outgoing: g.options.filter((name) => name !== '保留全部'),
    incoming: groups.find((x) => x.title === incomingTitle(g)),
  }))
})
const visible = computed(() => result.value.groups.filter((g) => !isSwap(g.title)))
function clearIncoming(g: Selection) {
  if (saving.value) return
  delete picks.value[incomingTitle(g)]
}
function pick(g: Selection, name: string) {
  if (saving.value) return
  if (g.title.startsWith('替换旧') && !g.selected.includes(name)) clearIncoming(g)
  if (g.title === '子职' && !g.selected.includes(name)) {
    picks.value = Object.fromEntries(Object.entries(picks.value).filter(([key]) => isSwap(key)))
  }
  if (g.count === 1) picks.value[g.title] = [name]
  else if (g.selected.includes(name)) picks.value[g.title] = g.selected.filter((x) => x !== name)
  else if (g.selected.length < g.count) picks.value[g.title] = [...g.selected, name]
  else uni.showToast({ title: '请先取消一项，再改选', icon: 'none' })
}
async function save() {
  if (saving.value || !result.value.ready) return
  const { next, resourceChanges } = result.value
  saving.value = true
  try {
    await request<CharacterDetail>({
      url: '/api/characters/' + props.card.id,
      method: 'PUT',
      data: {
        level: next.level,
        subclassName: next.subclassName,
        sheet: next.sheet,
        resourceChanges,
        expectedUpdatedAt: props.card.updatedAt,
      },
    })
    uni.redirectTo({ url: '/pages/detail/detail?id=' + props.card.id })
  } catch {
    saving.value = false
  }
}
</script>
<style scoped>
.locked {
  opacity: 0.65;
}
.level-up {
  color: #35241b;
  font-size: 28rpx;
  line-height: 1.6;
}
.eyebrow {
  font-weight: bold;
  color: #884123;
}
.title {
  font-size: 38rpx;
  font-weight: 700;
}
.heading {
  margin: 28rpx 0 12rpx;
  font-size: 31rpx;
  font-weight: bold;
}
.summary {
  background: #f4eadb;
  padding: 20rpx;
  margin: 20rpx 0;
  border-radius: 14rpx;
}
.swap-title { font-weight: 700; color: #693419; }
.swap { margin-top: 18rpx; }
.swap .spell-grid { margin-top: 10rpx; }
.swap .pick {
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 12rpx;
  font-size: 25rpx;
}
.swap-header,
.swap-result {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12rpx;
  margin-top: 12rpx;
  font-weight: 600;
}
.swap-result .pick { flex-shrink: 0; }
.hint {
  font-size: 24rpx;
  font-weight: 400;
  margin: 10rpx 0;
  color: #735d4c;
}
.options {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}
.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14rpx;
}
.pick:not(.choice) {
  border: 2rpx solid #dcccb5;
  border-radius: 14rpx;
  padding: 16rpx 20rpx;
  background: #fffaf1;
}
.active:not(.choice),
.submit {
  color: white;
  background: #773519;
  border-color: #773519;
}
</style>
