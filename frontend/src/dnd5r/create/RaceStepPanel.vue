<template>
  <view class="panel">
    <view class="panel-title">{{ page.title }}</view>
    <BookSection v-for="book in speciesBooks" :key="book.id" :title="book.title" :count="book.rows.length"
      :selected="selectedCount(book.rows, h.species)">
      <view class="race-list">
        <view
          v-for="item in book.rows"
          :key="item.name"
          class="race-card"
          :class="{ 'race-selected': h.species === item.name }"
          @tap="h.species = item.name"
        >
          <view class="race-head">
            <view class="race-name">
              {{ item.name }}
            </view>
            <view class="bg-card-actions">
              <text class="bg-card-detail" @tap.stop="details(item.name, '物种')">详情 ›</text>
              <view v-if="h.species === item.name" class="race-check">✓</view>
            </view>
          </view>
          <view class="race-meta">
            <text class="race-badge">
              <RuleText :text="item.sizes.join('或')" />
            </text>
            <RuleText class="race-speed" :text="`速度 ${item.speed} 尺`" />
          </view>
          <view class="race-desc">
            {{ guide(item.name, '物种')?.brief }}
          </view>
          <view v-if="item.traits.length" class="feature-list race-features">
            <view v-for="trait in item.traits" :key="trait" class="feature">
              <text class="feature-dot">◆</text>
              <RuleText class="feature-text" :text="trait" :kind="'物种特性/' + item.name" />
            </view>
          </view>
        </view>
      </view>
    </BookSection>
    <ChoiceGroup v-for="group in groups" :key="group.title" :group="group" />
  </view>
</template>
<script setup lang="ts">
import BookSection from './BookSection.vue'
import ChoiceGroup from './ChoiceGroup.vue'
import RuleText from '../RuleText.vue'
import { guide } from '../guide'
import { speciesBooks, selectedCount, details, useCreation } from './useCreation'
const { h, page, groups } = useCreation()
</script>
