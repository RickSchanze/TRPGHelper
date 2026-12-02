<template>
        <view class="panel">
          <view class="panel-title">
            <KeywordText :text="currentStep?.title || '选择职业'" />
          </view>

          <view v-if="classesLoading" class="muted">正在加载职业…</view>
          <view v-else-if="classesError" class="load-error" @tap="loadClasses">
            <text class="muted">职业加载失败，点这里重试</text>
          </view>

          <view v-else class="class-list">
            <view
              v-for="item in classes"
              :key="item.code"
              class="class-card"
              :class="{ 'class-selected': draft.classCode === item.code }"
              @tap="pickClass(item)"
            >
              <view class="class-cover-wrap">
                <image
                  v-if="coverFor(item) && !failedCovers[item.code]"
                  class="class-cover"
                  :src="coverFor(item)"
                  mode="aspectFit"
                  @error="failedCovers[item.code] = true"
                />
                <view
                  v-else
                  class="class-cover class-cover-fallback"
                  :style="{ backgroundColor: item.accent || DEFAULT_ACCENT }"
                >
                  <text>{{ item.name.slice(0, 1) }}</text>
                </view>
              </view>

              <view class="class-body">
                <view class="class-head">
                  <view class="class-name">
                    <KeywordText :text="item.name" />
                  </view>
                  <view class="class-detail" @tap.stop="openDetail(item)">详情 ›</view>
                </view>
                <view class="class-sub">
                  <text>生命骰 </text>
                  <KeywordText :text="item.hitDie" />
                  <text> · 主要属性 </text>
                  <KeywordText :text="item.primaryAbility" />
                </view>
                <view class="class-desc">
                  <KeywordText :text="item.description" />
                </view>
                <view class="feature-list">
                  <view v-for="feature in item.features" :key="feature" class="feature">
                    <text class="feature-dot">◆</text>
                    <KeywordText class="feature-text" :text="feature" />
                  </view>
                </view>
              </view>

              <view v-if="draft.classCode === item.code" class="class-ribbon">已选择</view>
            </view>
          </view>
        </view>

        <!-- 子职步骤：卡片式，必须配图（1 级不需要选子职的职业允许跳过） -->
</template>

<script setup lang="ts">
import { inject } from 'vue'
import KeywordText from '../../KeywordText/KeywordText.vue'

// 状态与处理函数都来自 create.vue（provide/inject），这里只做展示
const wizard = inject<Record<string, any>>('createWizard')
if (!wizard) {
  throw new Error('createWizard 上下文缺失')
}

const {
  DEFAULT_ACCENT,
  classes,
  classesError,
  classesLoading,
  coverFor,
  currentStep,
  draft,
  failedCovers,
  loadClasses,
  openDetail,
  pickClass
} = wizard
</script>
