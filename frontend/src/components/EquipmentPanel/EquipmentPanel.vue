<template>
  <view class="equipment-panel">
    <view v-for="group in groups" :key="group.label" class="equipment-group">
      <view class="equipment-group-label">{{ group.label }}</view>
      <view class="equipment-grid">
        <view v-for="tile in group.tiles" :key="tile.key" class="equipment-card"
          :class="{ 'equipment-card-clickable': tile.entry?.clickable, 'equipment-card-empty': !tile.entry }"
          @tap="inspect(tile.entry)">
          <text v-if="tile.slot" class="equipment-slot">{{ tile.slot }}</text>
          <button v-if="tile.entry?.clickable" class="equipment-name equipment-link"
            @tap.stop="inspect(tile.entry)">{{ tile.entry.item.name }}</button>
          <text v-else class="equipment-name">{{ tile.entry?.item.name || '空' }}</text>
          <text v-if="tile.entry" class="equipment-count">x{{ tile.entry.item.quantity }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { EquipmentResponse, SheetEquipmentItem } from '../../api/types'
import { findKeyword, openKeyword } from '../../stores/keywords'
import { armorDetails, equipmentArmor, equipmentWeapon, type Weapon } from '../../utils/dndEquipment'

const props = defineProps<{ items: SheetEquipmentItem[]; catalog?: EquipmentResponse }>()
const emit = defineEmits<{ attack: [item: SheetEquipmentItem, weapon: Weapon] }>()

const slots = ['主手', '副手', '护甲', '头部', '颈部', '披风', '服装', '护腕', '手套', '腰带', '鞋靴', '戒指']

const entries = computed(() => props.items.map((item, index) => {
  const name = item.name.trim()
  const weapon = equipmentWeapon(item, props.catalog?.weapons)
  const armor = equipmentArmor(name, props.catalog?.armor)
  const category = item.note?.trim()
  const recorded = category?.replace(/^已装备\s*[·：:]\s*/, '').split(/[·：:]/, 1)[0].trim()
  const slot = slots.find(label => label === recorded)
    || (armor?.type === '盾牌' && /^AC\s*\+\s*\d/i.test(category ?? '') ? '副手' : undefined)
    || (armor && category === armor.type ? '护甲' : undefined)
  const clickable = Boolean(weapon || armor || item.note || findKeyword(name))
  return { item, index, weapon, armor, slot, clickable }
}))

type EquipmentEntry = typeof entries.value[number]
interface EquipmentTile {
  key: string | number
  slot?: string
  entry?: EquipmentEntry
}

const groups = computed<{ label: string; tiles: EquipmentTile[] }[]>(() => {
  const equipped = slots.flatMap<EquipmentTile>(slot => {
    const matches = entries.value.filter(entry => entry.slot === slot)
    return matches.length ? matches.map(entry => ({ key: entry.index, slot, entry })) : [{ key: slot, slot }]
  })
  const backpack: EquipmentTile[] = entries.value.filter(entry => !entry.slot).map(entry => ({ key: entry.index, entry }))
  return [
    { label: '已装备', tiles: equipped },
    { label: '背包', tiles: backpack.length ? backpack : [{ key: 'empty' }] },
  ]
})

function inspect(entry?: EquipmentEntry): void {
  if (!entry?.clickable) return
  const { item, armor, index, weapon } = entry
  if (weapon) {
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
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid $trpg-line;
}

.equipment-group-label {
  margin-bottom: 8px;
  font-size: 16px;
  font-weight: 600;
}

.equipment-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.equipment-card {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-width: 0;
  min-height: 72px;
  padding: 8px 10px;
  border: 1px solid $trpg-line;
  border-radius: 10px;
  background: #f9f5ec;
}

.equipment-card-clickable { cursor: pointer; }
.equipment-card-clickable:active { background: #f0e8da; }

.equipment-name {
  font-size: 17px;
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.equipment-link {
  margin: 0;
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

.equipment-slot, .equipment-count { color: $trpg-muted; font-size: 12px; }
.equipment-count {
  align-self: flex-end;
  margin-top: auto;
  padding-top: 3px;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

@media (min-width: 360px) {
  .equipment-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

@media (min-width: 720px) {
  .equipment-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}

@media (min-width: 1024px) {
  .equipment-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); }
}
</style>
