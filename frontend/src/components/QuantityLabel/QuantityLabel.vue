<template>
  <text class="quantity-label">{{ label }}<text v-if="quantity !== undefined" class="quantity-value">{{ count }}</text></text>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ label: string; quantity?: string | number; unit?: string }>()
const count = computed(() => props.quantity === '不限' ? '不限' : props.unit ? `${props.quantity} ${props.unit}` : `x${props.quantity}`)
</script>

<style scoped>
.quantity-label { overflow-wrap: anywhere; }
.quantity-value {
  margin-left: .35em;
  font-size: .72em;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
