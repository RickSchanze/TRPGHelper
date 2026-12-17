<template>
  <view class="spell-list">
    <SpellChoiceCard v-for="spell in groups.base" :key="spell.name" :spell="spell"
      :browse="browse" :caster="caster" :chosen="spell.chosen" @pick="emit('pick', spell)" />
    <view v-for="group in groups.books" :key="group.source" class="spell-book">
      <button class="book-toggle" :aria-expanded="!!expanded[group.source]"
        @tap="expanded[group.source] = !expanded[group.source]">
        <text>{{ expanded[group.source] ? '▾' : '▸' }} 扩展 · {{ group.label }}</text>
        <text class="book-total">{{ group.selected ? '已选 ' + group.selected + ' / ' : '' }}{{ group.rows.length }} 项</text>
      </button>
      <view v-if="expanded[group.source]" class="spell-list book-content">
        <SpellChoiceCard v-for="spell in group.rows" :key="spell.name" :spell="spell"
          :browse="browse" :caster="caster" :chosen="spell.chosen" @pick="emit('pick', spell)" />
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, reactive } from 'vue'
import type { SpellOption } from '../../../api/types'
import SpellChoiceCard from './SpellChoiceCard.vue'

type Row = SpellOption & { chosen?: boolean }
const props = defineProps<{ spells: Row[]; caster: string; browse?: boolean }>()
const emit = defineEmits<{ pick: [spell: Row] }>()
const expanded = reactive<Record<string, boolean>>({})
const labels: Record<string, string> = {
  XGE: '珊娜萨的万事指南', TCE: '塔莎的万事坩埚', 'TCE-optional': '塔莎 · 可选职业法表',
  FTD: '费资本的巨龙宝库', SCC: '斯翠海文', BMT: '万象无常书',
  AAG: '星界冒险者指南', AI: '收购公司', SATO: '印记城与外域',
  IDROTF: '冰风谷', LLK: '夸力许的失落实验室', 'AITFR-AVT': '被遗忘国度历险',
}
const groups = computed(() => {
  const base: Row[] = []
  const books = new Map<string, Row[]>()
  for (const spell of props.spells) {
    const key = spell.source
    if (!['术士', '圣武士', '法师', '牧师', '德鲁伊', '吟游诗人'].includes(props.caster) || !key || key === 'PHB') {
      base.push(spell)
      continue
    }
    if (!books.has(key)) books.set(key, [])
    books.get(key)!.push(spell)
  }
  return {
    base,
    books: Array.from(books, ([source, rows]) => ({
      source, rows, label: labels[source] ?? source,
      selected: rows.filter(row => row.chosen).length,
    })),
  }
})
</script>

<style scoped lang="scss">
.book-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  padding: 18rpx;
  text-align: left;
  line-height: 1.5;
  color: $trpg-accent-deep;
  background: rgba(122, 92, 62, .08);
  font-size: 26rpx;
  font-weight: 600;
}
.book-total { white-space: nowrap; font-size: 22rpx; font-weight: 400; }
.book-content { margin: 12rpx 0 0 12rpx; }
</style>
