<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  ageRule,
  custom,
  credit,
  distribute,
  matches,
  validBudget,
  defaultCaps,
  fields,
  generate,
  half,
  fifth,
  jobs,
  labels,
  myth,
  setOccupation,
  sheet,
  slotOptions,
  specialtyTypes,
  traits,
  type Investigator,
  type Job,
} from './rules'
import NumberBox from './NumberBox.vue'
import RuleLink from './RuleLink.vue'

const props = defineProps<{ c: Investigator; step: number }>()
const emit = defineEmits<{ select: [index: number] }>()
const c = computed(() => props.c)
watch(() => c.value.job, job => {
  if (job !== '传教士' || c.value.choices.length !== 7) return
  c.value.choices = c.value.choices.map(n => n === '急救' ? '' : n)
  c.value.choices.splice(1, 0, '急救')
}, { immediate: true })
const s = computed(() => sheet(c.value))
const summarySkills = computed(() => s.value.skills.filter((x) => x.name !== credit && (x.work || x.h || x.p)))
const titles = ['属性与年龄', '决定职业', '分配技能', '创造背景', '资产与装备']
const prompts: Record<string, string> = {
  形象描述: '陌生人第一眼会注意到什么？',
  思想与信念: '什么原则让你在危局中坚持？',
  重要之人: '写下姓名和你们之间的牵挂。',
  意义非凡之地: '你为什么总想回到那里？',
  宝贵之物: '它从何而来，为什么不能失去？',
  特质: '在压力下，你有什么习惯？',
}
const customJob = jobs.find((job) => job.name === custom)!
const jobSearch = ref('')
const browsingJobs = ref(false)
const visibleJobs = computed(() => {
  const term = jobSearch.value.trim()
  return options.value.filter((job) =>
    !term || job.name.includes(term) || job.slots.some((slot) =>
      slot !== '自选' && slot !== '专业' && (slot.includes(term) || matches(slot, term))),
  )
})
const budgetStatus = computed(() => {
  const left = c.value.pointBudget - s.value.pts
  return left === 0 ? '已分配完' : left > 0 ? '剩余 ' + left + ' 点' : '超出 ' + -left + ' 点'
})
const selectedCount = computed(() => c.value.choices.filter(Boolean).length)
const q = ref(''),
  tab = ref('全部'),
  spec = ref('其他语言'),
  extraName = ref('')
const rolled = computed(() => !!c.value.baseScores.Luck)
const options = computed(() => jobs.filter((j) => c.value.modern || j.name !== '黑客'))
const available = computed(() => s.value.job?.slots.map((slot) => slotOptions(slot, s.value.names)) || [])
const picking = ref(-1),
  keyword = ref('')
