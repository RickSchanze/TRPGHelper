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
      <view class="stat-changes">
        <view v-for="row in changes" :key="row.label">
          <view class="hint"><RuleText :text="row.label" /></view>
          <text v-if="row.before !== row.after">{{ row.before }} → </text>{{ row.after }}
        </view>
      </view>
      <view v-if="result.gains.length"><RuleText :text="result.gains.join('、')" :owners="featureOwners" /></view>
      <view v-if="gains" class="hint">更新后的上限　<RuleText :text="gains" /></view>
    </view>
    <view v-if="result.missing.length" class="todo">
      <view class="hint">待完成 · 点选可跳转</view>
      <view class="options">
        <button v-for="g in missing" :key="g.title" class="pick" @tap="jump(g)">
          {{ g.title }} · 还需 {{ g.count - g.selected.length }} 项
        </button>
      </view>
    </view>
    <view v-if="swaps.length" id="swaps" class="summary swaps">
      <view class="swap-title">升级替换 · 可选</view>
      <view class="hint">点「详情」查看规则，点名称选择换出。每类限换一道，不占新增名额。</view>
      <view v-for="g in swaps" :key="g.title" class="swap">
        <view class="swap-header">
          <view class="swap-title">{{ g.title === '替换旧法术' ? '替换法术' : '替换戏法' }}</view>
          <view class="pick" :class="{ active: g.selected.includes('保留全部') }" @tap="pick(g, '保留全部')">不替换</view>
        </view>
        <view class="spell-grid">
          <view v-for="name in g.outgoing" :key="name" class="pick swap-old" :class="{ active: g.selected.includes(name) }"
            @tap="pick(g, name)">
            <text>{{ spellLabel(name) }}</text>
            <button class="swap-detail" :aria-label="'查看' + name + '详情'" @tap.stop="inspectSpell(name)">详情 ›</button>
          </view>
        </view>
        <view v-if="g.incoming" class="block">
          <view v-if="g.incoming.selected.length" class="swap-result">
            <text><RuleText kind="法术" :text="g.selected[0]" /> → <RuleText kind="法术" :text="g.incoming.selected[0]" /></text>
            <view class="pick" @tap="clearIncoming(g)">重新选择</view>
          </view>
          <template v-else>
            <view class="heading">{{ g.incoming.title }} · 替换「<RuleText kind="法术" :text="g.selected[0]" />」</view>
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
    <view v-for="(g, i) in visible" :id="'choice-' + i" :key="g.title" class="block">
      <view class="heading"
        >{{ g.title }}　<text class="hint">{{ g.selected.length }} / {{ g.count }}</text></view
      >
      <view v-if="g.title === '专长' && g.selected.length" class="summary">
        <RuleText kind="专长" :text="g.selected[0]" />
        <view v-for="item in featDetails" :key="item.title">
          {{ item.title }} · {{ item.selected[0] }}{{ item.title === '能量掌控' ? '' : result.featCapped ? '（已达上限）' : ' +1' }}
        </view>
        <view class="options">
          <button v-if="featDetails.length" class="pick" @tap="editFeat(g.selected[0])">修改选择</button>
          <button class="pick" @tap="showFeats = !showFeats">{{ showFeats ? '收起列表' : '更换专长' }}</button>
        </view>
      </view>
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
      <LevelUpOptions v-else-if="g.title !== '专长' || !g.selected.length || showFeats" :key="job + g.title" :group="g" :locked="g.title === '专长' ? result.locked : []"
        @pick="pick" />
    </view>
    <view class="summary">
      <view v-for="line in decisions" :key="line.title" class="review-line">
        <text class="hint">{{ line.title }}</text>
        <RuleText :text="line.selected.join('、')" />
      </view>
      <view v-if="result.missing.length">还需完成　{{ pending }}</view>
      <view v-else>已完成本级选择，保存后进入 {{ result.next.level }} 级。</view>
      <view class="hint">升级保留已消耗的资源。保存后不能在这里撤回。</view>
    </view>
    <button class="btn submit" :disabled="saving || !result.ready" @tap="save">
      {{ saving ? '保存中…' : '保存升级' }}
    </button>
    <view v-if="draft" class="feat-mask" @tap.self="draft = null">
      <view class="feat-dialog" role="dialog" aria-modal="true">
        <view class="title">{{ draft.专长[0] }}</view>
        <view v-for="item in draftDetails" :key="item.title">
          <view class="heading">{{ item.title }}</view>
          <view class="hint">{{ item.hint }}</view>
          <view v-if="item.title === '专长属性' && preview?.featCapped" class="hint">该属性已达上限，确认后不会增加属性值。</view>
          <view class="feat-buttons">
            <button v-for="name in item.options" :key="name" class="pick"
              :class="{ active: item.selected.includes(name) }" @tap="draft[item.title] = [name]">{{ name }}</button>
          </view>
        </view>
        <view class="feat-actions">
          <button class="pick" @tap="draft = null">取消</button>
          <button class="pick submit" :disabled="!complete" @tap="confirmFeat">确认选择</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { orderSpellEntries } from '../utils/spellOrder'
