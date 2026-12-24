<template>
  <input
    type="number"
    :value="modelValue || ''"
    :maxlength="digits"
    :placeholder="hint"
    @input="change"
    @blur="change"
  />
</template>
<script setup lang="ts">
import { inputValue } from '../utils/inputValue'
const props = withDefaults(defineProps<{ modelValue?: number; digits?: number; hint?: string }>(), { digits: 2, hint: '0' })
const emit = defineEmits<{ 'update:modelValue': [number] }>()
function change(e: Event) {
  const raw = inputValue(e)
  const value = String(raw).replace(/\D/g, '').slice(0, props.digits)
  emit('update:modelValue', Number(value))
  return value
}
</script>
