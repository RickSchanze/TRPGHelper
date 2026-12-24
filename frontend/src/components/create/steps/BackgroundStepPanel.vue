<template>
        <view class="panel">
          <view class="panel-title">
            <KeywordText :text="currentStep?.title || '决定背景'" />
          </view>

          <!-- 阵营 -->
          <view class="bg-block">
            <view class="bg-block-title">阵营</view>
            <view v-if="alignmentsLoading" class="muted">正在加载阵营…</view>
            <view v-else-if="alignmentsError" class="load-error" @tap="loadAlignments">
              <text class="muted">阵营加载失败，点这里重试</text>
            </view>
            <view v-else-if="!alignments.length" class="muted background-empty">
              这个规则书还没配置阵营，这一段可以先跳过。
            </view>
            <view v-else class="background-fields">
              <view
                class="bg-field"
                :class="{ 'bg-field-filled': Boolean(pickedAlignment) }"
                @tap="openAlignmentSheet"
              >
                <view class="bg-field-body">
                  <view class="bg-field-label">阵营</view>
                  <view v-if="pickedAlignment" class="bg-field-value">
                    <image
                      v-if="pickedAlignment.iconUrl && !failedAlignmentIcons[pickedAlignment.code]"
                      class="bg-field-icon"
                      :src="pickedAlignment.iconUrl"
                      mode="aspectFit"
                      @error="markAlignmentIconFailed(pickedAlignment.code)"
                    />
                    <view
                      v-else
                      class="bg-field-icon bg-field-icon-fallback"
                      :style="{ backgroundColor: pickedAlignment.accent || DEFAULT_ACCENT }"
                    >
                      <text>{{ pickedAlignment.name.slice(0, 1) }}</text>
                    </view>
                    <view class="bg-field-name" @tap.stop>
                      <KeywordText :text="'[' + pickedAlignment.name + ']'" />
                    </view>
                  </view>
                  <view v-else class="bg-field-value muted">点这里，从九宫格里挑一个</view>
                </view>
                <text class="bg-field-arrow">›</text>
              </view>
              <view class="muted bg-field-tip">
                点阵营名可以看词条解释；守序 ↔ 混乱是做事的方式，善良 ↔ 邪恶是动机。
              </view>
            </view>
          </view>

          <!-- 背景 -->
          <view class="bg-block">
            <view class="bg-block-title">背景</view>
            <view v-if="!backgroundCatalog.length" class="muted">正在加载背景…</view>
            <view v-else class="bg-cards">
              <view
                v-for="item in backgroundCatalog"
                :key="item.id"
                class="bg-card"
                :class="{ 'bg-card-selected': draft.backgroundCode === item.id }"
                @tap="pickBackground(item)"
              >
                <view class="bg-card-head">
                  <view class="bg-card-name">
                    <KeywordText :text="'[' + item.name + ']'" />
                  </view>
                  <view class="bg-card-actions">
                    <text class="bg-card-detail" @tap.stop="openBackgroundDetail(item)">详情 ›</text>
                    <view v-if="draft.backgroundCode === item.id" class="race-check">✓</view>
                  </view>
                </view>
                <view class="bg-card-desc muted">{{ item.description }}</view>
              </view>

              <view
                class="bg-card bg-card-custom"
                :class="{ 'bg-card-selected': draft.backgroundCode === CUSTOM_BACKGROUND_CODE }"
                @tap="pickBackground({ id: CUSTOM_BACKGROUND_CODE, name: '自定义背景', description: '自己定技能、工具、语言、装备和特性；填多少都按 DM 同意处理。', detail: '', skills: [], tools: '', languageCount: 0, equipment: '', featureName: '', featureText: '' })"
              >
                <view class="bg-card-head">
                  <view class="bg-card-name">自定义背景</view>
                  <view v-if="draft.backgroundCode === CUSTOM_BACKGROUND_CODE" class="race-check">✓</view>
                </view>
                <view class="bg-card-desc muted">自己定技能、工具、语言、装备和特性；填多少都按 DM 同意处理。</view>
              </view>
            </view>

            <view v-if="draft.backgroundCode === CUSTOM_BACKGROUND_CODE" class="custom-bg">
              <view class="desc-field">
                <text class="desc-label muted">名称</text>
                <input
                  class="desc-input"
                  :value="draft.customBackground.name"
                  placeholder="例如：走私船船长"
                  @input="setCustomBackgroundText('name', inputValue($event))"
                />
              </view>
              <view class="desc-field">
                <text class="desc-label muted">描述</text>
                <input
                  class="desc-input"
                  :value="draft.customBackground.description"
                  placeholder="一句话说明"
                  @input="setCustomBackgroundText('description', inputValue($event))"
                />
              </view>
              <view class="desc-field custom-skills">
                <KeywordText class="desc-label muted" :text="'[技能熟练]'" />
                <view class="skill-grid">
                  <view
                    v-for="skill in skillRows"
                    :key="skill.id"
                    class="skill-chip"
                    :class="{ 'skill-chosen': draft.customBackground.skills.includes(skill.name) }"
                    @tap="toggleCustomSkill(skill.name)"
                  >
                    <KeywordText :text="'[' + skill.name + ']'" />
                  </view>
                </view>
              </view>
              <view class="desc-field">
                <text class="desc-label muted">工具</text>
                <input
                  class="desc-input"
                  :value="draft.customBackground.tools"
                  placeholder="例如：盗贼工具、航海工具"
                  @input="setCustomBackgroundText('tools', inputValue($event))"
                />
              </view>
              <view class="desc-field">
                <text class="desc-label muted">额外语言</text>
                <input
                  class="desc-input"
                  type="number"
                  :value="String(draft.customBackground.languageCount)"
                  placeholder="0"
                  @input="setCustomLanguageCount(inputValue($event))"
                />
              </view>
              <view class="desc-field">
                <text class="desc-label muted">装备</text>
                <input
                  class="desc-input"
                  :value="draft.customBackground.equipment"
                  placeholder="例如：匕首、绳索、15 gp"
                  @input="setCustomBackgroundText('equipment', inputValue($event))"
                />
              </view>
              <view class="desc-field">
                <text class="desc-label muted">特性名</text>
                <input
                  class="desc-input"
                  :value="draft.customBackground.featureName"
                  placeholder="例如：船运人脉"
                  @input="setCustomBackgroundText('featureName', inputValue($event))"
                />
              </view>
              <view class="desc-field">
                <text class="desc-label muted">特性说明</text>
                <input
                  class="desc-input"
                  :value="draft.customBackground.featureText"
                  placeholder="这个特性做什么"
                  @input="setCustomBackgroundText('featureText', inputValue($event))"
                />
              </view>
            </view>
          </view>

          <!-- 语言 -->
          <view class="bg-block">
            <view class="bg-block-title">语言</view>
            <view class="muted option-hint">
              种族母语：{{ grantedLanguages.join('、') || '无' }}；背景额外 {{ backgroundOption?.languageCount ?? 0 }} 门，种族额外 {{ raceOption?.languageChoiceCount ?? 0 }} 门。可以留空。
            </view>
            <view v-if="!languageCatalog.length" class="muted">正在加载语言…</view>
            <view v-else class="skill-grid">
              <view
                v-for="row in languageRows"
                :key="row.id"
                class="skill-chip"
                :class="{ 'skill-granted': row.granted, 'skill-chosen': row.chosen }"
                @tap="pickLanguage(row.name)"
              >
                <text>{{ row.name }}</text>
                <text class="skill-ability muted">{{ row.kind }}</text>
                <button class="choice-details" @tap.stop="openKeyword(row.name)">详情 ›</button>
              </view>
            </view>
            <view class="muted option-count">
              已选 {{ draft.selectedLanguages.length }} / 最多 {{ languagePickCount }} 门（可以不选）
            </view>
          </view>

          <!-- 描述角色 -->
          <view class="bg-block">
            <view class="bg-block-title">描述角色</view>
            <view class="desc-field">
              <text class="desc-label muted">名字</text>
              <view v-if="draft.characterName.trim().length > 40" class="load-error">角色名最多 40 个字符</view>
              <view class="desc-name-row">
                <input
                  class="desc-input"
                  maxlength="40"
                  :value="draft.characterName"
                  placeholder="留空则提交时随机"
                  @input="setDraftText('characterName', inputValue($event))"
                />
                <view class="desc-random" @tap="randomCharacterName">随机</view>
              </view>
            </view>
            <view class="desc-field">
              <text class="desc-label muted">性别</text>
              <input
                class="desc-input"
                :value="draft.gender"
                placeholder="男 / 女 / 其他"
                @input="setDraftText('gender', inputValue($event))"
              />
            </view>
            <view class="desc-field">
              <text class="desc-label muted">年龄</text>
              <view v-if="draft.age != null && (draft.age > 9999 || draft.age < 0)" class="load-error">年龄范围为 0 至 9999</view>
              <input
                class="desc-input"
                type="number"
                maxlength="4"
                :value="draft.age != null ? String(draft.age) : ''"
                placeholder="例如 25"
                @input="setDraftAge(inputValue($event))"
              />
            </view>
            <view class="desc-field">
              <text class="desc-label muted">身高</text>
              <input
                class="desc-input"
                :value="draft.height"
                placeholder="例如 5 尺 8 寸"
                @input="setDraftText('height', inputValue($event))"
              />
            </view>
            <view class="desc-field">
              <text class="desc-label muted">体重</text>
              <input
                class="desc-input"
                :value="draft.weight"
                placeholder="例如 150 磅"
                @input="setDraftText('weight', inputValue($event))"
              />
            </view>
            <view class="desc-field">
              <text class="desc-label muted">外貌</text>
              <textarea
                class="desc-textarea"
                :value="draft.appearance"
                placeholder="发色、眼睛、衣着、习惯动作…（可以留空）"
                @input="setDraftText('appearance', inputValue($event))"
              />
            </view>
            <view class="desc-field">
              <text class="desc-label muted">性格特质</text>
              <input
                class="desc-input"
                :value="draft.trait"
                placeholder="一句话性格（可以留空）"
                @input="setDraftText('trait', inputValue($event))"
              />
            </view>
            <view class="desc-field">
              <text class="desc-label muted">理想</text>
              <input
                class="desc-input"
                :value="draft.ideal"
                placeholder="角色相信什么（可以留空）"
                @input="setDraftText('ideal', inputValue($event))"
              />
            </view>
            <view class="desc-field">
              <text class="desc-label muted">牵绊</text>
              <input
                class="desc-input"
                :value="draft.bond"
                placeholder="放不下的人或事（可以留空）"
                @input="setDraftText('bond', inputValue($event))"
              />
            </view>
            <view class="desc-field">
              <text class="desc-label muted">缺点</text>
              <input
                class="desc-input"
                :value="draft.flaw"
                placeholder="弱点或秘密（可以留空）"
                @input="setDraftText('flaw', inputValue($event))"
              />
            </view>
          </view>
        </view>

        <!-- 决定属性：六项数值，点每张卡看「来源」 -->
</template>

<script setup lang="ts">
import { inputValue } from '../../../utils/inputValue'
import { inject } from 'vue'
import KeywordText from '../../KeywordText/KeywordText.vue'
import { openKeyword } from '../../../stores/keywords'

// 状态与处理函数都来自 create.vue（provide/inject），这里只做展示
const wizard = inject<Record<string, any>>('createWizard')
if (!wizard) {
  throw new Error('createWizard 上下文缺失')
}

const {
  CUSTOM_BACKGROUND_CODE,
  DEFAULT_ACCENT,
  alignments,
  alignmentsError,
  alignmentsLoading,
  backgroundCatalog,
  backgroundOption,
  currentStep,
  draft,
  failedAlignmentIcons,
  grantedLanguages,
  languageCatalog,
  languagePickCount,
  languageRows,
  loadAlignments,
  markAlignmentIconFailed,
  openAlignmentSheet,
  openBackgroundDetail,
  pickBackground,
  pickLanguage,
  pickedAlignment,
  raceOption,
  randomCharacterName,
  setCustomBackgroundText,
  setCustomLanguageCount,
  setDraftAge,
  setDraftText,
  skillRows,
  toggleCustomSkill
} = wizard
</script>
