<template>
  <view class="spell-card" :class="{ 'spell-card-on': chosen }" @tap="handleTap">
    <view class="spell-title-row">
      <text class="spell-name">{{ spell.name }}
        <text v-if="spell.ritual" class="ritual-tag">仪式</text>
      </text>
      <button class="choice-details" @tap.stop="showDetails">详情 ›</button>
    </view>
    <view v-if="grant" class="grant">{{ grant }} · 始终可用，不占名额</view>
    <view class="spell-meta muted">{{ metadata }}</view>
    <text v-if="description" class="spell-desc muted">{{ description }}</text>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { SpellOption } from '../../../api/types'
import { findKeyword } from '../../../stores/keywords'
import { spellDescription } from '../../../utils/format'
import { classicSpellMeta, inspectClassicSpell } from '../../../utils/inspectClassicSpell'

const props = defineProps<{ spell: SpellOption; chosen?: boolean; caster?: string; grant?: string; sourceTitle?: string; browse?: boolean }>()
const emit = defineEmits<{ pick: [] }>()
function handleTap(): void {
  if (props.browse) showDetails()
  else emit('pick')
}

const metadata = computed(() => [classicSpellMeta(props.spell, props.caster), props.sourceTitle].filter(Boolean).join(' · '))
const description = computed(() =>
  spellDescription(props.spell.description || findKeyword(props.spell.name)?.summary).replace(/[\[\]]/g, ''),
)

function showDetails(): void {
  inspectClassicSpell(props.spell, props.caster)
}
</script>

<style scoped>
.grant { color: #245842; font-size: 24rpx; margin-top: 6rpx; }
.ritual-tag {
  margin-left: 10rpx;
  padding: 3rpx 10rpx;
  border-radius: 8rpx;
  font-size: 22rpx;
  background: #e0eee7;
  color: #245842;
}
</style>
