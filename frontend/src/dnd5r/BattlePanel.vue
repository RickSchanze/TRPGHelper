<template>
  <view class="battle">
    <view class="row">
      <text class="title">战斗资源</text>
      <text class="hint">{{ saving ? '保存中…' : status }}</text>
    </view>
    <view class="health">
      <view class="row">
        <text>生命　{{ hp.current }} / {{ hp.max }}</text>
        <text @tap="edit(temp)">临时生命　{{ temp.current }} ✎</text>
      </view>
      <view class="track"><view class="bar" :style="{ width: percent + '%' }" /></view>
      <view class="row">
        <input type="number" class="amount" maxlength="4" placeholder="数值" v-model="amount" />
        <button :disabled="saving || !valid" @tap="apply(-1)">受伤</button>
        <button :disabled="saving || !valid" @tap="apply(1)">治疗</button>
      </view>
      <view class="hint">伤害先抵扣临时生命。临时生命取较高值，不叠加。</view>
      <view v-if="alert" class="notice">{{ alert }}</view>
    </view>
    <view class="row rests">
      <button :disabled="saving" @tap="initiative">先攻</button>
      <button v-for="mode in modes" :key="mode" :disabled="saving" @tap="rest(mode)">
        {{ mode === '回合' ? '新回合' : mode }}
      </button>
    </view>
    <view class="row">
      <button
        v-for="d in dice"
        :key="d.key"
        :disabled="saving || !d.current || !hp.current || hp.current === hp.max"
        @tap="spendDie(d)"
      >
        短休用{{ d.label }} · {{ d.current }} / {{ d.max }}
      </button>
      <button :disabled="saving || !undo" @tap="revert">撤销上次</button>
    </view>
    <view class="hint"><RuleText text="短休时可逐颗掷生命骰治疗，再点短休恢复资源。" />点击中间数值可直接修改。</view>
    <view v-if="message" class="notice">{{ message }}</view>
    <EffectTracker :card="card" @saved="emit('saved',$event)" />
    <view v-for="note in triggers.notes" :key="note" class="notice"><RuleText :text="note" /></view>
    <view class="tools" v-if="triggers.actions.length">
      <button @tap="showEvents = !showEvents">
        {{ showEvents ? '收起' : '展开' }}条件触发 · {{ triggers.actions.length }}
      </button>
      <template v-if="showEvents">
        <view class="hint">请先确认触发条件。点击后会掷骰并结算所列消耗。</view>
        <view v-for="(event, i) in triggers.actions" :key="event.label">
          <view class="hint"><RuleText :text="event.hint" /></view>
          <button :disabled="saving || event.disabled" @tap="trigger(i)">{{ event.label }}</button>
        </view>
      </template>
    </view>
    <view v-if="pets.length" class="tools">
      <button @tap="showPets = !showPets">{{ showPets ? '收起' : '展开' }}伙伴与召唤 · {{ pets.length }}</button>
      <template v-if="showPets">
        <view class="hint">指挥一般消耗附赠动作。限时效果到期请结束召唤。非战斗施法需自行确认时间和材料。</view>
        <view v-for="p in pets" :key="p.name" class="health">
          <view><RuleText :text="p.name" />　{{ p.alive ? p.hp.label : '未在场' }}</view>
          <view class="hint"><RuleText :text="p.hint" /></view>
          <view v-if="p.alive">
            <view class="row"
              ><text>{{ p.temporary ? '临时生命' : '生命' }} {{ p.hp.current }} / {{ p.hp.max }}</text>
              <button :disabled="saving" @tap="edit(p.hp)">修改</button></view
            >
            <view class="row"
              ><input type="number" v-model="damage[p.name]" placeholder="数值" />
              <button :disabled="saving" @tap="petHp(p.name, -1)">扣除</button>
              <button v-if="!p.temporary" :disabled="saving" @tap="petHp(p.name, 1)">恢复</button>
            </view>
          </view>
          <view v-else-if="p.forms.length > 1" class="forms">
            <button v-for="(f, i) in p.forms" :key="f.name" @tap="forms[p.name] = i">
              {{ p.selected === i ? '✓ ' : '' }}{{ f.name }}
            </button>
          </view>
          <view class="hint" v-if="!p.alive && !p.buttons.length">当前缺少动作、召唤次数或合适的法术位。</view>
          <button
            v-if="p.alive && p.name === '钢铁守卫'"
            :disabled="saving || !repairLeft || p.hp.current === p.hp.max"
            @tap="repair"
          >
            守卫自修 · 2d8 + 智力调整值
          </button>
          <button
            v-for="b in p.buttons"
            :key="b.label"
            :disabled="saving"
            @tap="save(b.changes, p.name + ' · ' + b.label)"
          >
            {{ b.label }}
          </button>
        </view>
      </template>
    </view>
    <view v-if="trades.length || slotSource" class="tools">
      <view class="tab" @tap="expanded = !expanded">职业恢复与资源转换　{{ expanded ? '收起' : '展开' }}</view>
      <template v-if="expanded">
        <view class="hint">仅在满足特性条件时使用。下列操作会同时扣除所需资源。</view>
        <button
          v-for="action in trades"
          :key="action.label"
          :disabled="saving"
          @tap="save(action.changes, action.label)"
        >
          {{ action.label }}
        </button>
        <view v-if="slotSource">
          <view>{{ slotSource.label }} · 短休时可恢复合计 {{ budget }} 环</view>
          <view v-for="slot in spentSlots" :key="slot.key" class="row">
            <text>{{ slot.label }}</text>
            <button :disabled="!restore[slot.key]" @tap="restore[slot.key]--">−</button>
            <text>{{ restore[slot.key] || 0 }}</text>
            <button
              :disabled="(restore[slot.key] || 0) >= slot.max - slot.current"
              @tap="restore[slot.key] = (restore[slot.key] || 0) + 1"
            >
              ＋
            </button>
          </view>
          <button :disabled="saving || !plan" @tap="applyPlan">确认恢复法术位（{{ total }} / {{ budget }} 环）</button>
        </view>
      </template>
    </view>
    <view class="tabs">
      <view v-for="name in tabs" :key="name" class="tab" :class="{ active: active === name }" @tap="active = name">{{
        name
      }}</view>
    </view>
    <view v-for="r in visible" :key="r.key" class="row resource">
      <view class="label">
        <view>{{ r.label }}</view>
        <view class="hint">{{ r.recovery }}</view>
      </view>
      <button :disabled="saving || !r.current" @tap="adjust(r, -1)">−</button>
      <view class="value" @tap="edit(r)">{{ r.current }}{{ r.max === 9999 ? '' : ' / ' + r.max }}</view>
      <button :disabled="saving || r.current === r.max" @tap="adjust(r, 1)">＋</button>
    </view>
    <view v-if="active === '自定义'" class="tools">
      <view class="hint">记录魔法物品充能、团内特性或其他消耗。新增后按上限填满。</view>
      <input v-model="customName" class="amount" placeholder="资源名称" maxlength="24" />
      <view class="row">
        <input v-model="customMax" class="amount" type="number" placeholder="上限" maxlength="4" />
        <picker :range="resets" @change="customMode = resets[Number($event.detail.value)]">
          <view class="tab">{{ customMode }} ▾</view>
        </picker>
        <button :disabled="saving || !allowAdd" @tap="addCustom">添加</button>
      </view>
    </view>
    <view v-if="editing" class="shade" @tap.self="editing = null">
      <view class="editor">
        <view class="title">{{ editing.label }}</view>
        <view class="hint">{{ editing.key === 'temp' ? '填写新的临时生命值' : '剩余数量，最多 ' + editing.max }}</view>
        <input class="amount" type="number" v-model="draft" maxlength="4" />
        <button v-if="editing.group === '自定义'" :disabled="saving" @tap="removeCustom">删除此资源</button>
        <view class="row">
          <button @tap="editing = null">取消</button>
          <button :disabled="saving || !validEdit" @tap="commit">保存</button>
        </view>
      </view>
    </view>
  </view>
