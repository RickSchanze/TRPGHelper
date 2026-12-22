<template>
  <view class="panel">
    <view class="panel-title">{{ h.species }} · {{ page.title }}</view>
    <view v-for="group in groups" :key="group.title" class="subrace-list">
      <view
        v-for="name in group.options"
        :key="name"
        class="subrace-card"
        :class="{ 'subrace-selected': group.selected[0] === name }"
        @tap="pick(group, name)"
      >
        <view class="race-head">
          <view class="race-name">
            {{ name }}
          </view>
          <view v-if="group.selected[0] === name" class="race-check">✓</view>
        </view>
        <view class="race-desc">
          <RuleText :text="guide(name, '血系')?.brief || lineageHints[name]" />
        </view>
      </view>
    </view>
  </view>
</template>
<script setup lang="ts">
import RuleText from '../RuleText.vue'
import { guide } from '../guide'
import { useCreation } from './useCreation'
const { h, page, groups, pick } = useCreation()
const lineageHints: Record<string, string> = {
  卓尔: '获得舞光术，擅长在黑暗中视物。',
  高等精灵: '掌握魔法伎俩，可在长休后换成其他法师戏法。',
  木精灵: '速度提高 5 尺，掌握德鲁伊伎俩。',
  森林侏儒: '掌握次级幻象和动物交谈。',
  岩侏儒: '掌握修复术和魔法伎俩。',
  云巨人: '用附赠动作短距离传送。',
  火巨人: '攻击命中时追加火焰伤害。',
  霜巨人: '攻击命中时追加冷冻伤害并降低目标速度。',
  山丘巨人: '攻击命中时可将目标击倒。',
  石巨人: '用反应减少受到的伤害。',
  风暴巨人: '用反应对伤害你的生物造成雷鸣伤害。',
  深渊: '掌握毒气喷涌，抵抗毒素伤害。',
  幽冥: '掌握颤栗之触，抵抗暗蚀伤害。',
  炼狱: '掌握火焰箭，抵抗火焰伤害。',
}
</script>
