<template>
  <view>
    <CollapingHeader
      v-for="group in groups"
      :key="kind + group.id"
      :title="group.title"
      :count="group.items.length"
      :selected="group.selected"
    >
      <view class="entries" :class="{ creation, grid: ['职业', '背景', '物种'].includes(kind) }"
        ><ChoiceCard
          v-for="item in group.items"
          :key="item.name"
          role="entry"
          :creation="creation"
          :kind="kind"
          :item="item"
          :selected="selected.includes(item.name)"
          @pick="emit('pick', $event)"
      /></view>
    </CollapingHeader>
  </view>
</template>
<script setup lang="ts">
import ChoiceCard from './ChoiceCard.vue'
import { computed } from 'vue'
import CollapingHeader from '../components/CollapingHeader/CollapingHeader.vue'
import { grouped, type Choice } from './books'
const props = defineProps<{ creation?: boolean; kind: string; options: Choice[]; selected: string[] }>()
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
.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
@media (max-width: 600px) {
  .entries.creation {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }
}
</style>
