<template>
  <view class="panel revised">
    <view class="edition">DND 5R　/　2024　·　一级角色</view>
    <template v-if="page.kind === 'revisedClass'">
      <view class="heading">选择职业</view>
      <view class="small">点卡片选择职业，点「详情」查看成长路线。</view>
      <view class="grid"
        ><ChoiceCard
          compact
          v-for="job in coreJobs"
          :key="job.name"
          role="tile"
          kind="职业"
          :item="job"
          :selected="h.job === job.name"
          @pick="setJob"
      /></view>
      <BookOptions compact kind="职业" :options="jobOptions" :selected="[h.job]" @pick="setJob" />
      <view v-if="model.job" class="summary">{{ h.job }} · <RuleText :text="jobHint[h.job]" /></view>
    </template>
    <template v-if="page.kind === 'revisedOrigin'">
      <view class="heading">战役设定</view>
      <view class="wrap">
        <view
          class="tile"
          v-for="c in campaigns"
          :key="c"
          :class="{ active: (h.campaign || '随背景') === c }"
          @tap="h.campaign = c === '随背景' ? '' : c"
          >{{ c }}</view
        >
      </view>
      <view class="small">默认随背景采用专长所需设定。跨设定选项请与主持人确认。</view>
      <view class="heading">背景</view>
      <input v-model="bgQuery" class="field" placeholder="搜索背景、专长或熟练技能" />
      <view class="hint" v-if="!coreBackgrounds.length && !extraBackgrounds.length">未找到背景，试试专长名。</view>
      <view class="grid"
        ><ChoiceCard
          compact
          v-for="b in coreBackgrounds"
          :key="b.name"
          kind="背景"
          role="tile"
          :item="b"
          :selected="h.origin === b.name"
          @pick="setOrigin"
      /></view>
      <BookOptions compact kind="背景" :options="extraBackgrounds" :selected="[h.origin]" @pick="setOrigin" />
      <view v-if="model.bg" class="summary">
        <view>{{ h.origin }} · 起源专长　<RuleText kind="专长" :text="model.bg.feat" /></view>
        <view class="small">{{
          originHint[model.bg.feat] ||
          originBenefit ||
          (model.bg.feat.startsWith('魔法学徒')
            ? '稍后选择施法属性、两道戏法和一道一环法术。'
            : '扩展背景会记录此专长，请与主持人确认适用的设定与效果。')
        }}</view>
        <view>可加属性　<RuleText :text="abilities" /></view>
        <view>熟练　<RuleText :text="model.bg.skills.join('、')" />、{{ model.bg.tool }}</view>
      </view>
    </template>
    <template v-if="page.kind === 'revisedSpecies'">
      <view class="heading">物种</view>
      <input v-model="raceQuery" class="field" placeholder="搜索物种或特性" />
      <view class="hint" v-if="!coreRaces.length && !extraRaces.length">未找到物种，请更换关键词。</view>
      <view class="grid"
        ><ChoiceCard
          compact
          v-for="r in coreRaces"
          :key="r.name"
          kind="物种"
          role="tile"
          :item="r"
          :selected="h.species === r.name"
          @pick="h.species = $event"
      /></view>
      <BookOptions compact kind="物种" :options="extraRaces" :selected="[h.species]" @pick="h.species = $event" />
      <view v-if="model.race" class="summary"
        >{{ h.species }} · {{ model.race.sizes.join('或') }}　{{ model.race.speed }} 尺<view
          ><RuleText :text="model.race.traits.join('、')" /></view
      ></view>
    </template>
    <template v-if="page.kind === 'revisedLanguages'">
      <view class="small">已掌握通用语，再选两门标准语言。</view>
    </template>
    <template v-if="page.kind === 'revisedScores'">
      <view class="heading">基础属性</view>
      <view class="small">{{ h.job }}建议优先提升<RuleText :text="primary" />。</view>
      <view class="wrap">
        <view v-for="m in methods" :key="m" class="tile" :class="{ active: h.method === m }" @tap="changeMethod(m)">{{
          m
        }}</view>
      </view>
      <view v-if="buy" class="summary">剩余 {{ model.left }} / 27 点</view>
      <view v-else class="summary"
        >点击两个基础值交换位置。<text v-if="h.method === methods[2]" class="reroll" @tap="roll"
          >重掷 4d6 取高三</text
        ></view
      >
      <view class="small">{{ h.origin }}可加<RuleText :text="abilities" />。点击加值切换 0、1、2。</view>
      <view class="wrap">
        <view v-if="h.method === methods[0]" class="tile" @tap="recommend">按职业分配</view>
        <view class="tile" @tap="pairedBonus">推荐 +2 / +1</view>
        <view class="tile" @tap="evenBonus">三项各 +1</view>
        <view class="tile" @tap="h.bonuses.fill(0)">清空加值</view>
      </view>
      <view class="score"><text>属性</text><text>基础值</text><text>背景</text><text>总值</text></view>
      <view v-for="(a, i) in model.sheet.attributes" :key="a.key" class="score">
        <RuleText :text="a.label" />
        <view v-if="buy" class="counter"
          ><text @tap="adjust(i, -1)">−</text>{{ h.scores[i] }}<text @tap="adjust(i, 1)">＋</text></view
        >
        <view v-else class="tile" :class="{ active: swap === i }" @tap="exchange(i)">{{ h.scores[i] }}</view>
        <view
          v-if="model.bg?.abilities.includes(a.key)"
          class="tile"
          :class="{ active: h.bonuses[i] > 0 }"
          @tap="h.bonuses[i] = (h.bonuses[i] + 1) % 3"
          >+{{ h.bonuses[i] }}</view
        >
        <text v-else>—</text><text>{{ a.value }}</text>
      </view>
    </template>
    <template v-if="page.kind === 'revisedAlignment'">
      <view class="heading">角色姓名</view>
      <input v-model="h.name" maxlength="40" placeholder="为冒险者起个名字" class="field" />
      <view class="heading">性格与经历</view>
      <textarea v-model="h.story" maxlength="500" placeholder="选填，描述你的冒险者" class="field story" />
    </template>
    <view v-if="page.groups[0]?.title === '职业技能'" class="small">
      背景已获得　<RuleText :text="model.bg?.skills.join('、')" />
    </view>
    <view v-for="group in groups" :key="group.title">
      <view class="heading"
        >{{ group.title }}　<text class="small">{{ group.selected.length }} / {{ group.count }}</text></view
      >
      <view v-if="group.options.length > 12">
        <input v-model="search[group.title]" class="field" placeholder="输入名称筛选" />
        <view class="small">已选　{{ group.selected.join('、') || '暂无' }}</view>
        <view v-if="!group.shown.length" class="small">没有匹配项，请清空搜索。</view>
      </view>
      <view class="wrap">
        <ChoiceCard
          compact
          v-for="option in group.core"
          :key="option"
          :kind="group.title"
          role="tile"
          :item="{ name: option }"
          :selected="group.selected.includes(option)"
          @pick="pick(group, $event)"
      /></view>
      <BookOptions compact :kind="group.title" :options="group.extra" :selected="group.selected" @pick="pick(group, $event)" />
    </view>
    <view v-if="page.kind === 'revisedDetails'" class="summary">
      <view class="heading">核对角色</view>
      <view>{{ h.name }}　{{ h.species }} · {{ h.job }} · {{ h.origin }}</view>
      <view>生命 {{ combat.hitPoints }}　护甲等级 {{ combat.armorClass }}　速度 {{ combat.speed }} 尺</view>
      <view>先攻 {{ combat.initiative }}　被动察觉 {{ combat.passivePerception }}</view>
      <view>起源专长　<RuleText kind="专长" :text="model.sheet.backgroundFeatureName" /></view>
      <view>{{ model.sheet.featureChoices.职业施法 }}</view>
      <view class="small">属性　{{ summary.stats }}</view>
      <view class="reroll" @tap="expanded = !expanded">{{ expanded ? '收起明细' : '查看技能、装备与法术' }}</view>
      <template v-if="expanded">
        <view class="small">技能　<RuleText :text="summary.skills" /></view>
        <view class="small">装备　{{ summary.gear }}</view>
        <view v-if="summary.spells" class="small">法术　<RuleText :text="summary.spells" /></view>
        <view v-if="model.sheet.featureChoices.扩展来源" class="small">扩展　{{ model.sheet.featureChoices.扩展来源 }}</view>
      </template>
    </view>
    <view v-if="page.error" class="hint">{{ page.error }}</view>
  </view>
