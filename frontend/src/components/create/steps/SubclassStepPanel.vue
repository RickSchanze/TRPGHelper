<template>
        <view class="panel">
          <view class="panel-title">
            <KeywordText :text="currentStep?.title || '选择子职'" />
          </view>
          <view v-if="devMode && !subclassRequired && draft.classCode" class="muted step-hint">
            开发者模式：「{{ draft.className }}」要到 {{ subclassLevel }} 级才获得子职，正式车卡时不会出现这一步，这里只是预览。
          </view>

          <view v-if="subclassesLoading" class="muted">正在加载子职…</view>
          <view v-else-if="subclassesError" class="load-error" @tap="loadSubclasses">
            <text class="muted">子职加载失败，点这里重试</text>
          </view>
          <view v-else-if="!draft.classCode" class="muted">先回上一步选好职业。</view>
          <view v-else-if="!subclasses.length" class="muted subclass-empty">
            「{{ draft.className }}」的子职还在整理中，这一步先跳过，直接点「下一步」。
          </view>

          <view v-else class="subclass-list">
            <view
              v-for="item in subclasses"
              :key="item.code"
              class="subclass-card"
              :class="{ 'subclass-selected': draft.subclassCode === item.code }"
              @tap="pickSubclass(item)"
            >
              <view class="subclass-cover-wrap">
                <image
                  v-if="subclassCover(item) && !failedSubclassCovers[item.code]"
                  class="subclass-cover"
                  :src="subclassCover(item)"
                  mode="aspectFill"
                  @error="failedSubclassCovers[item.code] = true"
                />
                <view
                  v-else
                  class="subclass-cover subclass-cover-fallback"
                  :style="{ backgroundColor: item.accent || DEFAULT_ACCENT }"
                >
                  <text>{{ item.name.slice(0, 1) }}</text>
                </view>
              </view>

              <view class="subclass-body">
                <view class="subclass-name">
                  <KeywordText :text="item.name" />
                </view>
                <view class="subclass-desc">
                  <KeywordText :text="item.description" />
                </view>
                <view class="feature-list subclass-features">
                  <view v-for="feature in item.features" :key="feature" class="feature">
                    <text class="feature-dot">◆</text>
                    <KeywordText class="feature-text" :text="feature" />
                  </view>
                </view>
              </view>

              <view v-if="draft.subclassCode === item.code" class="class-ribbon">已选择</view>
            </view>
          </view>
        </view>

        <!-- 种族步骤：核心种族卡片 -->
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
  currentStep,
  devMode,
  draft,
  failedSubclassCovers,
  loadSubclasses,
  pickSubclass,
  subclassCover,
  subclassLevel,
  subclassRequired,
  subclasses,
  subclassesError,
  subclassesLoading
} = wizard
</script>
