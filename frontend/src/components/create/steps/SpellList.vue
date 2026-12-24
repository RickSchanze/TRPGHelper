<template>
  <view class="spell-list">
    <SpellSources :sources="sources" @toggle="toggle" />
    <SpellChoiceCard v-for="spell in visible" :key="spell.name" :spell="spell" :source-title="spell.sourceTitle"
      :browse="browse || !!spell.grant" :grant="spell.grant" :caster="caster" :chosen="spell.chosen" @pick="emit('pick', spell)" />
  </view>
</template>

<script setup lang="ts">
import SpellSources from '../../SpellSources.vue'
import { useSpellSources } from '../../../utils/useSpellSources'
import type { SpellOption } from '../../../api/types'
import SpellChoiceCard from './SpellChoiceCard.vue'

type Row = SpellOption & { chosen?: boolean; grant?: string }
const props = defineProps<{ spells: Row[]; caster: string; browse?: boolean }>()
const emit = defineEmits<{ pick: [spell: Row] }>()
const splitBooks = ['术士', '圣武士', '法师', '牧师', '德鲁伊', '吟游诗人']
const labels: Record<string, string> = {
  XGE: '珊娜萨的万事指南', TCE: '塔莎的万事坩埚', 'TCE-optional': '塔莎 · 可选职业法表',
  FTD: '费资本的巨龙宝库', SCC: '斯翠海文', BMT: '万象无常书',
  AAG: '星界冒险者指南', AI: '收购公司', SATO: '印记城与外域',
  IDROTF: '冰风谷', LLK: '夸力许的失落实验室', 'AITFR-AVT': '被遗忘国度历险',
}
const { sources, visible, toggle } = useSpellSources(() => props.spells.map(spell => {
  const key = spell.source
  const sourceTitle = !spell.grant && splitBooks.includes(props.caster) && key && key !== 'PHB' ? labels[key] ?? key : ''
  return { ...spell, sourceTitle }
}))
</script>
