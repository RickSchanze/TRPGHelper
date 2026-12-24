<template>
  <view class="equipment-panel">
    <view v-if="card" class="toolbar">
      <template v-if="!draft">
        <view class="equipment-title">装备栏</view>
        <button class="control" @tap="edit">调整装备</button>
      </template>
      <template v-else>
        <view>
          <text class="equipment-link" @tap="inspectStat('ac')">AC {{ preview.armorClass }}</text> ·
          <text class="equipment-link" @tap="inspectStat('speed')">速度 {{ preview.speed }} 尺</text>
        </view>
        <button class="control" :disabled="busy" @tap="draft = undefined">取消</button>
        <button class="control save" :disabled="busy" @tap="save">保存装备</button>
      </template>
    </view>
    <view v-if="previewDefense.untrained" class="help">未熟练的护甲或盾牌使涉及力量或敏捷的检定、豁免和攻击具有劣势，且不能施法。</view>
    <view v-if="previewDefense.stealth" class="help">敏捷（隐匿）检定具有劣势。</view>
    <view v-if="!draft" class="help">点武器发起攻击，点护甲查看穿戴规则。</view>
    <view v-for="group in groups" :key="group.label" class="equipment-group">
      <view class="equipment-group-label">{{ group.label }}</view>
      <view class="equipment-list">
        <view v-for="tile in group.tiles" :key="tile.key" class="equipment-card"
          :class="{ 'equipment-card-clickable': tile.entry?.clickable, 'equipment-card-empty': !tile.entry }"
          @tap="inspect(tile.entry)">
          <text v-if="tile.slot" class="equipment-slot">{{ tile.slot }}</text>
          <button v-if="tile.entry?.clickable" class="equipment-name equipment-link" @tap.stop="inspect(tile.entry)">
            <QuantityLabel :label="tile.entry.item.name" :quantity="tile.entry.count" />
          </button>
          <QuantityLabel v-else class="equipment-name" :label="tile.entry?.item.name || '空'" :quantity="tile.entry?.count" />
          <button v-if="tile.entry?.weapon" class="control" @tap.stop="weaponInfo(tile.entry)">详情 ›</button>
          <view v-if="tile.entry?.summary && !draft" class="help">{{ tile.entry.summary }}</view>
          <view v-if="draft && tile.entry && (tile.entry.weapon || tile.entry.armor)" class="tools">
            <button v-if="tile.slot" class="control" :disabled="busy" @tap.stop="move(tile.entry.index, '')">卸下</button>
            <template v-else>
              <button v-for="slot in destinations(tile.entry)" :key="slot" class="control" :disabled="busy"
                @tap.stop="move(tile.entry.index, slot)">{{ slot === '护甲' ? '穿上' : slot }}</button>
            </template>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CharacterDetail, EquipmentResponse, SheetEquipmentItem } from '../../api/types'
import { request } from '../../api/http'
import { inspectGearStat } from '../../utils/numberDetails'
import { classicDefense, changeSlot } from '../../utils/classicLoadout'
import { preferredWeaponAbility, weaponAbilityModifier, weaponAttack, weaponUses } from '../../utils/weaponAttack'
import { signedBonus } from '../../utils/combatRoll'
import { findKeyword, openKeyword } from '../../stores/keywords'
import { armorDetails, equipmentArmor, equipmentSlot, equipmentSlots, equipmentWeapon, weaponKeyword, type Weapon } from '../../utils/dndEquipment'
import QuantityLabel from '../QuantityLabel/QuantityLabel.vue'

const props = defineProps<{ items: SheetEquipmentItem[]; card?: CharacterDetail; catalog?: EquipmentResponse }>()
const emit = defineEmits<{ attack: [item: SheetEquipmentItem, weapon: Weapon]; saved: [card: CharacterDetail] }>()
const draft = ref<SheetEquipmentItem[]>()
const busy = ref(false)
const version = ref('')
function edit() {
  version.value = props.card!.updatedAt
  draft.value = [...props.items]
}
function destinations(entry: EquipmentEntry) {
  if (entry.armor) return [entry.armor.type === '盾牌' ? '副手' : '护甲']
  return entry.weapon?.properties?.includes('双手') ? ['主手'] : ['主手', '副手']
}
function move(index: number, slot: string) {
  if (draft.value && !busy.value) draft.value = changeSlot(draft.value, index, slot, props.catalog)
}
const previewDefense = computed(() => props.card
  ? classicDefense(props.card, draft.value || props.items, props.catalog)
  : { untrained: false, stealth: false, ac: 0, speed: 0 })
const preview = computed(() => {
  const card = props.card!
  const before = classicDefense(card, props.items, props.catalog)
  const after = previewDefense.value
  const combat = card.sheet.combat
  return { ...combat, armorClass: combat.armorClass + after.ac - before.ac, speed: combat.speed + after.speed - before.speed }
})
function inspectStat(key: 'ac' | 'speed') {
  if (!props.card || !draft.value) return
  const sheet = { ...props.card.sheet, equipment: draft.value, combat: preview.value }
  inspectGearStat({ ...props.card, sheet }, key, props.catalog)
}
async function save() {
  if (!props.card || !draft.value || busy.value) return
  busy.value = true
  try {
    const sheet = { ...props.card.sheet, equipment: draft.value, combat: preview.value }
    const saved = await request<CharacterDetail>({
      url: '/api/characters/' + props.card.id, method: 'PUT', data: { sheet, expectedUpdatedAt: version.value },
    })
    draft.value = undefined
    emit('saved', saved)
  } catch {
    uni.showToast({ title: '装备未保存，请刷新核对', icon: 'none' })
  } finally { busy.value = false }
}

