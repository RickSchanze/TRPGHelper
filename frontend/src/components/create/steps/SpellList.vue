<template>
  <view class="spell-list">
    <SpellChoiceCard v-for="spell in groups.base" :key="spell.name" :spell="spell"
      :browse="browse || !!spell.grant" :grant="spell.grant" :caster="caster" :chosen="spell.chosen" @pick="emit('pick', spell)" />
    <CollapingHeader v-for="book in groups.books" :key="book.id" :title="book.title"
      :count="book.spells.length" :selected="book.selected">
      <view class="spell-list book-content">
        <SpellChoiceCard v-for="spell in book.spells" :key="spell.name" :spell="spell"
          :browse="browse" :caster="caster" :chosen="spell.chosen" @pick="emit('pick', spell)" />
      </view>
    </CollapingHeader>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import CollapingHeader from '../../CollapingHeader/CollapingHeader.vue'
import { compareSpells } from '../../../utils/spellOrder'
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
const groups = computed(() => {
  const base: Row[] = []
  const books = new Map<string, Row[]>()
  for (const row of props.spells) {
    const id = row.source
    if (row.grant || !splitBooks.includes(props.caster) || !id || id === 'PHB') {
      base.push(row)
      continue
    }
    if (!books.has(id)) books.set(id, [])
    books.get(id)!.push(row)
  }
  return {
    base: base.sort(compareSpells),
    books: Array.from(books, ([id, spells]) => ({
      id, title: labels[id] ?? id, spells: spells.sort(compareSpells),
      selected: spells.filter(s => s.chosen).length,
    })),
  }
})
</script>

<style scoped>
.book-content { margin-top: 12rpx; }
</style>
