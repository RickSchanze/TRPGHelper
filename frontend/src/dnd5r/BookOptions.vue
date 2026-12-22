<template>
  <view>
    <CollapingHeader
      v-for="group in groups"
      :key="kind + group.id"
      :title="group.title"
      :count="group.items.length"
      :selected="group.selected"
    >
      <view class="entries">
        <view
          v-for="item in group.items"
          :key="item.name"
          class="entry"
          :class="{ active: selected.includes(item.name), disabled: item.disabled }"
          @tap="!item.disabled && emit('pick', item.name)"
        >
          <view>{{ item.label || item.name }}</view>
          <view class="hint" v-if="item.hint">{{ item.hint }}</view>
        </view>
      </view>
    </CollapingHeader>
  </view>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import CollapingHeader from '../components/CollapingHeader/CollapingHeader.vue'
import { grouped, type Choice } from './books'
const props = defineProps<{ kind: string; options: Choice[]; selected: string[] }>()
const emit = defineEmits<{ (e: 'pick', name: string): void }>()
const groups = computed(() => grouped(props.kind, props.options, props.selected).filter((g) => g.id))
</script>
<style scoped>
.entries {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 12rpx;
}
.entry {
  border: 2rpx solid #dcccb5;
  border-radius: 14rpx;
  padding: 16rpx 20rpx;
  background: #fffaf1;
  color: #35241b;
  font-size: 27rpx;
  line-height: 1.55;
}
.active {
  background: #773519;
  color: white;
}
.hint {
  font-size: 24rpx;
  margin-top: 6rpx;
}
.disabled {
  opacity: 0.65;
}
</style>
