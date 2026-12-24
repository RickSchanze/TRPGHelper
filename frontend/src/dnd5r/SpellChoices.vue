<template>
  <view>
    <BookSection v-for="section in sections" :key="section.id" :title="section.title"
      :count="section.items.length" :selected="section.selected">
      <view v-if="mode === 'create'" class="spell-list">
        <view v-for="row in section.items" :key="row.name" class="spell-card"
          :class="{ 'spell-card-on': selected.includes(row.name) }" @tap="emit('pick', row.name)">
          <view class="spell-title-row">
            <text class="spell-name">{{ row.name }}</text>
            <button class="choice-details" @tap.stop="details(row.name, '法术')">详情 ›</button>
          </view>
          <view class="spell-meta muted">{{ guide(row.name, '法术')?.meta }}</view>
          <text class="spell-desc muted">{{ guide(row.name, '法术')?.brief }}</text>
        </view>
      </view>
      <view v-else :class="mode === 'prepare' ? 'r5-choice-grid' : 'spell-grid'">
        <ChoiceCard v-for="row in section.items" :key="row.name" :role="section.id ? 'entry' : mode === 'prepare' ? 'option' : 'pick'"
          kind="法术" :item="row" :selected="selected.includes(row.name)" @pick="emit('pick', $event)" />
      </view>
    </BookSection>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import BookSection from './create/BookSection.vue'
import { grouped } from './books'
import ChoiceCard from './ChoiceCard.vue'
import { details } from './create/useCreation'
import { guide } from './guide'
import { spellLabel } from './growth'

const props = defineProps<{ mode: 'create' | 'upgrade' | 'prepare'; names: string[]; selected: string[] }>()
const emit = defineEmits<{ pick: [name: string] }>()
const sections = computed(() => grouped('法术', props.names.map(name => ({
  name, label: props.mode === 'prepare' ? spellLabel(name) : undefined,
})), props.selected))
</script>
