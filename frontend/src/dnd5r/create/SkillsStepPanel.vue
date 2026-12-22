<template>
  <view class="panel">
    <view class="panel-title">{{ page.title }}</view>
    <view class="muted option-hint">背景已获得 <RuleText :text="model.bg?.skills.join('、')" />。</view>
    <ChoiceGroup v-for="group in groups" :key="group.title" :group="group" />
  </view>
</template>
<script setup lang="ts">
import ChoiceGroup from './ChoiceGroup.vue'
import RuleText from '../RuleText.vue'
import { useCreation } from './useCreation'
const { page, model, groups } = useCreation()
</script>
