<template>
        <view class="panel">
          <view class="attr-head">
            <view class="panel-title attr-head-title">
              <KeywordText :text="currentStep?.title || '决定属性'" />
            </view>
            <button
              v-if="!isUpgrade"
              class="btn attr-roll"
              hover-class="none"
              :disabled="attributeRolling"
              @tap="rollAttributeValues"
            >
              {{ attributeRolling ? '投掷中…' : '投掷' }}
            </button>
          </view>

          <view v-if="!attributeRows.length" class="muted">这个规则书还没配置属性模板。</view>

          <!-- 升级：属性只读；只有职业表标了「属性值提升」的等级才能加值（一项 +2 / 两项各 +1，上限 20） -->
          <template v-else-if="isUpgrade">
            <view v-if="isAsiLevel" class="attr-grid">
              <view
                v-for="row in attributeRows"
                :key="row.key"
                class="attr-card"
                :class="{ 'attr-card-ready': row.final > 0 }"
                @tap="openAttributeSheet(row.key)"
              >
                <view class="attr-card-head">
                  <KeywordText class="attr-name" :text="'[' + row.label + ']'" />
                  <text class="attr-snap-link">来源 ›</text>
                </view>
                <view class="attr-input-wrap">
                  <view class="attr-input attr-input-readonly">{{ row.final }}</view>
                </view>
              </view>
            </view>

            <view v-if="isAsiLevel" class="attr-choice">
              <view class="attr-choice-title">属性值提升（第 {{ upgradeTargetLevel }} 级）</view>


              <view class="attr-choice-row">
                <text class="attr-chip-label">方式</text>
                <view class="attr-chips">
                  <view
                    class="attr-chip"
                    :class="{ 'attr-chip-on': asiMode === 'plus2' }"
                    @tap="setAsiMode('plus2')"
                  >
                    一项 +2
                  </view>
                  <view
                    class="attr-chip"
                    :class="{ 'attr-chip-on': asiMode === 'plus1x2' }"
                    @tap="setAsiMode('plus1x2')"
                  >
                    两项 +1
                  </view>
                  <view v-if="availableFeats.length" class="attr-chip" :class="{ 'attr-chip-on': asiMode === 'feat' }" @tap="setAsiMode('feat')">
                    选择专长
                  </view>
                </view>
              </view>

              <view v-if="asiMode !== 'feat'" class="attr-choice-row">
                <text class="attr-chip-label">{{ asiMode === 'plus2' ? '+2' : '+1' }}</text>
                <view class="attr-chips">
                  <view
                    v-for="row in attributeRows"
                    :key="row.key"
                    class="attr-chip"
                    :class="{
                      'attr-chip-on': asiMode === 'plus2' ? asiPlus2 === row.key : asiPlus1.includes(row.key),
                      'attr-chip-disabled': row.final >= 20,
                    }"
                    @tap="pickAsi(row.key)"
                  >
                    {{ row.label }}
                  </view>
                </view>
              </view>

              <view v-if="asiMode !== 'feat'" class="attr-choice-hint muted">
                已选：{{ asiSummary || '还没有选' }}
                <template v-if="asiMode === 'plus1x2'">（{{ asiPlus1.length }} / 2）</template>
              </view>
              <view v-if="asiMode === 'feat'" class="feature-block">
                <view class="skill-grid">
                  <view v-for="feat in availableFeats" :key="feat.id" class="skill-chip"
                    :class="{ 'skill-chosen': selectedFeat?.id === feat.id }"
                    @tap="pickFeat(feat.id)">
                    <text>{{ feat.name }}</text>
                    <button class="choice-details" @tap.stop="openKeyword(feat.name)">详情 ›</button>
                  </view>
                </view>
                <view v-if="selectedFeat" class="feature-block">
                  <view class="bg-section-title">{{ selectedFeat.name }}</view>
                  <view class="option-hint"><KeywordText auto :text="selectedFeat.description" /></view>
                  <view v-if="featCatalogLoading" class="muted option-hint">正在读取专长法术…</view>
                  <view v-else-if="featCatalogError" class="load-error" @tap="loadFeatSpells">法术加载失败，点此重试</view>
                  <view v-for="group in featChoiceGroups" :key="group.key" class="feature-group">
                    <view class="bg-section-title">{{ group.title }} · 选 {{ group.count }} 项</view>
                    <view class="skill-grid">
                      <view v-for="option in group.options" :key="option.value" class="skill-chip"
                        :class="{ 'skill-chosen': featSelection.choices[group.key]?.includes(option.value) }"
                        @tap="pickFeatOption(group.key, option.value)">
                        {{ option.label }}
                        <button v-if="findKeyword(option.value) || findKeyword(option.label)" class="choice-details"
                          @tap.stop="openKeyword(findKeyword(option.value) ? option.value : option.label)">详情 ›</button>
                      </view>
                    </view>
                  </view>
                </view>
              </view>
            </view>

            <!-- 每级都有生命值提升：固定值、投自己职业的生命骰，或手填骰值 -->
            <view class="attr-choice">
              <view class="attr-choice-title">生命值提升</view>
              <view class="attr-choice-hint muted">
                生命骰由职业决定（d{{ hitDieSides }}）。固定值取平均向上取整；也可以投自己的生命骰，
                投出来的数还能改，或直接填 1–{{ hitDieSides }}。
              </view>
              <view class="attr-choice-row">
                <text class="attr-chip-label">方式</text>
                <view class="attr-chips">
                  <view
                    class="attr-chip"
                    :class="{ 'attr-chip-on': hpMode === 'fixed' }"
                    @tap="setHpMode('fixed')"
                  >
                    固定 +{{ hpFixedGain }}
                  </view>
                  <view
                    class="attr-chip"
                    :class="{ 'attr-chip-on': hpMode === 'custom' }"
                    @tap="setHpMode('custom')"
                  >
                    自定（投掷 / 手填）
                  </view>
                </view>
              </view>
              <view v-if="hpMode === 'custom'" class="attr-choice-row">
                <text class="attr-chip-label">骰值</text>
                <view class="attr-chips attr-hp-row">
                  <input
                    class="attr-hp-input"
                    type="number"
                    :value="hpDieInput"
                    :placeholder="'1–' + hitDieSides"
                    @input="setHpDieInput(inputValue($event))"
                  />
                  <view class="attr-chip" @tap="rollHitDie">投掷 d{{ hitDieSides }}</view>
                </view>
              </view>
              <view class="attr-choice-hint muted">
                <template v-if="hpPending">先填一个 1–{{ hitDieSides }} 的数，或点「投掷」。</template>
                <template v-else>
                  当前生命上限 {{ currentHitPoints }} → 升级后 {{ nextHitPoints }}（本级 +{{ hpGain }}：{{ hpBreakdown }}）
                </template>
              </view>
            </view>
          </template>

          <template v-else>
            <view v-if="limitStartingScores" class="attr-choice-hint muted">一级每项初始属性最高 18（4d6 取最高三骰），计入种族和亚种加值后最高 20。</view>
            <view class="attr-grid">
              <view
                v-for="row in attributeRows"
                :key="row.key"
                class="attr-card"
                :class="{ 'attr-card-ready': row.base > 0 && !row.limitError }"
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
                    @input="setAttributeValue(row.key, inputValue($event))"
                  />
                </view>
                <text v-if="row.limitError" class="attr-limit-error" role="alert">{{ row.limitError }}</text>
              </view>
            </view>

            <view v-if="attributeError" class="load-error" @tap="rollAttributeValues">
              <text class="muted">投掷失败，点这里重试</text>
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
import { inputValue } from '../../../utils/inputValue'
import { inject } from 'vue'
import KeywordText from '../../KeywordText/KeywordText.vue'
import { openKeyword,findKeyword } from '../../../stores/keywords'

