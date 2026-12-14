<script setup lang="ts">
import { ref, watch } from 'vue'
import { source } from './storage'
import type { Asset } from './model'
const props = defineProps<{ asset: Asset }>()
const url = ref(''),
  missing = ref(false)
watch(
  () => props.asset.media,
  async (m) => {
    url.value = ''
    missing.value = false
    if (m?.mime.startsWith('image/'))
      try {
        const next = await source(m)
        if (m === props.asset.media) url.value = next
      } catch {
        missing.value = true
      }
  },
  { immediate: true },
)
</script>
<template>
  <img
    v-if="url"
    :src="url"
    :alt="asset.name"
    @click="($event.target as HTMLImageElement).requestFullscreen()"
  /><small v-if="missing">图片读取失败</small>
</template>
