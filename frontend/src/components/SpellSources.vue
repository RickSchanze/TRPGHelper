<template>
  <view v-if="sources.length" class="spell-sources">
    <button v-for="book in sources" :key="book.title" class="book-toggle"
      :class="{ enabled: book.enabled }" :aria-pressed="book.enabled" @tap="emit('toggle', book.title)">
      <text>{{ book.enabled ? '✓' : '＋' }} {{ book.title }}</text>
      <text class="book-total">{{ book.selected ? '已选 ' + book.selected + ' / ' : '' }}{{ book.count }} 项</text>
    </button>
  </view>
</template>

<script setup lang="ts">
import type { SpellSource } from '../utils/useSpellSources'
defineProps<{ sources: SpellSource[] }>()
const emit = defineEmits<{ toggle: [title: string] }>()
</script>

<style scoped lang="scss">
.spell-sources {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-bottom: 12rpx;
}
.spell-sources .book-toggle {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin: 0;
  padding: 12rpx 16rpx;
  text-align: left;
  line-height: 1.5;
  color: $trpg-accent-deep;
  background: rgba(122, 92, 62, .08);
  border: 2rpx solid transparent;
  border-radius: 14rpx;
  font-size: 24rpx;
}
.spell-sources .enabled {
  background: #f7e5ca;
  border-color: $trpg-accent;
}
.book-total { white-space: nowrap; font-size: 22rpx; }
</style>
