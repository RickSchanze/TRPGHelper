<template>
        <view class="panel">
          <view class="attr-head">
            <view class="panel-title attr-head-title">
              <KeywordText :text="currentStep?.title || '决定属性'" />
            </view>
            <button
              class="btn attr-roll"
              hover-class="btn-pressed"
              hover-stay-time="80"
              :disabled="attributeRolling"
              @tap="rollAttributeValues"
            >
              {{ attributeRolling ? '投掷中…' : '投掷' }}
            </button>
          </view>

          <view v-if="!attributeRows.length" class="muted">这个规则书还没配置属性模板。</view>

          <template v-else>
            <view v-if="attributeRolling" class="muted attr-rolling">正在投掷…</view>
            <view v-else-if="attributeError" class="load-error" @tap="rollAttributeValues">
              <text class="muted">投掷失败，点这里重试</text>
            </view>

            <view class="attr-grid">
              <view
                v-for="row in attributeRows"
                :key="row.key"
                class="attr-card"
                :class="{ 'attr-card-ready': row.base > 0 }"
              >
                <view class="attr-card-head">
                  <KeywordText class="attr-name" :text="'[' + row.label + ']'" />
                </view>
                <view class="attr-input-wrap">
                  <input
                    class="attr-input"
                    type="number"
                    :value="row.base > 0 ? String(row.base) : ''"
                    placeholder="—"
                    placeholder-style="color:#c9bca8"
                    @input="setAttributeValue(row.key, $event.detail.value)"
                  />
                </view>
              </view>
            </view>

            <!-- 半精灵这类「任选两项 +1」 -->
            <view v-if="raceChoice" class="attr-choice">
              <view class="attr-choice-title">
                <KeywordText :text="raceOption?.name" />：{{ raceChoiceLabel }}
              </view>
              <view class="attr-choice-hint muted">
                已选 {{ chosenRaceChoices.length }} / {{ raceChoice.count }} 项
              </view>
              <view class="attr-chips">
                <view
                  v-for="row in attributeRows"
                  :key="row.key"
                  class="attr-chip"
                  :class="{ 'attr-chip-on': chosenRaceChoices.includes(row.key) }"
                  @tap="toggleRaceChoice(row.key)"
                >
                  {{ row.label }}
                </view>
              </view>
            </view>

            <!-- 种族加值改为「任意两项 +2 / +1」时，直接在这里选 -->
            <view v-if="draft.houseRuleAbilityScores" class="attr-choice">
              <view class="attr-choice-title">
                <KeywordText :text="raceOption?.name" />：任意两项 +2 / +1
              </view>
              <view class="attr-choice-hint muted">先挑 +2 的那项，再挑 +1 的那项。</view>
              <view class="attr-choice-row">
                <text class="attr-chip-label">+2</text>
                <view class="attr-chips">
                  <view
                    v-for="row in attributeRows"
                    :key="row.key"
                    class="attr-chip"
                    :class="{ 'attr-chip-on': housePlus2 === row.key }"
                    @tap="pickHouseBonus('housePlus2', row.key)"
                  >
                    {{ row.label }}
                  </view>
                </view>
              </view>
              <view class="attr-choice-row">
                <text class="attr-chip-label">+1</text>
                <view class="attr-chips">
                  <view
                    v-for="row in attributeRows"
                    :key="row.key"
                    class="attr-chip"
                    :class="{ 'attr-chip-on': housePlus1 === row.key }"
                    @tap="pickHouseBonus('housePlus1', row.key)"
                  >
                    {{ row.label }}
                  </view>
                </view>
              </view>
            </view>

            <view v-if="hasFilledAttributes" class="attr-final">
              <view class="attr-final-head">
                <view class="attr-final-title">最终属性</view>
                <view class="attr-final-hint muted">初始值 + 种族 / 亚种加值，点任意一项看来源</view>
              </view>
              <view class="attr-final-grid">
                <view
                  v-for="row in attributeRows"
                  :key="row.key"
                  class="attr-final-cell"
                  :class="{ 'attr-final-empty': !row.base }"
                  @tap="openAttributeSheet(row.key)"
                >
                  <view class="attr-final-value">{{ row.base > 0 ? row.final : '—' }}</view>
                  <view class="attr-final-label muted">{{ row.label }}</view>
                </view>
              </view>
            </view>

            <view v-if="isUpgrade" class="upgrade-hint muted">
              升级时属性提升（4/8/12/16/19 级，一项 +2 或两项 +1）直接改上面的初始值即可：最终属性会重算，
              生命值、技能、豁免等按新数值写回原卡。
            </view>

            <view v-if="attributeSnapshot.length && !isUpgrade" class="attr-snapshot">
              <view
                v-for="item in attributeSnapshot"
                :key="item.key"
                class="attr-snap"
                @tap="openStatSheet(item.key)"
              >
                <view class="attr-snap-value">{{ item.value }}</view>
                <view class="attr-snap-label muted">{{ item.label }}</view>
                <view class="attr-snap-link">来源 ›</view>
              </view>
            </view>
          </template>
        </view>

        <!-- 技能与特性 -->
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
  attributeError,
  attributeRolling,
  attributeRows,
  attributeSnapshot,
  chosenRaceChoices,
  currentStep,
  draft,
  hasFilledAttributes,
  housePlus1,
  housePlus2,
  isUpgrade,
  openAttributeSheet,
  openStatSheet,
  pickHouseBonus,
  raceChoice,
  raceChoiceLabel,
  raceOption,
  rollAttributeValues,
  setAttributeValue,
  toggleRaceChoice
} = wizard
</script>