</template>
<script setup lang="ts">
import { orderSpellEntries } from '../utils/spellOrder'
import RuleText from './RuleText.vue'
import { computed, ref, watch } from 'vue'
import EffectTracker from '../components/EffectTracker.vue'
import { activeEffects, advanceTime, breakFocus, clearTurnFlags, concentrationDC, durationRounds } from '../utils/spellLedger'
import guideData from './guideData.json'
import type { CharacterDetail } from '../api/types'
import { request } from '../api/http'
import { companions, companionActions, companionPools } from './companions'
import { events } from './triggers'
import { featNames } from './featRules'
import { classLevel, hasPath } from './multiclass'
import { pools, recover, changeHp, modifier, type Pool, type State } from './combat'
import { recoveryActions, recoverSlots, startCombat } from './recovery'
const props = defineProps<{ card: CharacterDetail }>()
const emit = defineEmits<{ (e: 'saved', card: CharacterDetail): void }>()
const rows = computed(() => orderSpellEntries(pools(props.card), row => row.spell))
const find = (key: string) => rows.value.find((x) => x.key === key)!
const hp = computed(() => find('hp'))
const temp = computed(() => find('temp'))
const dice = computed(() => rows.value.filter((x) => x.key === 'dice' || x.key.startsWith('dice:')))

