<template>
  <view>
    <template v-if="group.options.length > 12">
      <input class="filter" v-model="search" :placeholder="spells ? '按名称、环阶或仪式筛选' : '输入名称筛选'" />
      <view v-if="group.selected.length" class="hint">已选　<template v-for="(name,i) in group.selected" :key="name">{{ i ? '、' : '' }}<RuleText :text="name" :kind="group.title" /></template></view>
    </template>
    <BookSection v-for="section in sections" :key="section.id" :title="section.title"
      :count="section.items.length" :selected="section.selected">
      <view :class="spells || group.title === '超魔法' ? 'spell-grid' : 'r5-choice-grid'">
        <ChoiceCard
          v-for="option in section.items"
          :key="option.name"
          :role="section.id ? 'entry' : 'pick'"
          :kind="group.title"
          :item="option"
          :selected="group.selected.includes(option.name)"
          @pick="emit('pick', group, $event)"
        />
      </view>
    </BookSection>
    <view v-if="!sections.length" class="hint">
      {{ group.options.length ? '没有匹配项，试试清空搜索。' : '请先完成上方选择。' }}
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import ChoiceCard from './ChoiceCard.vue'
import RuleText from './RuleText.vue'
import BookSection from './create/BookSection.vue'
import { books, grouped, isRitual, type Choice } from './books'
import { spellLabel, type Selection } from './growth'
import { guide } from './guide'

const props = defineProps<{ group: Selection; locked?: Choice[] }>()
const emit = defineEmits<{ (e: 'pick', group: Selection, name: string): void }>()
const search = ref('')
const spells = computed(() => props.group.options.length > 0 &&
  props.group.options.every((name) => guide(name, props.group.title)?.key.startsWith('5R/法术/')))
const sections = computed(() => {
  const { title, options, selected } = props.group
  const query = search.value.trim()
  const items: Choice[] = options.map((name) => ({
    name,
    hint: title === '专长' ? books.feats.find((f) => f.name === name)?.benefits.join('、') : '',
  }))
  const matches = items.concat(props.locked || []).filter((item) =>
    (spells.value ? spellLabel(item.name) + (isRitual(item.name) ? ' 仪式' : '') : item.name).includes(query)
  )
  return grouped(title, matches, selected)
})
</script>

<style scoped>
.filter {
  border: 2rpx solid #dcccb5;
  border-radius: 14rpx;
  padding: 16rpx 20rpx;
  background: #fffaf1;
  margin-bottom: 14rpx;
}
.hint {
  color: #735d4c;
  font-size: 24rpx;
  margin: 10rpx 0;
}
</style>
