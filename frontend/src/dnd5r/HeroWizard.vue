<template>
  <view class="panel revised">
    <view class="edition">DND 5R　/　2024　·　一级角色</view>
    <template v-if="step === 1">
      <view class="heading">选择职业</view>
      <view class="small"
        >先选初始职业。升级时可兼职，新旧职业的主要属性都要达到 13，战士的力量或敏捷满足一项即可。</view
      >
      <view class="grid">
        <view
          v-for="job in coreJobs"
          :key="job.name"
          class="tile"
          :class="{ active: h.job === job.name }"
          @tap="setJob(job.name)"
        >
          <view>{{ job.name }}　d{{ job.hd }}</view>
          <view class="small">{{ job.primaryText }}</view>
        </view>
      </view>
      <BookOptions kind="职业" :options="jobOptions" :selected="[h.job]" @pick="setJob" />
      <view v-if="model.job" class="summary"
        >{{ h.job }} · {{ model.job.features.join('、') }}<view>豁免熟练　{{ saves }}</view></view
      >
    </template>
    <template v-if="step === 2">
      <view class="heading">背景</view>
      <view class="wrap">
        <view
          v-for="b in coreBackgrounds"
          :key="b.name"
          class="tile"
          :class="{ active: h.origin === b.name }"
          @tap="setOrigin(b.name)"
          >{{ b.name }}</view
        >
      </view>
      <BookOptions kind="背景" :options="books.backgrounds" :selected="[h.origin]" @pick="setOrigin" />
      <view v-if="model.bg" class="summary">
        <view>{{ h.origin }} · 起源专长　{{ model.bg.feat }}</view>
        <view class="small">{{
          originHint[model.bg.feat] ||
          (model.bg.feat.startsWith('魔法学徒')
            ? '在完善细节时选择施法属性、两道戏法和一道一环法术。'
            : '扩展背景会记录此专长，请与主持人确认适用的设定与效果。')
        }}</view>
        <view>可加属性　{{ abilities }}</view>
        <view>熟练　{{ model.bg.skills.join('、') }}、{{ model.bg.tool }}</view>
      </view>
      <view class="heading">物种</view>
      <view class="wrap">
        <view
          v-for="r in coreRaces"
          :key="r.name"
          class="tile"
          :class="{ active: h.species === r.name }"
          @tap="h.species = r.name"
          >{{ r.name }}</view
        >
      </view>
      <BookOptions kind="物种" :options="books.races" :selected="[h.species]" @pick="h.species = $event" />
      <view v-if="model.race" class="summary"
        >{{ h.species }} · {{ model.race.sizes.join('或') }}　{{ model.race.speed }} 尺<view>{{
          model.race.traits.join('、')
        }}</view></view
      >
      <view class="small">已掌握通用语，再选两门标准语言。</view>
    </template>
    <template v-if="step === 3">
      <view class="heading">基础属性</view>
      <view class="small">{{ h.job }}建议优先提升{{ primary }}。</view>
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
      <view class="small">{{ h.origin }}可加{{ abilities }}。点击加值切换 0、1、2。</view>
      <view class="wrap">
        <view v-if="h.method === methods[0]" class="tile" @tap="recommend">按职业分配</view>
        <view class="tile" @tap="evenBonus">三项各 +1</view>
        <view class="tile" @tap="h.bonuses.fill(0)">清空加值</view>
      </view>
      <view class="score"><text>属性</text><text>基础值</text><text>背景</text><text>总值</text></view>
      <view v-for="(a, i) in model.sheet.attributes" :key="a.key" class="score">
        <text>{{ a.label }}</text>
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
    <template v-if="step === 4">
      <view class="heading">角色姓名</view>
      <input v-model="h.name" maxlength="40" placeholder="为冒险者起个名字" class="field" />
      <view class="heading">性格与经历</view>
      <textarea v-model="h.story" maxlength="500" placeholder="选填，描述你的冒险者" class="field story" />
    </template>
    <view v-if="step === 5" class="summary">
      <view>{{ h.job }}　{{ model.job?.features.join('、') }}</view>
      <view>背景技能　{{ model.bg?.skills.join('、') }}</view>
      <view>起源专长　{{ model.bg?.feat }}</view>
      <view class="small">已计入背景技能。多选满后，再点一次可取消。</view>
      <view v-if="pending" class="hint">待选　{{ pending }}</view>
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
        <view
          v-for="option in group.core"
          :key="option"
          class="tile"
          :class="{ active: group.selected.includes(option) }"
          @tap="pick(group, option)"
          >{{ option }}</view
        >
      </view>
      <BookOptions :kind="group.title" :options="group.extra" :selected="group.selected" @pick="pick(group, $event)" />
    </view>
    <view v-if="step === 5" class="summary">
      <view>{{ h.name }}　{{ h.species }} · {{ h.job }} · {{ h.origin }}</view>
      <view>生命 {{ combat.hitPoints }}　护甲等级 {{ combat.armorClass }}　速度 {{ combat.speed }} 尺</view>
      <view>先攻 {{ combat.initiative }}　被动察觉 {{ combat.passivePerception }}</view>
      <view>{{ model.sheet.featureChoices.职业施法 }}</view>
    </view>
    <view v-if="model.errors[step - 1]" class="hint">{{ model.errors[step - 1] }}</view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { classes, backgrounds, races, labels, methods, costs, resetScores, type Hero, type build } from './rules'