const percent = computed(() => (100 * hp.value.current) / hp.value.max)
const active = ref('战斗')
const tabs = computed(() => [
  ...new Set([...rows.value.filter((r) => r.group !== '伙伴状态').map((x) => x.group), '自定义']),
])
const visible = computed(() =>
  rows.value.filter(
    (x) =>
      x.group === active.value &&
      !x.key.startsWith('dice:') &&
      !['hp', 'temp', 'dice'].includes(x.key) &&
      (!x.key.startsWith('extra') || x.current > 0)
  )
)
const expanded = ref(false)
const trades = computed(() => recoveryActions(props.card, rows.value))
const restore = ref<State>({})
const spentSlots = computed(() => rows.value.filter((r) => /^slot[1-5]$/.test(r.key) && r.current < r.max))
const slotSource = computed(() =>
  spentSlots.value.length ? rows.value.find((r) => ['arcane', 'sub-自然恢复'].includes(r.key) && r.current) : undefined
)
const budget = computed(() =>
  Math.ceil(classLevel(props.card, slotSource.value?.key === 'arcane' ? '法师' : '德鲁伊') / 2)
)
const total = computed(() => Object.entries(restore.value).reduce((sum, [key, n]) => sum + n * Number(key.slice(4)), 0))
const plan = computed(() => recoverSlots(rows.value, slotSource.value?.key || '', restore.value, budget.value))
function applyPlan() {
  if (plan.value) void save(plan.value, '已恢复法术位')
}
function initiative() {
  const d20 = () => 1 + Math.floor(Math.random() * 20)
  const first = d20()
  const advantage = classLevel(props.card, '野蛮人') >= 7 || hasPath(props.card, '勇士')
  const roll = advantage ? Math.max(first, d20()) : first
  const feats = featNames(props.card.sheet)
  function resolve(value: number, rerolled = false) {
    const score = value + props.card.sheet.combat.initiative - 2 * find('exhaustion').current
    const text =
      '先攻 ' +
      score +
      '（' +
      (rerolled ? '重掷 ' : advantage ? '优势取高 ' : '掷出 ') +
      value +
      '）' +
      (find('trigger:重整姿态')?.current ? ' · 可在条件触发中使用重整姿态' : '')
    void save({ ...clearTurnFlags(props.card), ...startCombat(props.card, rows.value) }, text)
  }
  if (roll <= 9 && feats.includes('生还者')) {
    uni.showModal({
      title: '杯弓蛇影',
      content: '先攻骰为 ' + roll + '。是否重掷并采用新结果？',
      success: (r) => (r.confirm ? resolve(d20(), true) : resolve(roll)),
    })
  } else resolve(roll)
}
const saving = ref(false)
const amount = ref('')
const valid = computed(() => /^\d+$/.test(amount.value) && Number(amount.value) > 0)
const showEvents = ref(false),
  showPets = ref(false)
const forms = ref<Record<string, number>>({}),
  damage = ref<Record<string, string>>({})
