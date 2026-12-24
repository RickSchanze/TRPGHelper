<script setup lang="ts">
import { computed, ref } from 'vue'
import { request } from '../api/http'
import type { CharacterDetail, CharacterSheet } from '../api/types'
import { inspectGearStat } from '../utils/numberDetails'
import { signedBonus } from '../utils/combatRoll'
import { tracks } from './multiclass'
import { rebase } from './combat'
import { attackPlan, castingAbility } from './attacks'
import {
  availableSlots,
  defense,
  equip,
  gearNames,
  loadout,
  recordGear,
  gearSlots,
  weaponFor,
  type Slot,
} from './loadout'
import AttackDialog from './AttackDialog.vue'
import RuleText from './RuleText.vue'

const props = defineProps<{ card: CharacterDetail }>()
const emit = defineEmits<{ saved: [card: CharacterDetail] }>()
const jobs = computed(() => tracks(props.card))
const source = ref('')
const busy = ref(false)
const draft = ref<CharacterSheet>()
const adding = ref(false)
const search = ref('')
const current = computed(() => draft.value || props.card.sheet)
const gear = computed(() => loadout(current.value, props.card.raceName))
const defenseNow = computed(() => defense(current.value, jobs.value, props.card.raceName, gear.value))
const speed = computed(
  () =>
    props.card.sheet.combat.speed +
    defenseNow.value.speed -
    defense(props.card.sheet, jobs.value, props.card.raceName).speed
)
const actions = computed(() =>
  [
    ...gearSlots.filter((s) => weaponFor(gear.value[s])),
    '徒手',
    ...jobs.value.filter((j) => castingAbility(props.card, j.name)).map((j) => j.name),
  ].map((key) => {
    const p = attackPlan(props.card, key)
    return {
      key,
      title: p.title,
      bonus: signedBonus(p.attackBonus),
      detail: p.spell
        ? '豁免 DC ' + p.dc
        : p.damage(false) + ' ' + p.damageType + (p.mastery ? ' · ' + p.mastery : ''),
    }
  })
)
const items = computed(() =>
  current.value.equipment.map((item) => ({
    ...item,
    slots: availableSlots(item.name, props.card.raceName),
    left: item.quantity - gearSlots.filter((slot) => gear.value[slot] === item.name).length,
  }))
)
const catalog = computed(() => gearNames.filter((name) => name.includes(search.value.trim())))
function start() {
  openedAt.value = props.card.updatedAt
  draft.value = JSON.parse(JSON.stringify(props.card.sheet))
  recordGear(draft.value!, gear.value)
}
function cancel() {
  draft.value = undefined
  adding.value = false
  search.value = ''
}
function change(slot: Slot, name = '', quantity = 1) {
  if (!draft.value || busy.value) return
  recordGear(draft.value, equip(gear.value, slot, name, quantity))
}
function add(name: string) {
  if (!draft.value || busy.value) return
  const item = draft.value.equipment.find((x) => x.name === name)
  if (item) item.quantity++
  else draft.value.equipment.push({ name, quantity: 1 })
  adding.value = false
  search.value = ''
}
function inspectStat(key: 'ac' | 'speed') {
  const card = props.card
  if (!draft.value) return inspectGearStat(card, key)
  const combat = { ...card.sheet.combat, armorClass: defenseNow.value.ac, speed: speed.value }
  inspectGearStat({ ...card, sheet: { ...draft.value, combat } }, key)
}
async function save() {
  if (!draft.value || busy.value) return
  busy.value = true
  const card = props.card
  const sheet = {
    ...draft.value,
    resourceValues: card.sheet.resourceValues,
    combat: { ...card.sheet.combat, armorClass: defenseNow.value.ac, speed: speed.value },
  }
  try {
    const updated = await request<CharacterDetail>({
      url: '/api/characters/' + card.id,
      method: 'PUT',
      data: { sheet, resourceChanges: rebase(card, { ...card, sheet }), expectedUpdatedAt: openedAt.value },
    })
    emit('saved', updated)
    cancel()
  } catch {
    uni.showToast({ title: '换装未保存，请核对卡面后重试', icon: 'none' })
  } finally {
    busy.value = false
  }
}
const openedAt = ref('')
</script>
<template>
  <view class="arsenal">
    <view class="bar">
      <view class="title">装备栏</view>
      <button v-if="!draft" @tap="start">背包与换装</button>
      <button v-else :disabled="busy" @tap="cancel">取消</button>
    </view>
    <view class="slots">
      <view v-for="slot in gearSlots" :key="slot" class="slot">
        <view class="hint">{{ slot }}</view>
        <RuleText v-if="gear[slot]" kind="装备" :text="gear[slot]" />
        <text v-else>空</text>
        <button v-if="draft && gear[slot]" :disabled="busy" @tap="change(slot)">卸下</button>
      </view>
    </view>
    <view class="bar">
      <view class="stat-link" @tap="inspectStat('ac')">护甲等级 <text class="bonus">{{ defenseNow.ac }}</text></view>
      <view class="stat-link" @tap="inspectStat('speed')">速度 <text class="bonus">{{ speed }}</text> 尺</view>
    </view>
    <view v-for="message in defenseNow.warnings" :key="message" class="warning">{{ message }}</view>
    <template v-if="draft">
      <view class="bar">
        <view class="title">背包</view>
        <button :disabled="busy" @tap="adding = !adding">{{ adding ? '收起清单' : '登记装备' }}</button>
      </view>
      <view v-if="adding" class="catalog">
        <view class="hint">登记冒险获得或已购买的装备。每次添加一件，金币由玩家结算。</view>
        <input v-model="search" placeholder="查找武器、护甲或盾牌" />
        <view class="slots">
          <view v-for="name in catalog" :key="name" class="gear-option">
            <RuleText kind="装备" :text="name" />
            <button :disabled="busy" :aria-label="'登记' + name" @tap="add(name)">＋ 登记</button>
          </view>
        </view>
        <view v-if="!catalog.length" class="hint">没有匹配的装备</view>
      </view>
      <view class="hint">换装会将原物品放回背包。双手武器占用双手，护甲穿脱时间按装备规则结算。</view>
      <view v-for="(item, i) in items" :key="i" class="line">
        <view
          ><RuleText kind="装备" :text="item.name" /> × {{ item.quantity }}
          <view v-if="item.left < item.quantity" class="hint">背包剩余 {{ item.left }}</view>
        </view>
        <view class="tools">
          <template v-for="slot in item.slots" :key="slot">
            <button v-if="gear[slot] !== item.name" :disabled="busy" @tap="change(slot, item.name, item.quantity)">
              {{ slot === '护甲' ? '穿上' : slot }}
            </button>
          </template>
        </view>
      </view>
      <button class="save" :disabled="busy" @tap="save">{{ busy ? '保存中…' : '保存装备' }}</button>
    </template>
    <template v-else>
      <view class="bar title">发起攻击</view>
      <view class="attacks">
        <button v-for="action in actions" :key="action.key" class="attack" @tap="source = action.key">
          <view class="bar"
            ><text>{{ action.title }}</text
            ><text class="bonus">{{ action.bonus }}</text></view
          >
          <view class="hint">{{ action.detail }}</view>
        </button>
      </view>
    </template>
    <AttackDialog v-if="source" :card="card" :source="source" @close="source = ''" @saved="emit('saved',$event)" />
  </view>
