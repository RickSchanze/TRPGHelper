<template>
  <view class="panel">
    <view class="panel-title">{{ page.title }}</view>
    <BookSection v-for="book in classBooks" :key="book.id" :title="book.title" :count="book.rows.length"
      :selected="selectedCount(book.rows, h.job)">
      <view class="class-list">
        <view
          v-for="item in book.rows"
          :key="item.name"
          class="class-card"
          :class="{ 'class-selected': h.job === item.name }"
          @tap="pickClass(item.name)"
        >
          <view class="class-cover-wrap">
            <image class="class-cover" :src="guide(item.name, '职业')?.imageUrl" mode="aspectFit" lazy-load />
          </view>
          <view class="class-body">
            <view class="class-head">
              <view class="class-name">
                {{ item.name }}
              </view>
              <view class="class-detail" @tap.stop="details(item.name, '职业')">详情 ›</view>
            </view>
            <view class="class-sub">
              <text>生命骰 </text>
              <RuleText :text="'d' + item.hd" />
              <text> · 主要属性 </text>
              <RuleText :text="primary(item)" />
            </view>
            <view class="class-desc">
              {{ jobHint[item.name] }}
            </view>
            <view class="feature-list">
              <view v-for="feature in item.features" :key="feature" class="feature">
                <text class="feature-dot">◆</text>
                <RuleText class="feature-text" :text="feature" :kind="'特性/' + item.name" />
              </view>
            </view>
          </view>

          <view v-if="h.job === item.name" class="class-ribbon">已选择</view>
        </view>
      </view>
    </BookSection>
  </view>
</template>
<script setup lang="ts">
import BookSection from './BookSection.vue'
import RuleText from '../RuleText.vue'
import { classBooks, details, selectedCount, useCreation } from './useCreation'
import { guide } from '../guide'
import { labels, type classes } from '../rules'
import { jobHint } from '../guidance'
const { h, page, model } = useCreation()
function primary(item: typeof classes[number]) {
  return item.primary.map(key => labels[key]).join(item.name === '战士' ? ' / ' : ' + ')
}
function pickClass(name: string) {
  if (h.value.job === name) return
  const drafts = (h.value.jobPicks ??= {})
  const old = h.value.job
  const stash: Record<string, string[]> = {}
  for (const g of model.value.groups)
    if ((g.step === 'revisedDetails' && g.title !== '人类起源专长') || g.step === 'revisedGear') {
      if (h.value.picks[g.title]) stash[g.title] = h.value.picks[g.title]
      delete h.value.picks[g.title]
    }
  if (old) drafts[old] = stash
  h.value.job = name
  Object.assign(h.value.picks, drafts[name] || {})
}
</script>