const triggers = computed(() => events(props.card, rows.value, valid.value ? Number(amount.value) : 0))
async function trigger(i: number) {
  const event = triggers.value.actions[i]
  if (!event || event.disabled || saving.value) return
  const { changes, text } = event.run()
  if ((await save(changes, text)) && ['魔法吸收', '活力守御'].includes(event.label)) amount.value = ''
}
const pets = computed(() =>
  companions(props.card)
    .filter((p) => p.name !== '魔宠' || !find('pet:战斗魔宠:hp')?.current)
    .map((p) => {
      const hp = find('pet:' + p.name + ':hp')
      const selected = forms.value[p.name] || 0
      return {
        ...p,
        selected,
        temporary: p.name === '战斗魔宠' && !!find('pet:魔宠:hp')?.current,
        hp,
        alive: !!hp.current,
        buttons: companionActions(props.card, rows.value, p, selected),
      }
    })
)
async function petHp(name: string, sign: number) {
  const p = pets.value.find((x) => x.name === name),
    n = Number(damage.value[name])
  if (!p || !Number.isInteger(n) || n < 1) return
  if (await save({ [p.hp.key]: Math.min(p.hp.max, Math.max(0, p.hp.current + n * sign)) }, name + ' · 生命已更新'))
    damage.value[name] = ''
}
const repairLeft = computed(() => find('repair')?.current || 0)
function repair() {
  const target = find('pet:钢铁守卫:hp')
  if (!target.current || !repairLeft.value || saving.value) return
  const amount = Math.max(
    0,
    2 + Math.floor(Math.random() * 8) + Math.floor(Math.random() * 8) + modifier(props.card, 'INT')
  )
  void save(
    { repair: repairLeft.value - 1, [target.key]: Math.min(target.max, target.current + amount) },
    '钢铁守卫自修 · 恢复 ' + Math.min(amount, target.max - target.current) + ' 点生命'
  )
}
const message = ref('')
const status = ref('')
const undo = ref<State | null>(null)
let savedVersion = ''
watch(() => props.card.updatedAt, stamp => { if (stamp !== savedVersion) undo.value = null })
const editing = ref<Pool | null>(null)
const draft = ref('')
const validEdit = computed(() => editing.value && /^\d+$/.test(draft.value) && Number(draft.value) <= editing.value.max)
const alert = computed(() =>
  hp.value.current
    ? ''
    : find('death-fail').current === 3
      ? '死亡豁免失败三次'
      : find('death-ok').current === 3
        ? '伤势稳定'
        : '生命为零，请记录死亡豁免。'
)
const modes = ['回合', '短休', '长休'] as const
const resets = ['长休', '短休', '短休 +1', '回合', '手动']
const customName = ref('')
const customMax = ref('')
const customMode = ref('长休')
const allowAdd = computed(
  () =>
    customName.value.trim().length > 0 &&
    /^\d{1,4}$/.test(customMax.value) &&
    Number(customMax.value) > 0 &&
    !find('pool:' + customName.value.trim()) &&
    rows.value.filter((x) => x.group === '自定义').length < 32
)
async function custom(key: string, definition?: string) {
  if (saving.value) return
  const featureChoices = { ...props.card.sheet.featureChoices }
  if (definition) featureChoices[key] = definition
  else delete featureChoices[key]
  saving.value = true
  try {
    const saved = await request<CharacterDetail>({
      url: '/api/characters/' + props.card.id,
      method: 'PUT',
      data: {
        expectedUpdatedAt: props.card.updatedAt,
        sheet: { ...props.card.sheet, featureChoices },
        resourceChanges: { [key]: definition ? Number(customMax.value) : 0 },
      },
    })
    emit('saved', saved)
    undo.value = null
    editing.value = null
    message.value = definition ? '资源已添加' : '资源已删除'
    customName.value = ''
    customMax.value = ''
  } catch {
    status.value = '未保存'
  } finally {
    saving.value = false
  }
}
function addCustom() {
  if (allowAdd.value) void custom('pool:' + customName.value.trim(), customMax.value + '|' + customMode.value)
}
function removeCustom() {
  const item = editing.value
  if (!item || item.group !== '自定义') return
  uni.showModal({
    title: '删除「' + item.label + '」？',
    success: (r) => {
      if (r.confirm) void custom(item.key)
    },
  })
}
async function save(changes: State, text = '', reverting = false) {
  if (saving.value) return false
  changes = { ...changes }
  const planned = companions(props.card)
  if (!reverting)
    for (const p of planned) {
      const key = 'pet:' + p.name
      if (changes[key + ':hp'] === 0) {
        changes[key] = 0
        if (p.focus && changes.focus !== 1) changes.focus = 0
      }
      if (p.timed && p.step && changes[key] != null) {
        for (const e of activeEffects(props.card)) if (e.name === p.name) changes[e.key] = 0
        const rank = Math.floor(changes[key] / 10)
        const time = guideData.details[p.name as keyof typeof guideData.details]?.[2]
        if (rank && time) {
          const turns = durationRounds(p.name, String(time), rank, true)
          if (turns) changes['fx:' + (p.focus ? 'c' : 't') + ':' + rank + ':' + p.name] = turns
        }
      }
      if (p.focus && changes.focus === 0 && find(key).current) {
        changes[key] = 0
        changes[key + ':hp'] = 0
      }
    }
  if (!reverting && (changes.focus === 0 || changes.hp === 0 || changes.focus === 1 && Object.keys(changes).some(k=>k.startsWith('pet:')&&changes[k]))) {
    changes = { ...breakFocus(props.card), ...changes }
    if(changes.hp===0)changes.focus=0
  }
  const caps = companionPools({
    ...props.card,
    sheet: { ...props.card.sheet, resourceValues: { ...props.card.sheet.resourceValues, ...changes } },
  })
  const previous: State = {}
  for (const [key, value] of Object.entries(changes)) {
    if (key.startsWith('fx:') || key.startsWith('cast:')) {
      const current = props.card.sheet.resourceValues?.[key] ?? 0
      if (value !== current) previous[key] = current
      continue
    }
    const r = find(key)
    const limit = key === 'speed' ? props.card.sheet.combat.speed : (caps.find((x) => x.key === key)?.max ?? r?.max)
    if (!r || limit === undefined || !Number.isInteger(value) || value < 0 || value > limit) return false
    if (r.current !== value) previous[key] = r.current
  }
  if (!Object.keys(previous).length) {
    message.value = text || '当前数值无需调整'
    return true
  }
  saving.value = true
  try {
    const saved = await request<CharacterDetail>({
      url: '/api/characters/' + props.card.id,
      method: 'PUT',
      data: { expectedUpdatedAt: props.card.updatedAt, resourceChanges: changes },
    })
    emit('saved', saved)
    restore.value = {}
    savedVersion = saved.updatedAt
    undo.value = reverting ? null : previous
    message.value = text
    status.value = '已保存'
    return true
  } catch {
    status.value = '未保存'
    return false
  } finally {
    saving.value = false
  }
}
async function apply(sign: number) {
  if (!valid.value) return
  if (sign < 0 && props.card.sheet.resourceValues?.['cast:dc']) {
    message.value = '请先结算上一次伤害的专注豁免。'
    return
  }
  const n = Number(amount.value)
  const changes = changeHp(rows.value, n * sign)
  let text =
    sign > 0
      ? '恢复 ' + (changes.hp - hp.value.current) + ' 点生命'
      : '失去 ' + (hp.value.current - changes.hp) + ' 点生命'
  if (sign < 0 && find('focus').current) {
    text += changes.hp ? '，请做 DC ' + Math.min(30, Math.max(10, Math.floor(n / 2))) + ' 的专注豁免' : '，专注结束'
    if (!changes.hp) changes.focus = 0
    else changes['cast:dc'] = concentrationDC(props.card,n)
  }
  if (sign < 0 && !hp.value.current) text += '。请按伤害来源记录死亡豁免失败。'
  if (await save(changes, text)) amount.value = ''
}
function spendDie(d: Pool) {
  const sides = Number(d.label.split('d').pop())
  const roll = featNames(props.card.sheet).includes('生机勃发之恩惠') ? sides : 1 + Math.floor(Math.random() * sides)
  const heal = Math.max(
    0,
    (featNames(props.card.sheet).includes('嗜血') ? Math.max(3, roll) : roll) + modifier(props.card, 'CON')
  )
  const changes = changeHp(rows.value, heal)
  void save(
    { ...changes, [d.key]: d.current - 1 },
    '生命骰掷出 ' + roll + '，恢复 ' + (changes.hp - hp.value.current) + ' 点生命'
  )
}
function adjust(r: Pool, n: number) {
  void save({ [r.key]: r.current + n })
}
function edit(r: Pool) {
  if (saving.value) return
  draft.value = String(r.current)
  editing.value = r
}
async function commit() {
  if (!editing.value || !validEdit.value) return
  if (await save({ [editing.value.key]: Number(draft.value) })) editing.value = null
}
function revert() {
  if (undo.value) void save(undo.value, '已撤销上次调整', true)
}
function rest(mode: (typeof modes)[number]) {
  if (saving.value) return
  if (mode === '回合') {
    const changes = { ...recover(rows.value, mode), ...advanceTime(props.card, mode) }
    if (hasPath(props.card, '勇士') && classLevel(props.card, '战士') >= 10) changes.inspiration = 1
    void save(changes, '已重置本回合的动作与移动')
    return
  }
  if (!hp.value.current) {
    message.value = '开始休息至少需要 1 点生命。'
    return
  }
  uni.showModal({
    title: '完成' + mode + '？',
    content:
      mode === '短休'
        ? '恢复短休资源并重置回合。生命骰治疗需单独操作。'
        : '恢复生命、生命骰、法术位及休息资源，清除临时生命、死亡豁免和专注，力竭降低一级。',
    success: (res) => {
      if (!res.confirm) return
      const changes = { ...recover(rows.value, mode), ...advanceTime(props.card, mode) }
      for (const p of companions(props.card)) {
        const key = 'pet:' + p.name
        if ((p.timed && find(key).current) || (mode === '长休' && p.name === '苏生伴兵')) {
          changes[key] = 0
          changes[key + ':hp'] = 0
        }
        if (mode === '长休' && p.permanent && p.name !== '魔宠') {
          changes[key] = 1
          changes[key + ':hp'] = p.forms[0].hp
        }
      }
      if (mode === '长休') changes.speed = Math.max(0, props.card.sheet.combat.speed - 5 * changes.exhaustion)
      void save(changes, '已完成' + mode)
    },
  })
}
</script>
<style scoped>
.forms {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}
.forms button {
  margin: 0;
}
.health input {
  min-width: 0;
  flex: 1;
  background: white;
  border-radius: 10rpx;
  padding: 10rpx;
}