const entries = computed(() => (draft.value || props.items).map((item, index) => {
  const name = item.name.trim()
  const weapon = equipmentWeapon(item, props.catalog?.weapons)
  const armor = equipmentArmor(name, props.catalog?.armor)
  const slot = equipmentSlot(item, armor)
  const clickable = Boolean(weapon || armor || item.note || findKeyword(name))
  let summary = ''
  if (weapon && props.card) {
    const ability = preferredWeaponAbility(weapon, weaponAbilityModifier(props.card, 'STR'), weaponAbilityModifier(props.card, 'DEX'))
    const attack = weaponAttack(props.card, item, weapon, weaponUses(weapon)[0], ability)
    if (attack.attackBonus != null) summary = '命中 ' + signedBonus(attack.attackBonus) + ' · ' + attack.ability
  } else if (armor) summary = armorDetails(armor)[0]
  return { item, index, weapon, armor, slot, clickable, summary, count: item.quantity > 1 ? item.quantity : undefined }
}))

type EquipmentEntry = typeof entries.value[number]
interface EquipmentTile {
  key: string | number
  slot?: string
  entry?: EquipmentEntry
}

const groups = computed<{ label: string; tiles: EquipmentTile[] }[]>(() => {
  const equipped = equipmentSlots.flatMap<EquipmentTile>(slot => {
    const matches = entries.value.filter(entry => entry.slot === slot)
    if (!matches.length && !['主手', '副手', '护甲'].includes(slot)) return []
    return matches.length ? matches.map(entry => ({ key: entry.index, slot, entry })) : [{ key: slot, slot }]
  })
  const backpack: EquipmentTile[] = entries.value.filter(entry => !entry.slot).map(entry => ({ key: entry.index, entry }))
  return [
    { label: '已装备', tiles: equipped },
    { label: '背包', tiles: backpack.length ? backpack : [{ key: 'empty' }] },
  ]
})

function weaponInfo(entry:EquipmentEntry) {
  if(!entry.weapon)return
  const key='5E/武器/'+entry.item.name
  openKeyword(key,weaponKeyword(entry.weapon,key,entry.item.name))
}
function inspect(entry?: EquipmentEntry): void {
  if (!entry?.clickable) return
  const { item, armor, index, weapon } = entry
  if (weapon) {
    if (draft.value) return weaponInfo(entry)
    emit('attack', item, weapon)
    return
  }

  const keyword = findKeyword(item.name)
  const key = `装备 · ${index}`
  const rules = armor ? armorDetails(armor).join('\n') : keyword?.content
  openKeyword(key, {
    key, title: item.name, summary: [armor?.type, `数量 ${item.quantity}`].filter(Boolean).join(' · '),
    content: [rules, item.note && ![armor?.type, rules?.split('\n')[0]].includes(item.note) ? item.note : undefined].filter(Boolean).join('\n'),
  })
}
</script>

<style lang="scss" scoped>
.equipment-group + .equipment-group {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid $trpg-line;
}

.equipment-group-label {
  margin-bottom: 8px;
  font-size: 14px;
  color: $trpg-accent-deep;
  font-weight: 600;
}

.toolbar, .tools { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.toolbar { justify-content: space-between; margin-bottom: 10px; font-size: 14px; }
.equipment-title { font-size: 17px; font-weight: 700; }
.help { flex-basis: 100%; color: $trpg-muted; font-size: 13px; line-height: 1.55; }
.toolbar + .help { margin-bottom: 14px; }
.control { padding: 6px 10px; margin: 0; background: #f7eddd; color: $trpg-accent-deep; font-size: 14px; line-height: 1.6; }
.control.save { background: $trpg-accent-deep; color: white; }
.equipment-list {
  display: grid;
  grid-template-columns: repeat(2,minmax(0,1fr));
  gap: 6px 8px;
}

@media (max-width: 679px) {
  .equipment-card:last-child:nth-child(odd) { grid-column: 1 / -1; }
}
@media (min-width: 680px) {
  .equipment-list { grid-template-columns: repeat(3,minmax(0,1fr)); }
}
.equipment-card {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 5px;
  box-sizing: border-box;
  max-width: 100%;
  min-height: 36px;
  padding: 9px 10px;
  border: 1px solid $trpg-line;
  border-radius: 7px;
  background: #f9f5ec;
}

.equipment-card-clickable { cursor: pointer; }
.equipment-card-clickable:active { background: #f0e8da; }

.equipment-name {
  font-size: 15px;
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.equipment-link {
  margin: 0;
  min-width: 0;
  max-width: 100%;
  padding: 0;
  color: $trpg-accent-deep;
  background: transparent;
  border: 0;
  text-align: left;
  text-decoration: underline;
}

.equipment-link::after { border: 0; }
.equipment-card-empty {
  background: transparent;
  color: $trpg-muted;
}
.equipment-card-empty .equipment-name { font-weight: 400; }

.equipment-slot { flex: none; color: $trpg-muted; font-size: 12px; }
</style>
