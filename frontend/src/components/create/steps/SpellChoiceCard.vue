<template>
  <view class="spell-card" :class="{ 'spell-card-on': chosen }" @tap="$emit('pick')">
    <view class="spell-title-row">
      <text class="spell-name">{{ spell.name }}</text>
      <button class="choice-details" @tap.stop="showDetails">详情 ›</button>
    </view>
    <view class="spell-meta muted">{{ metadata }}</view>
    <text v-if="description" class="spell-desc muted">{{ description }}</text>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { SpellOption } from '../../../api/types'
import { findKeyword, openKeyword } from '../../../stores/keywords'
import { formatRuleCopy, ritualUsage } from '../../../utils/format'
import { spellLevelLabel } from '../../../utils/spellProgression'

const props = defineProps<{ spell: SpellOption; chosen?: boolean }>()
defineEmits<{ pick: [] }>()

const metadata = computed(() => {
  const spell = props.spell
  return [spellLevelLabel(spell.level), spell.school, formatRuleCopy(spell.castingTime), spell.range,
    spell.ritual ? ritualUsage : '', spell.concentration ? '需要维持专注' : ''].filter(Boolean).join(' · ')
})
const description = computed(() =>
  formatRuleCopy(props.spell.description || findKeyword(props.spell.name)?.summary).replace(/[\[\]]/g, ''),
)

function showDetails(): void {
  const spell = props.spell
  openKeyword(spell.name, {
    key: spell.name,
    summary: metadata.value,
    content: [
      spell.components ? `成分 ${spell.components}` : '',
      spell.duration ? `持续时间 ${spell.duration}` : '',
      spell.description,
    ].filter(Boolean).join('\n'),
  })
}
</script>
