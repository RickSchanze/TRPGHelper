<template>
  <view class="feature-block">
    <view class="bg-block-title">{{ group.title }} · 已选 {{ group.selected.length }} / {{ group.count }}</view>
    <view v-if="hint" class="muted option-hint">{{ hint }}</view>
    <input v-if="group.options.length > 12" v-model="query" class="desc-input" :placeholder="spells ? '按名称或仪式筛选' : '输入名称筛选'" />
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
      <view v-else class="skill-grid explained-options">
        <view v-for="row in section.items" :key="row.name" class="skill-chip feature-option"
          :class="{ 'skill-chosen': group.selected.includes(row.name) }" @tap="pick(group, row.name)">
          <view class="option-copy">
            <text>{{ row.name }}</text>
            <text v-if="skillKeys[row.name]" class="skill-ability"> · {{ labels[skillKeys[row.name]] }}</text>
            <view class="option-use">{{ guide(row.name, group.title)?.brief }}</view>
          </view>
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
import { grouped, isRitual } from '../books'
import { guide } from '../guide'
import { groupHints } from '../guidance'
import { labels, skillKeys, type Group } from '../rules'
const props = defineProps<{ group: Group }>()
const { pick } = useCreation()
const query = ref('')
const hint = computed(() => {
  const title = props.group.title
  if (title.endsWith('施法属性')) return '这项能力的法术攻击和豁免难度由所选属性决定。优先考虑调整值较高的一项。'
  if (title.endsWith('一环')) return '长休后可以免费施展一次，也可以使用法术位施展。'
  if (title.includes('戏法')) return groupHints[title] || groupHints.职业戏法
  if (title.includes(' · 法术')) return '从这项专长提供的法表中选择法术。'
  return groupHints[title]
})
const spells = computed(() => props.group.options.length > 0 &&
  props.group.options.every(name => guide(name, props.group.title)?.key.startsWith('5R/法术/')))
const sections = computed(() => {
  const { options, title, selected } = props.group
  return grouped(title, options.filter(name => (name + (spells.value && isRitual(name) ? ' 仪式' : '')).includes(query.value.trim())).map(name => ({ name })), selected)
})
</script>
<style scoped>
.explained-options .skill-chip {
  width: 100%;
  box-sizing: border-box;
  border-radius: 14rpx;
  align-items: center;
  justify-content: space-between;
}
.option-copy { flex: 1; min-width: 0; font-weight: 600; }
.option-use { font-weight: normal; line-height: 1.5; margin-top: 4rpx; }
@media (min-width: 700px) {
  .explained-options .skill-chip { width: calc(50% - 8rpx); }
}
</style>
