<template>
        <view class="panel">
          <view class="panel-title"><KeywordText :text="currentStep?.title || '起始装备'" /></view>
          <view v-if="isUpgrade" class="upgrade-hint muted">
            升级不改装备：这里只做展示，卡上原来的装备会原样保留（换装备留给以后的「改卡」）。
          </view>
          <view v-if="!equipmentCatalog" class="muted">正在加载装备…</view>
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
                <text class="skill-ability muted">{{ weapon.damage }}</text>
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
            </view>
          </template>
        </view>

</template>

<script setup lang="ts">
import { inject } from 'vue'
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
  equipmentKits,
  isUpgrade,
  kitSummary,
  pickKit,
  pickWeapon,
  selectedKit,
  selectedWeapon,
  signed
} = wizard
</script>