.battle {
  padding: 26rpx;
  border-radius: 22rpx;
  background: #fffaf2;
  color: #35241b;
  margin: 22rpx 0;
  font-size: 27rpx;
  line-height: 1.5;
}
.row,
.tabs {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.title {
  font-size: 33rpx;
  font-weight: 700;
}
.hint {
  color: #735d4c;
  font-size: 23rpx;
  margin: 8rpx 0;
}
.notice {
  margin: 14rpx 0;
  color: #913715;
  font-weight: 600;
}
.health {
  margin: 20rpx 0;
  background: #f4eadb;
  padding: 20rpx;
  border-radius: 16rpx;
}
.track,
.bar {
  height: 12rpx;
  border-radius: 10rpx;
  background: #d7c4ad;
  margin: 16rpx 0;
}
.bar {
  background: #35694b;
}
.amount {
  flex: 1;
  min-width: 80rpx;
  padding: 16rpx;
  background: white;
  border: 2rpx solid #dcccb5;
  border-radius: 12rpx;
}
button {
  margin: 0;
  padding: 14rpx 20rpx;
  line-height: 1.5;
  font-size: 26rpx;
  background: #fff;
  color: #66341b;
}
button[disabled] {
  color: #aa9987;
}
.tools {
  margin-top: 18rpx;
  background: #f4eadb;
  border-radius: 14rpx;
  padding: 10rpx;
}
.tools button {
  margin: 10rpx 0;
}
.rests {
  margin-bottom: 12rpx;
}
.rests button {
  padding: 14rpx 4rpx;
  flex: 1;
  background: #773519;
  color: white;
}
.tabs {
  flex-wrap: wrap;
  justify-content: flex-start;
  margin: 20rpx 0 8rpx;
}
.tab {
  padding: 12rpx;
  border-radius: 12rpx;
}
.active {
  background: #f1e0cd;
  font-weight: 700;
}
.resource {
  border-top: 1px solid #e7d8c4;
  padding: 12rpx 0;
}
.label {
  flex: 1;
}
.value {
  min-width: 106rpx;
  text-align: center;
  font-weight: bold;
  padding: 12rpx 0;
}
.shade {
  position: fixed;
  inset: 0;
  z-index: 300;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
}
.editor {
  padding: 32rpx;
  width: 72%;
  max-width: 420px;
  background: #fffaf2;
  border-radius: 22rpx;
}
.editor .amount {
  margin: 20rpx 0;
}
</style>