// 状态与处理函数都来自 create.vue（provide/inject），这里只做展示
const wizard = inject<Record<string, any>>('createWizard')
if (!wizard) {
  throw new Error('createWizard 上下文缺失')
}

const {
  asiMode,
  asiPlus1,
  asiPlus2,
  asiSummary,
  attributeError,
  attributeRolling,
  attributeRows,
  limitStartingScores,
  attributeSnapshot,
  chosenRaceChoices,
  currentHitPoints,
  currentStep,
  draft,
  hasFilledAttributes,
  hitDieSides,
  housePlus1,
  housePlus2,
  hpBreakdown,
  hpDieInput,
  hpFixedGain,
  hpGain,
  hpMode,
  hpPending,
  isAsiLevel,
  featSelection,
  availableFeats,
  selectedFeat,
  featChoiceGroups,
  featCatalogLoading,
  featCatalogError,
  pickFeat,
  pickFeatOption,
  loadFeatSpells,
  isUpgrade,
  nextHitPoints,
  openAttributeSheet,
  openStatSheet,
  pickAsi,
  pickHouseBonus,
  raceChoice,
  raceChoiceLabel,
  raceOption,
  rollAttributeValues,
  rollHitDie,
  setAsiMode,
  setAttributeValue,
  setHpDieInput,
  setHpMode,
  toggleRaceChoice,
  upgradeTargetLevel
} = wizard
</script>