import BookOptions from './BookOptions.vue'
import { bookOf, books } from './books'
import { suggested, originHint } from './guidance'
const props = defineProps<{ h: Hero; step: number; model: ReturnType<typeof build> }>()
const jobOptions = classes.map((job) => ({
  ...job,
  hint: '生命骰 d' + job.hd + ' · ' + job.primary.map((k) => labels[k]).join(' / '),
  primaryText: job.primary.map((key) => labels[key]).join(' / '),
}))
const coreJobs = jobOptions.filter((x) => !bookOf('职业', x.name))
const coreBackgrounds = backgrounds.filter((x) => !bookOf('背景', x.name))
const coreRaces = races.filter((x) => !bookOf('物种', x.name))
const search = ref<Record<string, string>>({})
const groups = computed(() =>
  props.model.groups
    .filter((g) => g.step === props.step)
    .map((g) => {
      const shown =
        g.options.length <= 12 ? g.options : g.options.filter((x) => x.includes((search.value[g.title] || '').trim()))
      return {
        ...g,
        shown,
        core: shown.filter((x) => !bookOf(g.title, x)),
        extra: shown.filter((x) => bookOf(g.title, x)).map((name) => ({ name })),
      }
    })
)
const primary = computed(() => jobOptions.find((j) => j.name === props.h.job)?.primaryText)
const pending = computed(() =>
  groups.value
    .filter((g) => g.count !== g.selected.length)
    .map((g) => g.title)
    .join('、')
)
function recommend() {
  swap.value = -1
  props.h.scores = [...suggested[props.h.job]]
}
function evenBonus() {
  props.h.bonuses = props.model.sheet.attributes.map((a) => Number(props.model.bg?.abilities.includes(a.key)))
}
const combat = computed(() => props.model.sheet.combat)
const saves = computed(() => props.model.job?.saves.map((k) => labels[k]).join('、'))
const abilities = computed(() => props.model.bg?.abilities.map((k) => labels[k]).join('、'))
const buy = computed(() => props.h.method === methods[1])
const swap = ref(-1)
function setJob(name: string) {
  if (props.h.job === name) return
  search.value = {}
  props.h.job = name
  for (const g of props.model.groups) if (g.step === 5) delete props.h.picks[g.title]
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
.grid,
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
.tile,
.field {
  background: #fffaf1;
  border: 2rpx solid #dcccb5;
  padding: 16rpx 21rpx;
  border-radius: 14rpx;
}
.active {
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
