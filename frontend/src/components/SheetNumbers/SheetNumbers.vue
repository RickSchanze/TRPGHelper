<template>
  <view class="number-grid">
    <view v-for="number in numbers" :key="number.key" class="number-cell">
      <button
        v-if="number.sources.length"
        class="number-value number-button"
        :aria-label="`查看${number.label} ${number.display}的来源`"
        @tap="$emit('inspect', number)"
      >{{ number.display }}</button>
      <text v-else class="number-value">{{ number.display }}</text>
      <view class="number-label muted"><KeywordText :text="number.label" /></view>
    </view>
  </view>
</template>

<script setup lang="ts">
import KeywordText from '../KeywordText/KeywordText.vue'
import type { SheetNumber } from '../../utils/sheetNumbers'

defineProps<{ numbers: SheetNumber[] }>()
defineEmits<{ inspect: [number: SheetNumber] }>()
</script>

<style lang="scss" scoped>
.number-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx 8rpx;
}

.number-cell {
  padding: 12rpx 0;
  text-align: center;
  min-width: 0;
}

.number-value {
  display: inline-block;
  margin: 0;
  padding: 0 14rpx;
  border: 0;
  background: transparent;
  color: $trpg-accent-deep;
  font-size: 40rpx;
  font-weight: 600;
  line-height: 1.3;
}

.number-button {
  cursor: pointer;
}

.number-button::after {
  border: 0;
}

.number-button:hover {
  text-decoration: underline;
}

.number-label {
  margin-top: 4rpx;
  font-size: 22rpx;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

@media (min-width: 900px) {
  .number-grid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 8px;
  }

  .number-cell {
    padding: 8px 0;
  }

  .number-value {
    font-size: 26px;
  }

  .number-label {
    font-size: 13px;
  }
}
</style>
