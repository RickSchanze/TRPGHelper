<template>
  <view class="feature-block">
    <view class="bg-block-title">{{ group.title }} · 已选 {{ group.selected.length }} / {{ group.count }}</view>
    <view v-if="hint" class="muted option-hint">{{ hint }}</view>
    <input v-if="group.options.length > 12" v-model="query" class="desc-input" placeholder="输入名称筛选" />
    <view v-if="!group.options.length" class="muted">请先完成上面的选择。</view>
    <view v-else-if="!sections.length" class="muted">没有匹配项，请清空搜索。</view>
    <BookSection v-for="section in sections" :key="section.id" :title="section.title"
      :count="section.items.length" :selected="section.selected">
      <view v-if="spells" class="spell-list">
        <view v-for="row in section.items" :key="row.name" class="spell-card"
          :class="{ 'spell-card-on': group.selected.includes(row.name) }" @tap="pick(group, row.name)">
          <view class="spell-title-row">
            <text class="spell-name">{{ row.name }}</text>
            <button class="choice-details" @tap.stop="details(row.name, '法术')">详情 ›</button>
          </view>
          <view class="spell-meta muted">{{ guide(row.name, '法术')?.meta }}</view>
          <text class="spell-desc muted">{{ guide(row.name, '法术')?.brief }}</text>
        </view>
      </view>
      <view v-else class="skill-grid">
        <view v-for="row in section.items" :key="row.name" class="skill-chip feature-option"
          :class="{ 'skill-chosen': group.selected.includes(row.name) }" @tap="pick(group, row.name)">
          <text>{{ row.name }}</text>
          <text v-if="skillKeys[row.name]" class="skill-ability muted">{{ labels[skillKeys[row.name]] }}</text>
          <button v-if="guide(row.name, group.title)" class="choice-details"
            @tap.stop="details(row.name, group.title)">详情 ›</button>
        </view>
      </view>
    </BookSection>
    <view v-if="group.selected.length" class="muted option-count">已选　{{ group.selected.join('、') }}</view>
  </view>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import BookSection from './BookSection.vue'
import { details, useCreation } from './useCreation'
import { grouped } from '../books'
import { guide } from '../guide'
import { groupHints } from '../guidance'
import { labels, skillKeys, type Group } from '../rules'
const props = defineProps<{ group: Group }>()
const { pick } = useCreation()
const query = ref('')
const hint = computed(() => groupHints[props.group.title])
const spells = computed(() => props.group.title !== '已准备' && props.group.options.length > 0 &&
  props.group.options.every(name => guide(name, props.group.title)?.key.startsWith('5R/法术/')))
const sections = computed(() => {
  const { options, title, selected } = props.group
  return grouped(title, options.filter(name => name.includes(query.value.trim())).map(name => ({ name })), selected)
})
</script>