</template>
<style scoped lang="scss">
.stat-link { cursor: pointer; text-decoration: underline dotted; text-underline-offset: 4px; }
.arsenal {
  font-size: 27rpx;
  color: $trpg-ink;
}
.title {
  font-size: 31rpx;
  font-weight: 700;
}
.bar,
.line,
.tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}
.bar {
  margin-top: 20rpx;
}
.bar:first-child {
  margin-top: 0;
}
.tools {
  flex-shrink: 0;
}
.line {
  padding: 14rpx 0;
  border-bottom: 1px solid $trpg-line;
}
.slots,
.attacks {
  display: grid;
  gap: 12rpx;
  margin-top: 14rpx;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.attacks {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.catalog .slots {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 138px), 1fr));
}
.gear-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 6px;
  background: #f6eddf;
  border-radius: 8px;
  overflow-wrap: anywhere;
}
.gear-option button { flex-shrink: 0; padding: 6px 8px; }
.slot,
.attack {
  padding: 16rpx;
  background: #f6eddf;
  border-radius: 14rpx;
  overflow-wrap: anywhere;
}
.hint,
.warning {
  font-size: 23rpx;
  color: $trpg-muted;
  line-height: 1.55;
}
.warning {
  color: #963a1e;
}
button,
input {
  font-size: 25rpx;
  line-height: 1.5;
  padding: 14rpx 18rpx;
  margin: 0;
  border-radius: 12rpx;
  color: #763816;
  background: #fffaf2;
  border: 1px solid #dec6a8;
}
button::after {
  border: none;
}
.slot button {
  margin-top: 10rpx;
}
button.attack {
  text-align: left;
  font-weight: 600;
  font-size: 27rpx;
}
.attack .hint {
  font-weight: 400;
}
.bonus {
  font-size: 32rpx;
  font-weight: bold;
}
.catalog {
  margin: 16rpx 0;
}
.catalog input {
  margin-top: 10rpx;
}
.catalog button {
  padding: 14rpx 4rpx;
}
.save {
  color: white;
  background: $trpg-accent-deep;
  margin-top: 24rpx;
}
@media (min-width: 850px) {
  .attacks {
    grid-template-columns: repeat(auto-fit, minmax(165px, 1fr));
  }
}
</style>