const choices = computed(() =>
  (available.value[picking.value] || []).filter((n) => n.includes(keyword.value.trim())),
)
function openSlot(i: number) {
  keyword.value = ''
  picking.value = picking.value === i ? -1 : i
}
function filterTab(t: string) {
  tab.value = t
  q.value = ''
}
const scores = computed(() =>
  [...traits, 'Luck'].map((key) => ({
    key,
    label: labels[key],
    score: s.value.v[key],
    base: c.value.baseScores[key],
    rule:
      key === 'Luck' || c.value.method === 'roll'
        ? ['INT', 'SIZ', 'EDU'].includes(key)
          ? '(2D6+6)×5'
          : '3D6×5'
        : '购点',
  })),
)
const list = computed(() => {
  const visible = s.value.skills.filter((x) => {
    if (x.name === credit || !x.name.includes(q.value.trim())) return false
    if (tab.value === '本职') return x.work
    if (tab.value === '非本职') return !x.work
    if (tab.value === '已投入') return x.p + x.h > 0
    return true
  })
  const rank = (name: string) => {
    const i = c.value.choices.indexOf(name)
    return i < 0 ? c.value.choices.length : i
  }
  return visible.sort((a, b) => rank(a.name) - rank(b.name))
})
const extraHint = computed(() => (spec.value === '其他语言' ? '如 西班牙语' : '专攻名称'))
function message(title: string) {
  uni.showToast({ title, icon: 'none' })
}
function reroll(method: string) {
  if (rolled.value && method === 'buy' && c.value.method === 'buy') return
  if (!rolled.value) {
    generate(c.value, method)
    return
  }
  uni.showModal({
    title: '重新生成属性？',
    content: '将重置基础属性、年龄扣点、幸运和教育检定。会保留技能投入，请重新核对点数。',
    success: (r) => {
      if (r.confirm) generate(c.value, method)
    },
  })
}
function era(modern: boolean) {
  if (c.value.modern === modern) return
  const apply = () => {
    c.value.modern = modern
    setOccupation(c.value)
  }
  if (!c.value.job) {
    apply()
    return
  }
  uni.showModal({
    title: '切换年代',
    content: '将清空职业和技能点分配，保留人物资料。',
    success: (r) => {
      if (r.confirm) apply()
    },
  })
}
function choose(j: Job) {
  const apply = () => {
    if (c.value.job !== j.name) setOccupation(c.value, j)
    browsingJobs.value = false
    jobSearch.value = ''
  }
  if (c.value.job === j.name) return apply()
  if (!c.value.job || !hasPoints()) {
    apply()
    return
  }
  uni.showModal({
    title: '更换职业',
    content: '原本的本职和兴趣技能点将退回，请重新分配。',
    success: (r) => {
      if (r.confirm) apply()
    },
  })
}
function hasPoints() {
  return Object.values(c.value.interest).some(Boolean) || Object.values(c.value.profession).some(Boolean)
}
function changeSlot(i: number, next: string) {
  picking.value = -1
  const old = c.value.choices[i]
  if (old === next) return
  if (c.value.choices.includes(next)) {
    message('该技能已在本职列表中')
    return
  }
  if (old) delete c.value.profession[old]
  c.value.choices[i] = next
}
function addExtra() {
  const name = extraName.value.trim()
  if (!name || /[（）]/.test(name)) return message('请输入具体的专攻名称')
  const full = spec.value + '（' + name + '）'
  if (s.value.names.includes(full)) return message('该专攻已存在')
  c.value.extra.push(full)
  extraName.value = ''
  if (props.step === 3) {
    tab.value = '全部'
    q.value = full
  } else message('已加入可选技能')
}
function resetCaps() {
  Object.assign(c.value, defaultCaps)
}
function resetPoints() {
  uni.showModal({
    title: '重新分配',
    content: '将退回本职和兴趣点数，保留技能选择。',
    success: (r) => {
      if (r.confirm) {
        c.value.interest = {}
        c.value.profession = {}
      }
    },
  })
}
function fillLoss() {
  let left = s.value.a.cost
  const loss: Record<string, number> = {}
  for (const k of s.value.a.keys) {
    const n = Math.max(0, Math.min(left, c.value.baseScores[k] - 1))
    loss[k] = n
    left -= n
  }
  c.value.loss = loss
}
watch(
  () => {
    const age = ageRule(c.value.age)
    return age.teen ? -1 : age.tier
  },
  () => {
    c.value.loss = {}
  },
)
watch(
  () => [props.step, c.value.job],
  () => {
    picking.value = -1
    browsingJobs.value = false
    jobSearch.value = ''
    filterTab('全部')
  },
)
</script>