import RuleText from './RuleText.vue'
import ChoiceCard from './ChoiceCard.vue'
import LevelUpOptions from './LevelUpOptions.vue'
import { computed, ref } from 'vue'
import type { CharacterDetail } from '../api/types'
import { request } from '../api/http'
import { advance, spellLabel, type Picks, type Selection } from './growth'
import { guide, isSpellGroup, orderedSpellGroups } from './guide'
import { openKeyword } from '../stores/keywords'
function inspectSpell(name: string) {
  const rule = guide(name, '法术')
  if (rule) openKeyword(rule.key, rule)
}

import { describe, classLevel, jobOptions, tracks } from './multiclass'
import { bookOf, compareSpellNames } from './books'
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
const changes = computed(() => [
  { label: '熟练加值', before: '+' + props.card.sheet.combat.proficiencyBonus, after: '+' + combat.value.proficiencyBonus },
  { label: '护甲等级', before: props.card.sheet.combat.armorClass, after: combat.value.armorClass },
  { label: '速度（尺）', before: props.card.sheet.combat.speed, after: combat.value.speed },
  ...result.value.next.sheet.attributes.flatMap((row) => {
    const before = props.card.sheet.attributes.find((a) => a.key === row.key)?.value
    return before === row.value ? [] : [{ label: row.label, before, after: row.value }]
  }),
])
const detailTitles = ['专长属性', '能量掌控', '第一点', '第二点']
const isFeatDetail = (g: Selection) => detailTitles.includes(g.title)
const featDetails = computed(() => result.value.groups.filter(isFeatDetail))
const draft = ref<Picks | null>(null)
const showFeats = ref(false)
const preview = computed(() => draft.value ? advance(props.card, draft.value, roll.value, job.value) : null)
const draftDetails = computed(() => preview.value?.groups.filter(isFeatDetail) || [])
const complete = computed(() => draftDetails.value.every((g) => g.selected.length === g.count))
function editFeat(name: string) {
  const next = { ...picks.value, 专长: [name] } as Picks
  if (name !== picks.value.专长?.[0]) {
    for (const title of detailTitles) delete next[title]
  }
  draft.value = next
  if (!draftDetails.value.length) confirmFeat()
}
function confirmFeat() {
  if (!draft.value || !complete.value) return
  picks.value = draft.value
  draft.value = null
  showFeats.value = false
}
const missing = computed(() => orderedSpellGroups(result.value.missing))
const pending = computed(() => missing.value.map((x) => x.title).join('、'))
const gains = computed(() =>
  orderSpellEntries(result.value.increases, p => p.spell)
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
  return orderedSpellGroups(groups.filter(g => g.title.startsWith('替换旧'))).map((g) => ({
    ...g,
    outgoing: g.options.filter((name) => name !== '保留全部').sort(compareSpellNames),
    incoming: groups.find((x) => x.title === incomingTitle(g)),
  }))
})
const visible = computed(() => orderedSpellGroups(result.value.groups.filter(g => !isSwap(g.title) && !isFeatDetail(g))))
const decisions = computed(() => orderedSpellGroups(result.value.groups
  .filter(g => g.selected.length && !g.selected.includes('保留全部')), true)
  .map(g => isSpellGroup(g) ? { ...g, selected: [...g.selected].sort(compareSpellNames) } : g))
function jump(group: Selection) {
  const index = visible.value.findIndex((g) => g.title === group.title)
  uni.pageScrollTo({ selector: index < 0 ? '#swaps' : '#choice-' + index, offsetTop: -96, duration: 220 })
}
function clearIncoming(g: Selection) {
  if (saving.value) return
  delete picks.value[incomingTitle(g)]
}
function pick(g: Selection, name: string) {
  if (saving.value) return
  if (g.title === '专长') return editFeat(name)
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
.feat-mask {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: rgba(35, 22, 14, .55);
  display: flex;
  align-items: center;
  justify-content: center;
}
.feat-dialog {
  width: 90%;
  max-width: 480px;
  max-height: 85vh;
  overflow-y: auto;
  overscroll-behavior: contain;
  box-sizing: border-box;
  padding: 32rpx;
  border-radius: 24rpx;
  background: #fffaf1;
}
.feat-buttons, .feat-actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
}
.feat-actions { grid-template-columns: 1fr 1fr; margin-top: 36rpx; }
.level-up button.pick { margin: 0; font-size: 28rpx; line-height: 1.5; }
.level-up button.pick::after { border: 0; }
.feat-actions button.submit.pick { background: #773519; color: white; }
.feat-actions button[disabled] { opacity: .5; }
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
.stat-changes { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); margin: 8rpx 0 18rpx; gap: 12rpx; }
.stat-changes .hint { margin: 0; }
.review-line { display: grid; grid-template-columns: 32% minmax(0,1fr); gap: 16rpx; padding: 10rpx 0; border-bottom: 1px solid #ddcdb6; }
.review-line .hint { margin: 0; }
.review-line:last-of-type { margin-bottom: 14rpx; }
.level-up .todo button.pick { font-size: 24rpx; padding: 10rpx 16rpx; }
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
.swap .pick.swap-old { justify-content: space-between; gap: 8rpx; text-align: left; padding: 6rpx 10rpx 6rpx 16rpx; }
.swap-detail { flex: none; padding: 12rpx 4rpx; margin: 0; background: transparent; color: inherit; font-size: 24rpx; line-height: 1.5; text-decoration: underline; }
.swap-detail::after { border: 0; }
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
