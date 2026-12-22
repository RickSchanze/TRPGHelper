<template>
  <view class="panel revised">
    <view class="edition">DND 5R　/　2024　·　一级角色</view>
    <template v-if="page.kind === 'revisedClass'">
      <view class="heading">选择职业</view>
      <view class="small">点「详情」查看职业特性和成长路线。</view>
      <view class="grid"
        ><ChoiceCard
          v-for="job in coreJobs"
          :key="job.name"
          role="tile" creation
          kind="职业"
          :item="job"
          :selected="h.job === job.name"
          @pick="setJob"
      /></view>
      <BookOptions creation kind="职业" :options="jobOptions" :selected="[h.job]" @pick="setJob" />
    </template>
    <template v-if="page.kind === 'revisedOrigin'">
      <view class="heading">战役设定</view>
      <view class="wrap campaigns">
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
      <view class="heading">选择背景</view>
      <view class="small">背景决定属性加值、起源专长和熟练项。</view>
      <view v-if="!model.bg || changingBackground">
        <input v-model="bgQuery" class="field" placeholder="搜索背景、专长或熟练技能" />
        <view class="hint" v-if="!coreBackgrounds.length && !extraBackgrounds.length">未找到背景，试试专长名。</view>
        <view class="grid"
          ><ChoiceCard
            v-for="b in coreBackgrounds"
            :key="b.name"
            kind="背景"
            role="tile" creation
            :item="b"
            :selected="h.origin === b.name"
            @pick="setOrigin"
        /></view>
        <BookOptions creation kind="背景" :options="extraBackgrounds" :selected="[h.origin]" @pick="setOrigin" />
      </view>
      <view v-if="model.bg" class="summary">
        <view class="change" @tap="changingBackground = !changingBackground">{{ changingBackground ? '收起' : '更换背景' }}</view>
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
      <view class="heading">选择物种</view>
      <view class="small">物种决定体型、速度和天生特性。</view>
      <view v-if="!model.race || changingRace">
        <input v-model="raceQuery" class="field" placeholder="搜索物种或特性" />
        <view class="hint" v-if="!coreRaces.length && !extraRaces.length">未找到物种，请更换关键词。</view>
        <view class="grid"
          ><ChoiceCard
            v-for="r in coreRaces"
            :key="r.name"
            kind="物种"
            role="tile" creation
            :item="r"
            :selected="h.species === r.name"
            @pick="setRace"
        /></view>
        <BookOptions creation kind="物种" :options="extraRaces" :selected="[h.species]" @pick="setRace" />
      </view>
      <view v-if="model.race" class="summary">
        <view class="change" @tap="changingRace = !changingRace">{{ changingRace ? '收起' : '更换物种' }}</view>
        {{ h.species }} · {{ model.race.sizes.join('或') }}　{{ model.race.speed }} 尺<view
          ><RuleText :text="model.race.traits.join('、')" /></view
      ></view>
    </template>
    <template v-if="page.kind === 'revisedScores'">
      <view class="heading">基础属性</view>
      <view class="small">{{ h.job }}建议优先提升<RuleText :text="primary" />。</view>
      <view class="wrap methods">
        <view v-for="m in methods" :key="m" class="tile" :class="{ active: h.method === m }" @tap="changeMethod(m)">{{
          m
        }}</view>
      </view>
      <view v-if="buy" class="summary">剩余 {{ model.left }} / 27 点</view>
      <view v-else class="summary"
        >点两个基础值可交换位置。<text v-if="h.method === methods[2]" class="reroll" @tap="roll"
          >重掷 4d6 取高三</text
        ></view
      >
      <view class="small">{{ h.origin }}可加<RuleText :text="abilities" />。点击加值切换 0、1、2。</view>
      <view class="wrap presets">
        <view v-if="h.method === methods[0]" class="tile" @tap="recommend">按职业分配</view>
        <view class="tile" @tap="pairedBonus">推荐 +2 / +1</view>
        <view class="tile" @tap="evenBonus">三项各 +1</view>
        <view class="tile" @tap="h.bonuses.fill(0)">清空加值</view>
      </view>
      <view class="score labels"><text>属性</text><text>基础值</text><text>背景</text><text>总值</text></view>
      <view v-for="(a, i) in model.sheet.attributes" :key="a.key" class="score">
        <RuleText :text="a.label" />
        <view v-if="buy" class="counter"
          ><text class="adjust" @tap="adjust(i, -1)">−</text>{{ h.scores[i] }}<text class="adjust" @tap="adjust(i, 1)">＋</text></view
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
    <template v-if="page.kind === 'revisedOrigin' && model.bg">
      <view class="heading">角色姓名</view>
      <input v-model="h.name" maxlength="40" placeholder="为冒险者起个名字" class="field" />
      <view class="heading">性格与经历</view>
      <textarea v-model="h.story" maxlength="500" placeholder="选填，描述你的冒险者" class="field story" />
    </template>
    <template v-if="page.kind === 'revisedDetails'">
      <view class="heading">技能与特性</view>
      <view class="small">背景已获得　<RuleText :text="model.bg?.skills.join('、')" />。展开各组完成选择。</view>
    </template>
    <template v-if="page.kind === 'revisedGear'">
      <view class="heading">起始装备</view>
      <view class="small">职业和背景各选一套。选好后可在下方核对生命值和护甲等级。</view>
    </template>
    <view v-for="(group, index) in groups" :id="'hero-group-' + index" :key="group.title" class="group">
      <view class="group-head" :class="{ pinned: group.open && !group.fixed }" :aria-expanded="group.open" @tap="!group.fixed && toggleGroup(index)">
        <text>{{ group.title }}</text>
        <text class="count">{{ group.selected.length }} / {{ group.count }}　{{ group.fixed ? '' : group.open ? '▾' : '▸' }}</text>
      </view>
      <view v-if="!group.open && group.selected.length" class="small">{{ group.selected.join('、') }}</view>
      <template v-if="group.open">
        <view v-if="group.hint" class="small">{{ group.hint }}</view>
        <view v-if="group.options.length > 12">
          <input v-model="search[group.title]" class="field" placeholder="输入名称筛选" />
          <view class="small">已选　{{ group.selected.join('、') || '暂无' }}</view>
          <view v-if="!group.shown.length" class="small">没有匹配项，请清空搜索。</view>
        </view>
        <view :class="[page.kind === 'revisedGear' ? 'kits' : 'grid', { languages: group.title.includes('语言') }]">
          <ChoiceCard
            v-for="option in group.core"
            :key="option"
            :kind="group.title"
            role="tile" creation
            :item="{ name: option }"
            :selected="group.selected.includes(option)"
            @pick="pick(group, $event)"
        /></view>
        <BookOptions creation :kind="group.title" :options="group.extra" :selected="group.selected" @pick="pick(group, $event)" />
      </template>
    </view>
    <view v-if="page.kind === 'revisedGear' && !page.error" class="summary">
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
import { computed, nextTick, ref } from 'vue'
import { classes, backgrounds, races, labels, methods, costs, resetScores, type Hero, type build, type heroPages } from './rules'
import BookOptions from './BookOptions.vue'
import { bookOf, books } from './books'
import { suggested, originHint, groupHints } from './guidance'
const props = defineProps<{ h: Hero; page: ReturnType<typeof heroPages>[number]; model: ReturnType<typeof build> }>()
const expanded = ref(false)
const changingRace = ref(false)
const changingBackground = ref(false)
const openGroup = ref<string>()
function toggleGroup(index: number) {
  const group = groups.value[index]
  openGroup.value = group.open ? '' : group.title
  if (!group.open) nextTick(() => uni.pageScrollTo({ selector: '#hero-group-' + index, offsetTop: -65, duration: 150 }))
}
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
const groups = computed(() => {
  const page = props.page
  if (page.kind === 'revisedOrigin' && !props.model.bg) return []
  const firstMissing = page.groups.find(g => g.selected.length < g.count)
  const current = openGroup.value ?? firstMissing?.title
  const fixed = page.kind === 'revisedGear' || page.kind === 'revisedSpecies'
  return page.groups.map((g) => {
    const shown =
      g.options.length <= 12 ? g.options : g.options.filter((x) => x.includes((search.value[g.title] || '').trim()))
    return {
      ...g,
      fixed,
      open: fixed || current === g.title,
      hint: groupHints[g.title] || '',
      shown,
      core: shown.filter((x) => !bookOf(g.title, x)),
      extra: shown
        .filter((x) => bookOf(g.title, x))
        .map((name) => ({ name, hint: books.feats.find((f) => f.name === name)?.benefits.join('、') })),
    }
  })
})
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
function setRace(name: string) {
  changingRace.value = false
  props.h.species = name
}
function setOrigin(name: string) {
  changingBackground.value = false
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
  openGroup.value = title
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
.change {
  float: right;
  color: #8a411d;
  text-decoration: underline;
}
.group {
  margin-top: 20rpx;
  border-top: 1px solid #dcccb5;
}
.group-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 18rpx 0;
  font-weight: 600;
}
.count {
  color: #8a411d;
  font-size: 25rpx;
  white-space: nowrap;
}
.kits {
  display: grid;
  gap: 12rpx;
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
.counter .adjust {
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
@media (max-width: 600px) {
  .revised {
    font-size: 16px;
    overflow-wrap: anywhere;
  }
  .edition {
    font-size: 12px;
  }
  .heading {
    margin: 8px 0 4px;
    font-size: 19px;
  }
  .small, .hint, .count {
    font-size: 14px;
    line-height: 1.55;
    margin: 4px 0 10px;
  }
  .grid:not(.languages), .kits {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }
  .field {
    box-sizing: border-box;
    width: 100%;
    height: 46px;
    margin: 8px 0 12px;
    padding: 0 10px;
    font-size: 16px;
  }
  .story {
    height: 84px;
    padding: 10px;
  }
  .campaigns, .methods, .presets {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
  .methods {
    grid-template-columns: 1fr 1fr 0.8fr;
  }
  .tile:not(.choice), .counter .adjust {
    box-sizing: border-box;
    min-height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 4px 2px;
    font-size: 15px;
  }
  .summary {
    margin: 10px 0;
    padding: 10px;
    font-size: 15px;
  }
  .score {
    grid-template-columns: 1fr minmax(116px, 2.3fr) 1fr 1fr;
    gap: 4px;
    margin: 6px 0;
  }
  .labels {
    margin-top: 12px;
    font-size: 14px;
  }
  .counter {
    flex-wrap: nowrap;
    gap: 0;
  }
  .counter .adjust {
    width: 44px;
    font-size: 20px;
    border-radius: 8px;
  }
  .group-head {
    min-height: 44px;
    padding: 4px 0;
    gap: 10px;
  }
  .group-head.pinned {
    position: sticky;
    top: var(--window-top, 0px);
    z-index: 3;
    background: #fffdf8;
    border-bottom: 1px solid #dcccb5;
  }
  .count {
    margin: 0;
  }
  .change, .reroll {
    display: inline-flex;
    min-height: 44px;
    align-items: center;
    padding: 0 4px;
  }
}
</style>