<template>
  <view class="coc">
    <view class="cover">
      <view class="kicker">COC 7　 /　调查员档案　 0{{ step }}</view>
      <view class="between"
        ><text class="heading">{{ titles[step - 1] }}</text
        ><text>{{ c.modern ? '现代' : '1920 年代' }}</text></view
      >
      <view class="subtitle" v-if="step > 1 && !s.errors[0]"
        >{{ c.name || '未命名' }}　·　{{ c.age }} 岁　·　{{
          c.job === custom ? c.customName : c.job || '待定职业'
        }}</view
      >
    </view>
    <template v-if="step === 1">
      <view class="paper">
        <view class="title">故事年代</view>
        <view class="row"
          ><button :class="{ chosen: !c.modern }" @tap="era(false)">1920 年代</button
          ><button :class="{ chosen: c.modern }" @tap="era(true)">现代</button></view
        >
        <view class="between occupation-link">
          <text>{{ c.job ? '职业 · ' + (c.customName && c.job === custom ? c.customName : c.job) : '职业和属性可任选一项先填' }}</text>
          <button class="mini" @tap="emit('select', 1)">{{ c.job ? '查看职业' : '先选职业' }}</button>
        </view>
        <view class="title">生成八项属性与幸运</view>
        <view class="hint">天命按属性掷骰，购点按本团约定分配。幸运单独掷骰。</view>
        <view class="row">
          <button class="roll" :class="{ chosen: rolled && c.method === 'roll' }" @tap="reroll('roll')">
            {{ rolled && c.method === 'roll' ? '天命 · 重新掷骰' : '天命' }}
          </button>
          <button :class="{ chosen: c.method === 'buy' }" @tap="reroll('buy')">购点</button>
        </view>
        <view v-if="rolled">
          <view v-if="c.method === 'buy'" class="inset budget">
            <view class="between">
              <text>本团购点总额</text>
              <view class="row"><NumberBox v-model="c.pointBudget" :digits="3" hint="总点数" /> 点</view>
            </view>
            <view class="between">
              <text>已分配 {{ s.pts }} 点</text>
              <text v-if="validBudget(c.pointBudget)" :class="{ excess: s.pts > c.pointBudget }">{{ budgetStatus }}</text>
            </view>
            <view class="hint">体型、智力 40–90，其余 15–90。总额按年龄修正前的八项属性计算。</view>
            <view v-if="s.errors[0] && !validBudget(c.pointBudget)" class="warn">{{ s.errors[0] }}</view>
            <button class="mini" :disabled="!validBudget(c.pointBudget)" @tap="distribute(c)">均分八项属性</button>
          </view>
          <view class="statline stathead"
            ><text>属性</text><text>基础</text><text>常规</text><text>困难</text><text>极难</text></view
          >
          <view class="statline" v-for="a in scores" :key="a.key">
            <view
              >{{ a.label }} <text class="dim">{{ a.key }}</text><view class="small">{{ a.rule }}</view></view
            >
            <NumberBox v-if="c.method === 'buy' && a.key !== 'Luck'" v-model="c.baseScores[a.key]" />
            <text v-else>{{ a.base }}</text><text class="total">{{ a.score }}</text
            ><text>{{ half(a.score) }}</text
            ><text>{{ fifth(a.score) }}</text>
          </view>
        </view>
      </view>
      <view class="paper" v-if="rolled">
        <view class="between"
          ><text class="title"><RuleLink name="年龄修正" /></text
          ><view class="row age"><NumberBox v-model="c.age" hint="年龄" /> 岁</view></view
        >
        <view class="hint">年龄表覆盖 15–89 岁。改年龄会沿用同一组检定骰，不会叠加修正。</view>
        <view v-if="s.a.teen">教育 −5　·　幸运取高值 {{ c.baseScores.Luck }} / {{ c.secondLuck }}</view>
        <view v-if="s.a.tier">外貌 −{{ s.a.tier * 5 }}　·　移动 −{{ s.a.tier }}</view>
        <view v-if="s.a.cost" class="inset">
          <view class="between"
            ><text>身体属性扣点 {{ s.taken }} / {{ s.a.cost }}</text
            ><button class="mini" @tap="fillLoss">按顺序分配</button></view
          >
          <view class="row"
            ><view class="flex" v-for="k in s.a.keys" :key="k"
              >{{ labels[k] }} −<NumberBox v-model="c.loss[k]" /></view
          ></view>
        </view>
        <view v-if="s.a.checks" class="inset">
          <view>教育增强 · {{ s.a.checks }} 次</view>
          <view class="hint" v-for="(line, i) in s.log" :key="i">{{ i + 1 }}. {{ line }}</view>
        </view>
      </view>
    </template>

    <template v-if="step === 2">
      <view class="paper">
        <view class="title">调查员以什么谋生？</view>
        <view v-if="s.job" class="between current-job">
          <text class="total">{{ c.job === custom ? c.customName || '自定义职业' : c.job }}</text>
          <button class="mini" @tap="browsingJobs = !browsingJobs">{{ browsingJobs ? '收起列表' : '更换职业' }}</button>
        </view>
        <view v-if="!s.job || browsingJobs" class="job-browser">
          <view class="row">
            <input class="flex" v-model="jobSearch" placeholder="搜索职业或本职技能" maxlength="32" />
            <button v-if="jobSearch" class="mini" @tap="jobSearch = ''">清空</button>
          </view>
          <view class="hint">共 {{ visibleJobs.length }} 项{{ c.modern ? '' : ' · 已隐藏现代专属职业' }}</view>
          <view class="job-grid">
            <button v-for="job in visibleJobs" :key="job.name" class="job-card"
              :class="{ chosen: c.job === job.name }" @tap="choose(job)">
              <view class="job-name">{{ job.name }}　<RuleLink :name="job.name">详情</RuleLink></view>
              <view class="job-credit">{{ job.name === custom ? '自定技能与信用范围' : '信用 ' + job.min + '–' + job.max }}</view>
            </button>
          </view>
          <view v-if="!visibleJobs.length" class="hint">没有匹配的职业，可换个关键词或直接自定义。</view>
          <button v-if="!visibleJobs.length" class="mini" @tap="choose(customJob)">自定义职业</button>
        </view>
        <template v-if="s.job">
          <template v-if="c.job === custom"
            ><input placeholder="自定义职业名称" v-model="c.customName" maxlength="40" />
            <view class="row">信用范围 <NumberBox v-model="c.low" /> 至 <NumberBox v-model="c.high" /></view>
          </template>
          <view class="title">本职技能点</view>
          <view v-if="s.job.attributes.length > 1" class="row wrap">
            <button
              v-for="k in s.job.attributes"
              :key="k"
              class="mini"
              :class="{ chosen: k === c.basis }"
              @tap="c.basis = k"
            >
              {{ labels[k] }} {{ s.errors[0] ? '' : s.v[k] }}
            </button>
          </view>
          <view class="inset">
            <view class="between"
              ><text>{{ c.basis === 'EDU' ? '教育 × 4' : '教育 × 2 + ' + labels[c.basis] + ' × 2' }}</text
              ><text v-if="!s.errors[0]" class="total">{{ s.work }} 点</text></view
            >
            <view v-if="!s.errors[0]" class="hint">兴趣技能点 {{ s.hobby }}</view>
            <view v-else class="hint">填好属性与年龄后自动计算本职和兴趣技能点。</view>
          </view>
        </template>
      </view>
    </template>
    <template v-if="step === 3">
      <view class="paper">
        <view class="between">
          <text class="title">技能上限</text>
          <button class="mini" @tap="resetCaps">恢复默认</button>
        </view>
        <view class="caps">
          <text>本职</text><NumberBox v-model="c.professionCap" /><text>%</text>
          <text>非本职</text><NumberBox v-model="c.interestCap" /><text>%</text>
        </view>
        <view class="hint">本团建卡上限，可由守秘人调整。含基础值，可填 1–99。基础值已达上限时保留原值，不能再加点。</view>
      </view>
    </template>
    <view v-if="(step === 2 || step === 3) && s.job" class="paper credit">
      <view class="between">
        <text class="title"><RuleLink name="信用评级" /></text>
        <text class="total">{{ s.cr }}% · {{ s.wealth.生活水平 }}</text>
      </view>
      <view class="hint">职业范围 {{ s.range.join('–') }} · 基础值 0，优先使用本职点。兴趣点补信用须由守秘人允许。</view>
      <button v-if="s.cr < s.range[0] && s.left >= s.range[0] - s.cr" class="mini"
        @tap="c.profession[credit] = (c.profession[credit] || 0) + s.range[0] - s.cr">用本职点补至 {{ s.range[0] }}</button>
      <view class="row">
        <view class="flex">本职点<NumberBox v-model="c.profession[credit]" /></view>
        <view class="flex">兴趣点<NumberBox v-model="c.interest[credit]" /></view>
      </view>
      <view v-if="step === 2 && s.creditError" class="hint">{{ s.creditError }}，也可在分配技能时填写。</view>
      <view v-if="step === 3 && s.creditError" class="warn">{{ s.creditError }}</view>
      <view v-if="!s.creditError" class="hint">现金 {{ s.wealth.现金 }}　其他资产 {{ s.wealth.其他资产 }}</view>
    </view>
    <template v-if="step === 2">
      <view class="paper" v-if="s.job">
        <view class="title">本职技能 {{ selectedCount }} / {{ s.job.slots.length }}</view>
        <view class="hint">选齐本职技能后，分配技能时还可以用兴趣点学习职业之外的技能。</view>
        <view v-for="(slot, i) in s.job.slots" :key="i" class="slot">
          <view class="between">
            <text class="flex">{{ i + 1 }}　{{ slot }}</text>
            <text v-if="available[i].length === 1 && c.choices[i]" class="dim">固定</text>
            <button v-else class="pick" @tap="openSlot(i)">
              {{ c.choices[i] || '请选择' }} {{ picking === i ? '▴' : '▾' }}
            </button>
          </view>
          <view v-if="picking === i" class="inset">
            <input v-if="available[i].length > 10" v-model="keyword" placeholder="搜索可选技能" />
            <scroll-view scroll-y class="options">
              <view class="row wrap">
                <button
                  v-for="n in choices"
                  :key="n"
                  class="mini"
                  :class="{ chosen: c.choices[i] === n }"
                  :disabled="c.choices[i] !== n && c.choices.includes(n)"
                  @tap="changeSlot(i, n)"
                >
                  {{ n }}
                </button>
              </view>
              <text v-if="!choices.length" class="hint">没有匹配的技能。可在下方新增专攻。</text>
            </scroll-view>
          </view>
        </view>
      </view>
    </template>
    <template v-if="step === 3">
      <view class="paper">
        <view class="between"
          ><text class="title">技能分配</text><button class="mini" @tap="resetPoints">退回点数</button></view
        >
        <view class="hint"
          >输入新增点数。本职技能可用两种点数，非本职技能只用兴趣点。信用评级按职业范围分配。</view
        >
        <view class="row skill-tabs"
          ><button
            v-for="t in ['全部', '本职', '非本职', '已投入']"
            :key="t"
            :class="{ chosen: t === tab }"
            @tap="filterTab(t)"
          >
            {{ t }}
          </button></view
        >
        <input v-model="q" placeholder="在当前列表中搜索技能" />
        <view class="balance">
          <view class="between">
            <text>本职剩余 <text class="amount">{{ s.left }}</text> / {{ s.work }}</text>
            <text>兴趣剩余 <text class="amount">{{ s.free }}</text> / {{ s.hobby }}</text>
          </view>
          <view v-if="s.errors[2]" class="warn">{{ s.errors[2] }}</view>
          <view class="skill stathead">
            <text>技能 / 基础</text><text>本职 +</text><text>兴趣 +</text><text>合计</text>
          </view>
        </view>
        <view class="skill" v-for="x in list" :key="x.name" :class="{ exceeded: x.excess > 0 }">
          <view>
            <RuleLink :name="x.name" /><text v-if="x.work" class="work-tag">本职</text>
            <view v-if="x.name === myth" class="small">建卡时不可加点</view>
            <view v-else class="small">基础 {{ x.base }} · 上限 {{ x.cap }}</view>
          </view>
          <text v-if="x.base >= x.cap && !x.excess" class="dim locked">{{ x.name === myth ? '—' : '已达上限' }}</text>
          <template v-else>
            <NumberBox v-if="x.work" v-model="c.profession[x.name]" /><text v-else class="dim">—</text>
            <NumberBox v-model="c.interest[x.name]" />
          </template>
          <view class="total"
            >{{ x.total }}<view class="small">{{ half(x.total) }} / {{ fifth(x.total) }}</view></view
          >
        </view>
        <view v-if="!list.length" class="hint">此列表没有匹配项，试试「全部」。</view>
      </view>
    </template>
    <view v-if="step === 2 || step === 3" class="paper">
      <view class="title">新增专攻</view>
      <view class="row"
        ><picker
          :range="specialtyTypes"
          :value="specialtyTypes.indexOf(spec)"
          @change="spec = specialtyTypes[Number($event.detail.value)]"
          ><view class="pick">{{ spec }} ▾</view></picker
        >
        <input class="flex" v-model="extraName" :placeholder="extraHint" maxlength="25" /><button
          class="mini"
          @tap="addExtra"
        >
          添加
        </button>
      </view>
    </view>
    <template v-if="step === 4">
      <view class="paper">
        <view class="title">调查员资料</view>
        <view class="profile"
          ><input v-model="c.name" placeholder="姓名（必填）" maxlength="32" /><input
            v-model="c.gender"
            placeholder="性别" />
          <input v-model="c.birth" placeholder="出生地" /><input
            v-model="c.home"
            placeholder="居住地" /><input v-model="c.motherTongue" placeholder="母语"
        /></view>
      </view>
      <view class="paper">
        <view class="title">关键背景连接</view>
        <view class="hint">写出至少三项，用星号标记调查员最珍视的一项。</view>
        <view v-for="k in fields" :key="k" class="story">
          <view class="between"
            ><text>{{ k }}</text
            ><button class="mini" :class="{ chosen: c.key === k }" @tap="c.key = k">
              {{ c.key === k ? '★ 关键连接' : '☆ 设为关键' }}
            </button></view
          >
          <textarea v-model="c.story[k]" :placeholder="prompts[k]" :maxlength="2000" auto-height />
        </view>
      </view>
    </template>
    <template v-if="step === 5">
      <view class="paper">
        <view class="between">
          <view class="title">调查员核对</view>
          <button class="mini" @tap="emit('select', 0)">调整属性</button>
        </view>
        <view class="stats">
          <view v-for="(label, key) in labels" :key="key">{{ label }}<view class="total">{{ s.v[key] }}</view></view>
        </view>
        <view class="between row">
          <text>本职与已投入技能</text>
          <button class="mini" @tap="emit('select', 2)">调整技能</button>
        </view>
        <view class="review-skills">
          <view v-for="x in summarySkills" :key="x.name" class="between">
            <RuleLink :name="x.name" /><text class="total">{{ x.total }}%</text>
          </view>
        </view>
        <view class="between row">
          <text>关键连接 · {{ c.key }}</text>
          <button class="mini" @tap="emit('select', 3)">修改背景</button>
        </view>
        <view class="prose">{{ c.story[c.key] }}</view>
      </view>
      <view class="paper">
        <view class="title">{{ c.name }} · {{ c.job === custom ? c.customName : c.job }}</view>
        <view>{{ c.age }} 岁　·　信用评级 {{ s.cr }}　·　{{ s.wealth.生活水平 }}</view>
        <view class="between slot" v-for="(value, key) in s.wealth" :key="key"
          ><text>{{ key }}</text
          ><text class="total">{{ value }}</text></view
        >
        <view class="hint">金额按所选年代换算。消费水平表示日常小额开支的参考额度。</view>
        <textarea
          v-model="c.assets"
          placeholder="其他资产的形式，如住所、存款、收藏"
          :maxlength="2000"
          auto-height
        />
        <view class="title">随身物品与装备</view>
        <textarea
          v-model="c.gear"
          placeholder="每行一件，记录职业用品和重要物品"
          :maxlength="4000"
          auto-height
        />
        <view class="title">调查员同伴</view>
        <textarea v-model="c.companions" placeholder="姓名、玩家和彼此的关系" :maxlength="2000" auto-height />
        <view v-if="s.free + s.left > 0" class="warn"
          >尚余本职 {{ s.left }} 点、兴趣 {{ s.free }} 点，完成后失效。</view
        >
      </view>
    </template>
    <view v-if="rolled && (step === 1 || step === 5)" class="paper">
      <view class="title">衍生数值</view>
      <view class="stats"
        ><view v-for="(n, k) in s.derived" :key="k"
          ><view class="small">{{ k }}</view
          ><text class="total">{{ n }}</text></view
        ></view
      >
    </view>
    <view v-if="step !== 3 && s.errors[step - 1]" class="warn">{{ s.errors[step - 1] }}</view>
  </view>
</template>
<style scoped lang="scss">
@use './sheet' as *;

.coc {
  .review-skills {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 205px), 1fr));
    gap: 6px 20px;
    .between { border-bottom: 1px solid #e6e2d6; padding: 5px 0; }
  }
  .occupation-link { margin-top: 16px; font-size: 13px; }
  .credit .title { margin: 0; }
  .credit .row { margin-bottom: 0; }
  .budget .row { width: 106px; margin: 0; }
  .budget .excess { color: #9b4224; font-weight: 600; }
  .budget .mini { background: #fffdf8; }
  .job-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(124px, 1fr));
    gap: 8px;
  }
  .job-card {
    text-align: left;
    min-width: 0;
    width: 100%;
    padding: 9px 12px;
  }
  .job-name { font-weight: 600; }
  .job-credit { font-size: 12px; opacity: .82; }
  .current-job { padding-bottom: 10px; border-bottom: 1px solid #ded6c6; }
}

</style>
