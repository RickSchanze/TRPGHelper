<template>
        <view class="panel">
          <view class="panel-title"><KeywordText :text="currentStep?.title || '技能与特性'" /></view>
          <view v-if="isUpgrade" class="muted option-hint">
            升级不重选技能与 1 级职业特性，全部沿用原卡；法术会保留原卡已有的，新法术按等级补。
          </view>
          <view class="muted option-hint">
            <KeywordText :text="skillHintText" />
          </view>
          <view v-if="!skillCatalog.length" class="muted">正在加载技能…</view>
          <view v-else class="skill-grid">
            <view
              v-for="row in skillRows"
              :key="row.id"
              class="skill-chip"
              :class="{
                'skill-granted': row.granted,
                'skill-chosen': row.chosen,
                'skill-locked': isUpgrade || (!row.granted && !row.selectable),
              }"
              @tap="pickSkill(row.name)"
            >
              <KeywordText :text="'[' + row.name + ']'" />
              <KeywordText class="skill-ability muted" :text="'[' + row.ability + ']'" />
            </view>
          </view>
          <view class="muted option-count">已选 {{ draft.selectedSkills.length }} / {{ skillPickCount }}</view>

          <view v-if="featureGroups.length" class="feature-block">
            <view class="bg-block-title">
              <KeywordText :text="'[职业特性]'" />
            </view>
            <view v-for="group in featureGroups" :key="group.type" class="feature-group">
              <view class="bg-section-title">
                <KeywordText :text="'[' + group.label + ']'" />
              </view>
              <view class="skill-grid">
                <view
                  v-for="option in group.options"
                  :key="option.name"
                  class="skill-chip"
                  :class="{ 'skill-chosen': draft.featureChoices[group.type] === option.name, 'skill-locked': isUpgrade }"
                  @tap="pickFeature(group.type, option.name)"
                >
                  <KeywordText :text="'[' + option.name + ']'" />
                </view>
              </view>
            </view>
            <view class="muted option-count">每个类别选 1 项</view>
          </view>

          <!-- 升级：原卡已有的法术原样保留，列出来对照，不需要重新选 -->
          <view v-if="isUpgrade && upgradeSpells.length" class="spell-block">
            <view class="bg-block-title">原卡已有法术（升级后原样保留）</view>
            <view class="spell-list">
              <view
                v-for="spell in upgradeSpells"
                :key="spell.name + '-' + spell.level"
                class="spell-card"
              >
                <view class="spell-head">
                  <KeywordText stop class="spell-name" :text="'[' + spell.name + ']'" />
                  <text class="spell-meta muted">
                    {{ spell.level === 0 ? '戏法' : spell.level + ' 环' }}
                    <template v-if="spell.note"> · {{ spell.note }}</template>
                  </text>
                </view>
              </view>
            </view>
          </view>

          <!-- 法术：1 级会施法的职业才出现 -->
          <view v-if="cantripLimit" class="spell-block">
            <view class="bg-block-title">法术</view>
            <view class="muted option-hint">
              <KeywordText :text="spellHintText" />
            </view>
            <view v-if="spellsLoading" class="muted">正在加载法术…</view>
            <view v-else-if="spellsError" class="load-error" @tap="loadSpells">
              <text class="muted">法术加载失败，点这里重试</text>
            </view>
            <template v-else>
              <view class="bg-block-title">戏法 · 选 {{ cantripLimit }} 个</view>
              <view class="skill-grid">
                <view
                  v-for="row in cantripRows"
                  :key="row.name"
                  class="skill-chip"
                  :class="{ 'skill-chosen': row.chosen }"
                  @tap="pickSpell(row.name, 0)"
                >
                  <KeywordText stop :text="'[' + row.name + ']'" />
                </view>
              </view>
              <view class="muted option-count">
                已选 {{ draft.selectedCantrips.length }} / {{ cantripLimit }}
              </view>

              <view class="bg-block-title">1 环法术 · 选 {{ spellLimit }} 个</view>
              <view class="spell-list">
                <view
                  v-for="row in spellRows1"
                  :key="row.name"
                  class="spell-card"
                  :class="{ 'spell-card-on': row.chosen }"
                  @tap="pickSpell(row.name, 1)"
                >
                  <view class="spell-head">
                    <KeywordText stop class="spell-name" :text="'[' + row.name + ']'" />
                    <text class="spell-meta muted">
                        {{ row.school }} · {{ row.castingTime }} · {{ row.range }}
                        <template v-if="row.ritual"> · 仪式</template>
                        <template v-if="row.concentration"> · 专注</template>
                    </text>
                  </view>
                  <KeywordText class="spell-desc muted" :text="row.description" />
                </view>
              </view>
              <view class="muted option-count">
                已选 {{ draft.selectedSpells.length }} / {{ spellLimit }}
              </view>
            </template>
          </view>
        </view>

        <!-- 起始装备 -->
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import KeywordText from '../../KeywordText/KeywordText.vue'

// 状态与处理函数都来自 create.vue（provide/inject），这里只做展示
const wizard = inject<Record<string, any>>('createWizard')
if (!wizard) {
  throw new Error('createWizard 上下文缺失')
}

const {
  cantripLimit,
  cantripRows,
  currentStep,
  draft,
  featureGroups,
  isUpgrade,
  loadSpells,
  pickFeature,
  pickSkill,
  pickSpell,
  skillCatalog,
  skillHintText,
  skillPickCount,
  skillRows,
  spellHintText,
  spellLimit,
  spellRows1,
  spellsError,
  spellsLoading,
  upgradeCard
} = wizard

/** 升级时把原卡已有法术按环阶列出来（戏法在前）。 */
const upgradeSpells = computed<Array<{ name: string; level: number; note?: string | null }>>(() =>
  [...(upgradeCard?.value?.sheet?.spells ?? [])].sort(
    (a, b) => a.level - b.level || a.name.localeCompare(b.name, 'zh-Hans-CN'),
  ),
)
</script>