</template>

<script setup lang="ts">
import RuleText from './RuleText.vue'
import ChoiceCard from './ChoiceCard.vue'
import { computed, ref } from 'vue'
import { classes, backgrounds, races, labels, methods, costs, resetScores, type Hero, type build, type heroPages } from './rules'
import BookOptions from './BookOptions.vue'
import { bookOf, books } from './books'
import { suggested, originHint, jobHint } from './guidance'
const props = defineProps<{ h: Hero; page: ReturnType<typeof heroPages>[number]; model: ReturnType<typeof build> }>()
const expanded = ref(false)
const originBenefit = computed(() =>
  books.feats.find((f) => f.name === props.model.sheet.backgroundFeatureName)?.benefits.join('、')
)
const jobOptions = classes.map((job) => ({
  ...job,
  hint: '生命骰 d' + job.hd + ' · ' + job.primary.map((k) => labels[k]).join(' / '),
  primaryText: job.primary.map((key) => labels[key]).join(' / '),
}))
const coreJobs = jobOptions.filter((x) => !bookOf('职业', x.name))
const campaigns = ['随背景', '艾伯伦', '鸦阁魔域', '其他设定']
const bgQuery = ref(''),
  raceQuery = ref('')
const matchingBg = computed(() =>
  backgrounds.filter((x) => [x.name, x.feat, ...x.skills, x.tool].join(' ').includes(bgQuery.value.trim()))
)
const coreBackgrounds = computed(() => matchingBg.value.filter((x) => !bookOf('背景', x.name)))
const extraBackgrounds = computed(() =>
  matchingBg.value
    .filter((x) => bookOf('背景', x.name))
    .map((x) => ({ name: x.name, hint: x.feat + ' · ' + x.skills.join('、') }))
)
const matchingRaces = computed(() =>
  races.filter((x) => [x.name, ...x.traits].join(' ').includes(raceQuery.value.trim()))
)
const coreRaces = computed(() => matchingRaces.value.filter((x) => !bookOf('物种', x.name)))
const extraRaces = computed(() =>
  matchingRaces.value.filter((x) => bookOf('物种', x.name)).map((x) => ({ name: x.name, hint: x.traits.join('、') }))
)
const summary = computed(() => {
  const s = props.model.sheet
  return {
    stats: s.attributes.map((a) => a.label + a.value).join('、'),
    skills: s.skills.map((x) => x.name + (x.value >= 0 ? '+' : '') + x.value).join('、'),
    gear: s.equipment.map((x) => x.name + ' × ' + x.quantity).join('、'),
    spells: s.spells?.map((x) => x.name + '（' + x.note + '）').join('、'),
  }
})
function pairedBonus() {
  const order = (props.model.bg?.abilities || []).map((k) => labels[k])
  const choices = props.model.sheet.attributes
    .map((a, i) => ({ ...a, i }))
    .filter((a) => order.includes(a.label) && props.h.scores[a.i] < 20)
  const weight = (i: number) => suggested[props.h.job][i]
  choices.sort((a, b) => weight(b.i) - weight(a.i))
  if (choices.length < 2) return
  props.h.bonuses = props.h.scores.map((_, i) => (i === choices[0].i ? 2 : i === choices[1].i ? 1 : 0))
}
const search = ref<Record<string, string>>({})
const groups = computed(() =>
  props.page.groups.map((g) => {
    const shown =
      g.options.length <= 12 ? g.options : g.options.filter((x) => x.includes((search.value[g.title] || '').trim()))
    return {
      ...g,
      shown,
      core: shown.filter((x) => !bookOf(g.title, x)),
      extra: shown
        .filter((x) => bookOf(g.title, x))
        .map((name) => ({ name, hint: books.feats.find((f) => f.name === name)?.benefits.join('、') })),
    }
  })
)
const primary = computed(() => jobOptions.find((j) => j.name === props.h.job)?.primaryText)
function recommend() {
  swap.value = -1
  props.h.scores = [...suggested[props.h.job]]
}
function evenBonus() {
  props.h.bonuses = props.model.sheet.attributes.map((a) => Number(props.model.bg?.abilities.includes(a.key)))
}
const combat = computed(() => props.model.sheet.combat)
const abilities = computed(() => props.model.bg?.abilities.map((k) => labels[k]).join('、'))
const buy = computed(() => props.h.method === methods[1])
const swap = ref(-1)
function setJob(name: string) {
  if (props.h.job === name) return
  search.value = {}
  const drafts = (props.h.jobPicks ??= {})
  const old = props.h.job
  const stash: Record<string, string[]> = {}
  for (const g of props.model.groups)
    if (g.step === 5) {
      if (props.h.picks[g.title]) stash[g.title] = props.h.picks[g.title]
      delete props.h.picks[g.title]
    }
  if (old) drafts[old] = stash
  props.h.job = name
  Object.assign(props.h.picks, drafts[name] || {})
}
function setOrigin(name: string) {
  if (props.h.origin === name) return
  search.value = {}
  props.h.origin = name
  props.h.bonuses.fill(0)
}
function changeMethod(m: string) {
  if (m === props.h.method) return
  swap.value = -1
  resetScores(props.h, m)
}
function roll() {
  swap.value = -1
  resetScores(props.h, methods[2])
}
function adjust(i: number, delta: number) {
  const scores = props.h.scores
  const next = scores[i] + delta
  if (next >= 8 && next <= 15 && costs[next - 8] - costs[scores[i] - 8] <= props.model.left) scores[i] = next
}
function exchange(i: number) {
  if (swap.value < 0) {
    swap.value = i
    return
  }
  const scores = props.h.scores
  const j = swap.value
  ;[scores[i], scores[j]] = [scores[j], scores[i]]
  swap.value = -1
}
function pick(g: ReturnType<typeof build>['groups'][number], option: string) {
  const { selected, count, title } = g
  if (count === 1) props.h.picks[title] = [option]
  else if (selected.includes(option)) props.h.picks[title] = selected.filter((x) => x !== option)
  else if (selected.length < count) props.h.picks[title] = [...selected, option]
  else uni.showToast({ title: '已选满，请先取消一项', icon: 'none' })
}
</script>

