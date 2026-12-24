<script setup lang="ts">
import { computed, ref } from 'vue'
import { classicNames, ensureKeywords, findKeyword, findSpellKeyword, openKeyword } from '../stores/keywords'
import { guide, revisedTerms } from '../dnd5r/guide'
import { notes, investigatorTerm } from '../coc7/terms'
import type { KeywordEntry, SheetSpell } from '../api/types'
import { orderClassicTerms } from '../utils/classicSpellReference'
import { catalogSpellName } from '../utils/cardActions'
import { compareSpells } from '../utils/spellOrder'
import { spellLevelLabel } from '../utils/spellProgression'
const props = defineProps<{ system: string; known?: SheetSpell[] }>()
const spellbook = ref(false)
const knownSpells = computed(() =>
  (props.known || [])
    .filter((s) => [s.name, s.note, spellLevelLabel(s.level)].join(' ').includes(query.value.trim()))
    .sort(compareSpells)
)
function inspectKnown(spell: SheetSpell) {
  const name = modern.value ? spell.name : catalogSpellName(spell.name)
  const rule = modern.value ? guide(name, '法术') : findSpellKeyword(name)
  if (rule) openKeyword(rule.key, rule)
  else uni.showToast({ title: '本版资料中未找到该法术', icon: 'none' })
}
const query = ref(''),
  opened = ref(false)
const modern = computed(() => props.system === 'dnd5r'),
  coc = computed(() => props.system === 'coc7')
const label = computed(() => (modern.value ? '5R' : coc.value ? 'COC7' : '5E'))
const list = computed(() => {
  if (!opened.value) return []
  if (modern.value) return revisedTerms()
  if (coc.value) return Object.keys(notes).map(investigatorTerm)
  return orderClassicTerms(classicNames()
    .map((name) => findKeyword(name))
    .filter((x): x is KeywordEntry => !!x))
})
const hits = computed(() => {
  const key = query.value.trim().toLowerCase()
  const candidates = list.value.filter(
    (item) => !key || (item.title || item.key).toLowerCase().includes(key) || item.key.toLowerCase().includes(key)
  )
  return candidates.sort(
    (a, b) => Number((b.title || b.key).toLowerCase() === key) - Number((a.title || a.key).toLowerCase() === key)
  )
})
function toggle(knownOnly: boolean) {
  opened.value = !opened.value || spellbook.value !== knownOnly
  spellbook.value = knownOnly
  query.value = ''
  if (opened.value && !modern.value && !coc.value) void ensureKeywords()
}
</script>
<template>
  <view class="rule-lookup">
    <button class="lookup-toggle" @tap="toggle(false)">
      {{ label }} · {{ opened && !spellbook ? '收起查询 ▴' : '查规则与物品 ▾' }}
    </button>
    <button v-if="known?.length" class="lookup-toggle known-toggle" @tap="toggle(true)">
      原卡法术（{{ known.length }}）{{ opened && spellbook ? '▴' : '▾' }}
    </button>
    <view v-if="opened && spellbook" class="lookup-panel">
      <input v-model="query" placeholder="搜索原卡法术、环阶或来源" class="lookup-search" />
      <view class="lookup-count">共 {{ knownSpells.length }} 项 · 查看详情不会更改选择</view>
      <scroll-view scroll-y class="lookup-hits" :key="query">
        <button v-for="(s, i) in knownSpells" :key="s.name + i" class="lookup-hit" @tap="inspectKnown(s)">
          <text>{{ s.name }}</text><text class="source"
            >{{ spellLevelLabel(s.level) }}{{ s.note ? ' · ' + s.note : '' }} ›</text
          >
        </button>
      </scroll-view>
    </view>
    <view v-else-if="opened" class="lookup-panel">
      <input v-model="query" placeholder="输入条目名，或检索职业、法术、物品" class="lookup-search" />
      <view class="lookup-count"
        >共 {{ hits.length }} 项{{ hits.length > 60 ? ' · 显示前 60 项，请细化搜索' : '' }}</view
      >
      <scroll-view scroll-y class="lookup-hits" :key="query">
        <button v-for="(h, i) in hits.slice(0, 60)" :key="h.key + i" class="lookup-hit" @tap="openKeyword(h.key, h)">
          <text>{{ h.title || h.key }}</text><text class="source"
            >{{ modern ? h.key.split('/').slice(1, -1).join(' · ') : '详情' }} ›</text
          >
        </button>
      </scroll-view>
    </view>
  </view>
</template>
<style scoped>
.rule-lookup {
  max-width: 820px;
  margin: 6px auto 12px;
}
.rule-lookup .known-toggle {
  margin-left: 6px;
}
.rule-lookup button {
  margin: 0;
  background: none;
  font-size: 13px;
  text-align: left;
  padding: 6px 10px;
  line-height: 1.7;
  color: #724521;
}
.rule-lookup button::after {
  border: 0;
}
.rule-lookup .lookup-toggle {
  border-radius: 10px;
  background: #ede3d2;
  display: inline-block;
}
.lookup-panel {
  margin: 6px 0;
  padding: 12px;
  background: #fffdf7;
  border: 1px solid #e7dac7;
  border-radius: 12px;
}
.lookup-search {
  background: #f7f1e9;
  padding: 8px;
  font-size: 14px;
  border-radius: 8px;
}
.lookup-count {
  padding: 8px 0;
  font-size: 12px;
  color: #75634c;
}
.lookup-hits {
  max-height: 36vh;
  overflow-y: auto;
}
.rule-lookup .lookup-hit {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  min-height: 42px;
  border-top: 1px solid #e7dac7;
}
.source {
  font-size: 12px;
  color: #806549;
}
</style>
