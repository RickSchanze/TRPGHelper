<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ lines: string[] }>()
const rows = computed(() => props.lines.map(line => {
  const match = /^(.+) ([+−-]?\d+(?:d\d+)?)$/.exec(line)
  return { label: match?.[1] ?? line, value: match?.[2] }
}))
</script>

<template>
  <view v-if="rows.length" class="number-sources">
    <view class="source-heading">数值来源</view>
    <view v-for="(row, i) in rows" :key="i" class="number-source">
      <text>{{ row.label }}</text>
      <text v-if="row.value" class="amount">{{ row.value }}</text>
    </view>
  </view>
</template>

<style scoped lang="scss">
.number-sources {
  margin: 4px 0 12px;
  padding: 10px 14px;
  background: #f8f2e7;
  color: #59452f;
  border-radius: 10px;
  font-size: 14px;
  line-height: 1.55;
}
.source-heading { font-size: 12px; color: #806442; font-weight: 600; margin-bottom: 3px; }
.number-source {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  padding: 5px 0;
  overflow-wrap: anywhere;
}
.number-source + .number-source { border-top: 1px solid #e9dcc7; }
.amount { flex: none; color: #6c381c; font-weight: 650; font-variant-numeric: tabular-nums; }
</style>