<style scoped>
.revised {
  font-size: 28rpx;
  line-height: 1.55;
  color: #39281e;
}
.edition,
.hint,
.reroll {
  color: #94451e;
  font-weight: 600;
}
.edition,
.small {
  font-size: 24rpx;
}
.heading {
  margin: 30rpx 0 14rpx;
  font-size: 32rpx;
  font-weight: bold;
}
.small {
  opacity: 0.85;
  font-weight: 400;
  margin: 8rpx 0;
}
.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14rpx;
}
.score {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12rpx;
}
.wrap,
.counter {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}
.tile:not(.choice),
.field {
  background: #fffaf1;
  border: 2rpx solid #dcccb5;
  padding: 16rpx 21rpx;
  border-radius: 14rpx;
}
.active:not(.choice) {
  color: white;
  background: #773519;
  border-color: #773519;
}
.summary {
  background: #f4eadb;
  border-radius: 14rpx;
  margin: 22rpx 0;
  padding: 20rpx;
}
.score {
  grid-template-columns: 1fr 2fr 1fr 1fr;
  align-items: center;
  text-align: center;
  margin: 16rpx 0;
}
.counter {
  align-items: center;
  justify-content: space-between;
}
.counter text {
  padding: 14rpx;
  background: #f4eadb;
}
.story {
  height: 150rpx;
  width: auto;
}
.hint {
  margin-top: 24rpx;
}
.reroll {
  text-decoration: underline;
}
</style>
