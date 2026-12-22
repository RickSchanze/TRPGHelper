<template>
  <view class="panel">
    <view class="panel-title">{{ h.species }} · {{ page.title }}</view>
    <view class="muted option-hint">{{ lineageIntro[h.species] }}</view>
    <view v-if="h.species === '龙裔'" class="race-desc">
      <RuleText text="每次使用吐息武器时，可选 15 尺锥形或长 30 尺、宽 5 尺的线形。" />
    </view>
    <view v-for="group in groups" :key="group.title" class="subrace-list">
      <view
        v-for="name in group.options"
        :key="name"
        class="subrace-card"
        :class="{ 'subrace-selected': group.selected[0] === name }"
        @tap="pick(group, name)"
      >
        <view class="race-head">
          <view class="race-name">
            {{ name }}
          </view>
          <view class="bg-card-actions">
            <text class="bg-card-detail" @tap.stop="details(name, '血系')">详情 ›</text>
            <view v-if="group.selected[0] === name" class="race-check">✓</view>
          </view>
        </view>
        <view class="race-desc">
          {{ guide(name, '血系')?.brief }}
        </view>
        <view class="race-desc lineage-effect">
          <RuleText :text="guide(name, '血系')?.meta" />
        </view>
      </view>
    </view>
  </view>
</template>
<script setup lang="ts">
import RuleText from '../RuleText.vue'
import { guide } from '../guide'
import { lineageIntro } from '../lineageGuide'
import { details, useCreation } from './useCreation'
const { h, page, groups, pick } = useCreation()
</script>
<style scoped>
.lineage-effect { font-weight: 600; color: #804322; }
</style>
