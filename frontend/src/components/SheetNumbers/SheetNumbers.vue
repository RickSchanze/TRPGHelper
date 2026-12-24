<template>
  <view class="number-grid">
    <view v-for="number in numbers" :key="number.key" class="number-cell" :class="{ checkable: number.bonus != null || number.sources.length > 0 }"
      @tap="inspect(number)">
      <button
        v-if="number.sources.length || number.bonus != null"
        class="number-value number-button"
        :aria-label="number.label + ' ' + number.display + (number.bonus != null ? ' 检定与来源' : ' 查看来源')"
      >{{ number.display }}</button>
      <text v-else class="number-value">{{ number.display }}</text>
      <view class="number-label muted">{{ number.label }}<text v-if="number.caption" class="caption"> {{ number.caption }}</text></view>
    </view>
  </view>
</template>

<script setup lang="ts">
import type { SheetNumber } from '../../utils/sheetNumbers'

defineProps<{ numbers: SheetNumber[] }>()
const emit = defineEmits<{ inspect: [number: SheetNumber] }>()
function inspect(number: SheetNumber) {
  if (number.sources.length || number.bonus != null) emit('inspect', number)
}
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
.checkable {
  cursor: pointer;
  background: #f8f1e6;
  border-radius: 12rpx;
}
.checkable:active { background: #f1dfc4; }
.caption { font-weight: 650; color: #80411f; }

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
