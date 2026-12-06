<template>
        <view class="panel">
          <view class="panel-title">
            <KeywordText :text="currentStep?.title || '选择种族'" />
          </view>

          <view
            class="race-house-rule"
            :class="{ 'race-house-rule-on': draft.houseRuleAbilityScores }"
            @tap="toggleHouseRule"
          >
            <view class="house-rule-body">
              <view class="house-rule-title">房规 · 种族加值任选两项 +2 / +1</view>
              <view class="house-rule-hint muted">
                开启后不采用各族的固定属性加值，所有种族都改为自选两项属性分别 +2 / +1。
              </view>
            </view>
            <view class="house-rule-switch" :class="{ on: draft.houseRuleAbilityScores }">
              <view class="house-rule-knob" />
            </view>
          </view>

          <view v-if="racesLoading" class="muted">正在加载种族…</view>
          <view v-else-if="racesError" class="load-error" @tap="loadRaces">
            <text class="muted">种族加载失败，点这里重试</text>
          </view>
          <view v-else-if="!races.length" class="muted race-empty">
            这个规则书还没配置种族，这一步可以先跳过，直接点「下一步」。
          </view>

          <view v-else class="race-list">
            <view
              v-for="item in races"
              :key="item.code"
              class="race-card"
              :class="{ 'race-selected': draft.raceCode === item.code }"
              @tap="pickRace(item)"
            >
              <view class="race-head">
                <view class="race-name">
                  <KeywordText :text="item.name" />
                </view>
                <view v-if="draft.raceCode === item.code" class="race-check">✓</view>
              </view>
              <view class="race-meta">
                <text v-if="abilityText(item)" class="race-badge">
                  <KeywordText :text="abilityText(item)" />
                </text>
                <KeywordText class="race-speed" :text="`[速度] ${item.speed} 尺`" />
              </view>
              <view class="race-desc">
                <KeywordText :text="item.description" />
              </view>
              <view v-if="visibleTraits(item).length" class="feature-list race-features">
                <view v-for="trait in visibleTraits(item)" :key="trait" class="feature">
                  <text class="feature-dot">◆</text>
                  <KeywordText class="feature-text" :text="trait" />
                </view>
              </view>
            </view>
          </view>
        </view>

        <!-- 亚种步骤：按种族过滤，没有亚种的种族可跳过 -->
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
  abilityText,
  currentStep,
  draft,
  loadRaces,
  pickRace,
  races,
  racesError,
  racesLoading,
  toggleHouseRule,
  visibleTraits
} = wizard
</script>
