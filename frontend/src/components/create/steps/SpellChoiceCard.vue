<template>
  <view class="spell-card" :class="{ 'spell-card-on': chosen }" @tap="handleTap">
    <view class="spell-title-row">
      <text class="spell-name">{{ spell.name }}
        <text v-if="spell.ritual" class="ritual-tag">仪式</text>
      </text>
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
import { formatRuleCopy, ritualForClass, spellDescription } from '../../../utils/format'
import { spellLevelLabel } from '../../../utils/spellProgression'
import { classicSpellReference } from '../../../utils/classicSpellReference'

const props = defineProps<{ spell: SpellOption; chosen?: boolean; caster?: string; browse?: boolean }>()
const emit = defineEmits<{ pick: [] }>()
function handleTap(): void {
  if (props.browse) showDetails()
  else emit('pick')
}

const metadata = computed(() => {
  const spell = props.spell
  return [spellLevelLabel(spell.level), spell.school, formatRuleCopy(spell.castingTime), spell.range,
    spell.ritual ? ritualForClass(props.caster) : '', spell.concentration ? '需要维持专注' : ''].filter(Boolean).join(' · ')
})
const description = computed(() =>
  spellDescription(props.spell.description || findKeyword(props.spell.name)?.summary).replace(/[\[\]]/g, ''),
)

function showDetails(): void {
  const spell = props.spell
  // 同名通用词条可能缺少职业的仪式施法限制。
  const title = spell.ritual && props.caster ? props.caster + '法术 · ' + spell.name : spell.name
  const ref = classicSpellReference(spell)
  openKeyword(ref?.key || title, {
    title,
    key: ref?.key || spell.name,
    summary: [ref?.summary, metadata.value].filter(Boolean).join(' · '),
    content: [
      !ref && spell.components ? `成分 ${spell.components}` : '',
      spell.duration ? `持续时间 ${spell.duration}` : '',
      ref?.content || spellDescription(spell.description || findKeyword(spell.name)?.content),
    ].filter(Boolean).join('\n'),
  })
}
</script>

<style scoped>
.ritual-tag {
  margin-left: 10rpx;
  padding: 3rpx 10rpx;
  border-radius: 8rpx;
  font-size: 22rpx;
  background: #e0eee7;
  color: #245842;
}
</style>
