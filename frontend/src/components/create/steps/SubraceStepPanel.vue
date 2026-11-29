<template>
        <view class="panel">
          <view class="panel-title">
            <KeywordText :text="currentStep?.title || '选择亚种'" />
          </view>

          <view v-if="subracesLoading" class="muted">正在加载亚种…</view>
          <view v-else-if="subracesError" class="load-error" @tap="loadSubraces">
            <text class="muted">亚种加载失败，点这里重试</text>
          </view>
          <view v-else-if="!draft.raceCode" class="muted">先回上一步选好种族。</view>
          <view v-else-if="!subraces.length" class="muted subrace-empty">
            「{{ draft.raceName }}」没有可选的亚种，这一步可以直接点「下一步」。
          </view>

          <view v-else class="subrace-list">
            <view
              v-for="item in subraces"
              :key="item.code"
              class="subrace-card"
              :class="{ 'subrace-selected': draft.subraceCode === item.code }"
              @tap="pickSubrace(item)"
            >
              <view class="race-head">
                <view class="race-name">
                  <KeywordText :text="item.name" />
                </view>
                <view v-if="draft.subraceCode === item.code" class="race-check">✓</view>
              </view>
              <view class="race-desc">
                <KeywordText :text="item.description" />
              </view>
              <view v-if="item.traits.length" class="feature-list race-features">
                <view v-for="trait in item.traits" :key="trait" class="feature">
                  <text class="feature-dot">◆</text>
                  <KeywordText class="feature-text" :text="trait" />
                </view>
              </view>
            </view>
          </view>
        </view>

        <!-- 决定背景：第一个是阵营（九宫格），后面再加背景本身 -->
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
  currentStep,
  draft,
  loadSubraces,
  pickSubrace,
  subraces,
  subracesError,
  subracesLoading
} = wizard
</script>
