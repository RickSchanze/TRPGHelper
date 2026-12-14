<template>
  <scroll-view class="steps-scroll" scroll-x :scroll-into-view="anchor" scroll-with-animation :show-scrollbar="false">
    <view class="stepper">
      <view v-for="(item, index) in steps" :id="'stage-' + index" :key="item.id" class="step"
        :class="{ 'step-active': step === index + 1, 'step-done': completed[index], 'step-clickable': index <= reachable }"
        @tap="emit('select', index)">
        <view class="step-dot">{{ completed[index] && step !== index + 1 ? '✓' : index + 1 }}</view>
        <text class="step-label">{{ item.title }}</text>
      </view>
    </view>
  </scroll-view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { CreationStep } from '../../api/types'

const props = defineProps<{ steps: CreationStep[]; step: number; completed: boolean[] }>()
const emit = defineEmits<{ select: [index: number] }>()
const anchor = computed(() => 'stage-' + Math.max(0, props.step - 2))
const reachable = computed(() => {
  const first = props.completed.indexOf(false)
  return first < 0 ? props.steps.length - 1 : Math.max(props.step - 1, first)
})
</script>
