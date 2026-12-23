<template>
  <view class="panel">
    <view class="panel-title">{{ page.title }}</view>
    <view v-for="group in groups" :key="group.title">
      <view class="bg-section-title">{{ group.title }}</view>
      <view class="muted option-hint">{{ groupHints[group.title] }}</view>
      <view class="equip-kits">
        <view v-for="(kit, i) in group.options" :key="kit" class="equip-kit-card"
          :class="{ 'equip-kit-on': group.selected.includes(kit) }" @tap="pick(group, kit)">
          <view class="equip-kit-head">
            <text class="equip-kit-name">{{ kit.startsWith('金币') ? '领取金币' : '起始套装 ' + (i + 1) }}</text>
            <view v-if="group.selected.includes(kit)" class="race-check">✓</view>
          </view>
          <view class="equip-kit-line muted">{{ kit }}</view>
          <view v-if="kit.startsWith('金币')" class="equip-kit-line muted">只领取这笔钱，需另行购置这部分装备。</view>
          <view v-if="kit.includes('链甲') && model.sheet.attributes[0].value < 13" class="equip-kit-line">力量不足 13，穿链甲会使速度降低 10 尺。</view>
        </view>
      </view>
    </view>
    <view class="equip-kit">
      <view class="equip-row"><text class="muted">{{ h.name }}</text><text>{{ h.species }} · {{ h.job }} · {{ h.origin }}</text></view>
      <view v-for="row in model.sheet.equipment" :key="row.name" class="equip-row">
        <RuleText kind="装备" :text="row.name" /><text>× {{ row.quantity }}</text>
      </view>
    </view>
    <view class="equip-stats">
      <view class="equip-stat"><text class="equip-stat-value">{{ combat.hitPoints }}</text><text class="muted">生命上限</text></view>
      <view class="equip-stat"><text class="equip-stat-value">{{ combat.armorClass }}</text><text class="muted">AC</text></view>
      <view class="equip-stat"><text class="equip-stat-value">{{ combat.initiative }}</text><text class="muted">先攻</text></view>
      <view class="equip-stat"><text class="equip-stat-value">{{ combat.speed }}</text><text class="muted">速度</text></view>
    </view>
  </view>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import RuleText from '../RuleText.vue'
import { useCreation } from './useCreation'
import { groupHints } from '../guidance'
const { h, page, model, groups, pick } = useCreation()
const combat = computed(() => model.value.sheet.combat)
</script>
