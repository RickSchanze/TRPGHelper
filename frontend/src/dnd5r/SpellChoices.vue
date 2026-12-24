<template>
  <view>
    <SpellSources :sources="sources" @toggle="toggle" />
    <view v-if="mode === 'create'" class="spell-list">
      <view v-for="row in visible" :key="row.name" class="spell-card"
        :class="{ 'spell-card-on': row.chosen }" @tap="emit('pick', row.name)">
        <view class="spell-title-row">
          <text class="spell-name">{{ row.name }}</text>
          <button class="choice-details" @tap.stop="details(row.name, '法术')">详情 ›</button>
        </view>
        <view class="spell-meta muted">{{ guide(row.name, '法术')?.meta }}</view>
        <text class="spell-desc muted">{{ guide(row.name, '法术')?.brief }}</text>
      </view>
    </view>
    <view v-else :class="mode === 'prepare' ? 'r5-choice-grid' : 'spell-grid'">
      <ChoiceCard v-for="row in visible" :key="row.name" :role="mode === 'prepare' ? 'option' : 'pick'"
        kind="法术" :item="row" :selected="row.chosen" @pick="emit('pick', $event)" />
    </view>
  </view>
</template>

<script setup lang="ts">
import SpellSources from '../components/SpellSources.vue'
import { useSpellSources } from '../utils/useSpellSources'
import { bookOf, bookTitle, spellsByName } from './books'
import ChoiceCard from './ChoiceCard.vue'
import { details } from './create/useCreation'
import { guide } from './guide'
import { spellLabel } from './growth'

const props = defineProps<{ mode: 'create' | 'upgrade' | 'prepare'; names: string[]; selected: string[] }>()
const emit = defineEmits<{ pick: [name: string] }>()
const { sources, visible, toggle } = useSpellSources(() => props.names.map(name => ({
  name,
  label: props.mode === 'prepare' ? spellLabel(name) : undefined,
  level: spellsByName.get(name)?.level ?? -1,
  sourceTitle: bookTitle(bookOf('法术', name)),
  chosen: props.selected.includes(name),
})))
</script>
