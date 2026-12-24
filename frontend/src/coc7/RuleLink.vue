<script setup lang="ts">
import { openKeyword } from '../stores/keywords'
import { investigatorTerm } from './terms'
const props = defineProps<{ name: string; sources?: string[]; value?: number | string }>()
function show() {
  const entry=investigatorTerm(props.name)
  if (props.value != null) entry.summary = '数值 ' + props.value
  openKeyword(entry.key, entry, props.sources)
}
</script>
<template>
  <text class="coc-link" @tap.stop="show"><slot>{{ name }}</slot></text>
</template>
<style scoped>
.coc-link {
  color: inherit;
  text-decoration: underline dotted;
  text-underline-offset: 3px;
  cursor: pointer;
}
</style>
