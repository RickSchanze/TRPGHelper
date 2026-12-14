<template>
        <view class="panel">
          <view class="panel-title"><KeywordText :text="currentStep?.title || '起始装备'" /></view>

          <!-- 升级模式：装备不改，只把原卡上的装备和战斗数值摊出来对照 -->
          <template v-if="isUpgrade">
            <view class="upgrade-hint muted">
              下方显示原卡的装备和当前战斗数值。保存升级后，卡面会显示更新后的数值。
            </view>
            <view v-if="upgradeEquipment.length" class="equip-kit">
              <view
                v-for="item in upgradeEquipment"
                :key="item.name + (item.note || '')"
                class="equip-row"
              >
                <text class="muted">{{ item.name }}</text>
                <text>{{ item.note || '' }}</text>
              </view>
            </view>
            <view v-else class="muted">这张卡还没有记录装备。</view>

            <view v-if="upgradeCombat" class="equip-stats">
              <view class="equip-stat">
                <text class="equip-stat-value">{{ upgradeCombat.hitPoints }}</text>
                <text class="muted">当前生命上限</text>
              </view>
              <view class="equip-stat">
                <text class="equip-stat-value">{{ upgradeCombat.armorClass }}</text>
                <text class="muted">AC</text>
              </view>
              <view class="equip-stat">
                <text class="equip-stat-value">{{ signed(upgradeCombat.initiative) }}</text>
                <text class="muted">先攻</text>
              </view>
              <view class="equip-stat">
                <text class="equip-stat-value">{{ upgradeCombat.speed }}</text>
                <text class="muted">速度</text>
              </view>
            </view>
          </template>

          <template v-else>
            <view v-if="equipmentError" class="load-error" @tap="ensureEquipmentData">装备加载失败，点此重试</view>
            <view v-else-if="!equipmentCatalog" class="muted">正在加载装备…</view>
            <view v-else-if="!equipmentKits.length" class="muted">这个职业还没配置起始装备，直接下一步。</view>
            <template v-else>
              <view class="bg-section-title">起始套装</view>
              <view class="equip-kits">
                <view
                  v-for="kit in equipmentKits"
                  :key="kit.kitId"
                  class="equip-kit-card"
                  :class="{ 'equip-kit-on': selectedKit?.kitId === kit.kitId }"
                  @tap="pickKit(kit.kitId)"
                >
                  <view class="equip-kit-head">
                    <text class="equip-kit-name">{{ kit.name }}</text>
                    <view v-if="selectedKit?.kitId === kit.kitId" class="race-check">✓</view>
                  </view>
                  <view class="equip-kit-line muted">{{ kitSummary(kit) }}</view>
                </view>
              </view>

              <view class="equip-kit">
                <view class="equip-row"><text class="muted">护甲</text><text>{{ armorOption?.name || '无甲' }}</text></view>
                <view class="equip-row"><text class="muted">盾</text><text>{{ selectedKit?.shield ? '有（AC +2）' : '无' }}</text></view>
                <view class="equip-row"><text class="muted">装备包</text><text>{{ selectedKit?.pack || '无' }}</text></view>
              </view>
              <view class="bg-section-title">武器（选一把当主手，其余随身携带）</view>
              <view class="skill-grid">
                <view
                  v-for="weapon in weaponOptions"
                  :key="weapon.id"
                  class="skill-chip"
                  :class="{ 'skill-chosen': selectedWeapon?.id === weapon.id }"
                  @tap="pickWeapon(weapon.id)"
                >
                  <text>{{ weapon.name }}</text>
                  <text class="equip-weapon-detail" @tap.stop="showWeapon(weapon)">详情</text>
                </view>
              </view>
              <view class="equip-stats">
                <view class="equip-stat">
                  <text class="equip-stat-value">{{ combatSummary.hitPoints }}</text>
                  <text class="muted">生命上限</text>
                </view>
                <view class="equip-stat">
                  <text class="equip-stat-value">{{ combatSummary.armorClass }}</text>
                  <text class="muted">AC</text>
                </view>
                <view class="equip-stat">
                  <text class="equip-stat-value">{{ signed(combatSummary.initiative) }}</text>
                  <text class="muted">先攻</text>
                </view>
                <view class="equip-stat">
                  <text class="equip-stat-value">{{ signed(combatSummary.attackBonus) }}</text>
                  <text class="muted">{{ combatSummary.weaponName }}攻击</text>
                </view>
                <view v-if="combatSummary.damage" class="equip-stat">
                  <text class="equip-stat-value">{{ combatSummary.damage }}</text>
                  <text class="muted">主手伤害</text>
                </view>
              </view>
            </template>
          </template>
        </view>

</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import type { WeaponOption } from '../../../api/types'
import { openKeyword } from '../../../stores/keywords'
import { equipmentWeapon, weaponKeyword } from '../../../utils/dndEquipment'
import KeywordText from '../../KeywordText/KeywordText.vue'

// 状态与处理函数都来自 create.vue（provide/inject），这里只做展示
const wizard = inject<Record<string, any>>('createWizard')
if (!wizard) {
  throw new Error('createWizard 上下文缺失')
}

const {
  armorOption,
  combatSummary,
  currentStep,
  equipmentCatalog,
  equipmentError,
  ensureEquipmentData,
  equipmentKits,
  isUpgrade,
  kitSummary,
  pickKit,
  pickWeapon,
  selectedKit,
  selectedWeapon,
  signed,
  upgradeCard,
  weaponOptions
} = wizard

/** 升级时展示原卡记录的装备（升级不改，最后原样写回）。 */
const upgradeEquipment = computed<Array<{ name: string; quantity?: number; note?: string | null }>>(
  () => upgradeCard?.value?.sheet?.equipment ?? [],
)

/** 升级时展示原卡的战斗数值，方便和升级后的计算对照。 */
const upgradeCombat = computed(() => upgradeCard?.value?.sheet?.combat ?? null)

function showWeapon(option: WeaponOption): void {
  const weapon = equipmentWeapon({ name: option.name, quantity: 1, note: option.damage + ' ' + option.damageType }, [option])
  if (!weapon) return
  const key = `起始装备 · ${option.id}`
  openKeyword(key, weaponKeyword(weapon, key, option.name))
}
</script>

<style lang="scss" scoped>
.equip-weapon-detail { color: $trpg-accent-deep; text-decoration: underline; }
</style>
