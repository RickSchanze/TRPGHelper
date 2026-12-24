<script setup lang="ts">
import { openKeyword } from '../stores/keywords'
import { investigatorTerm } from './terms'
const props = defineProps<{ name: string }>()
function show() {
  const entry=investigatorTerm(props.name)
  openKeyword(entry.key,entry)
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
