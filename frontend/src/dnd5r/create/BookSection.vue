<template>
  <CollapingHeader v-if="title" :title="title" :count="count" :selected="selected">
    <slot />
  </CollapingHeader>
  <slot v-else />
</template>
<script setup lang="ts">
import CollapingHeader from '../../components/CollapingHeader/CollapingHeader.vue'
defineProps<{ title: string; count: number; selected: number }>()
</script>
