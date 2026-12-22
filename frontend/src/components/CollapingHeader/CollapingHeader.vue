<template>
  <view class="book">
    <button class="book-toggle" :aria-expanded="open" @tap="open = !open">
      <text>{{ open ? '▾' : '▸' }} 扩展 · {{ title }}</text>
      <text class="total">{{ selected ? '已选 ' + selected + ' / ' : '' }}{{ count }} 项</text>
    </button>
    <slot v-if="open" />
  </view>
</template>
<script setup lang="ts">
import { ref } from 'vue'
defineProps<{ title: string; count: number; selected: number }>()
const open = ref(false)
</script>
<style scoped>
.book {
  width: 100%;
  margin: 12rpx 0;
}
.book-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  padding: 18rpx;
  text-align: left;
  line-height: 1.5;
  color: #723d21;
  background: #f3e8da;
  font-size: 26rpx;
  font-weight: 600;
}
.total {
  white-space: nowrap;
  font-size: 23rpx;
  font-weight: 400;
}
</style>
