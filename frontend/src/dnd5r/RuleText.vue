<template>
  <text class="rule-copy"
    ><template v-for="(part, i) in parts" :key="i"
      ><text v-if="part.item" class="rule-link" @tap.stop="openKeyword(part.item.key, part.item)">{{ part.text }}</text
      ><text v-else>{{ part.text }}</text></template
    ></text
  >
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { openKeyword } from '../stores/keywords'
import { guide, segments } from './guide'
const props = defineProps<{ text?: string; skip?: string; kind?: string; owners?: string[] }>()
const parts = computed(() => {
  const text = props.text || ''
  return props.kind ? [{ text, item: guide(text, props.kind) }] : segments(text, props.skip, props.owners)
})
</script>
<style scoped>
.rule-copy {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.rule-link {
  color: #8a411d;
  text-decoration: underline;
  text-decoration-style: dotted;
  text-underline-offset: 3px;
}
</style>
