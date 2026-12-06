<template>
  <view class="panel">
    <view class="panel-title">{{ currentStep?.title || '技能与特性' }}</view>

    <template v-if="!isUpgrade && skillPickCount">
      <view class="muted option-hint"><KeywordText :text="skillHintText" /></view>
      <view v-if="!skillCatalog.length" class="load-error" @tap="ensureSkillsData">正在读取技能，点此重试</view>
      <view v-else class="skill-grid">
        <view v-for="row in selectableSkills" :key="row.id" class="skill-chip"
          :class="{ 'skill-chosen': row.chosen }" @tap="pickSkill(row.name)">
          <text>{{ row.name }}</text>
          <text class="skill-ability muted">{{ row.ability }}</text>
        </view>
      </view>
      <view class="muted option-count">已选 {{ draft.selectedSkills.length }} / {{ skillPickCount }}</view>
    </template>

    <view v-if="featureCatalogClass !== draft.classCode" class="load-error" @tap="ensureSkillsData">正在读取职业特性，点此重试</view>
    <view v-if="careerSwapSources.length" class="feature-block">
      <view class="bg-block-title">替换{{ careerSwapRule.label }}（可选）</view>
      <view class="skill-grid">
        <view v-for="name in careerSwapSources" :key="name" class="skill-chip"
          :class="{ 'skill-chosen': careerSwapFrom === name }" @tap="pickCareerSwapFrom(name)">
          {{ name }}
        </view>
      </view>
      <template v-if="careerSwapFrom">
        <view class="bg-section-title">新选项</view>
        <view class="skill-grid">
          <view v-for="option in careerSwapOptions" :key="option.name" class="skill-chip feature-option"
            :class="{ 'skill-chosen': careerSwapTo === option.name }" @tap="pickCareerSwapTo(option.name)">
            <text>{{ option.name }}</text>
            <button class="choice-details" @tap.stop="showFeature(option)">详情 ›</button>
          </view>
        </view>
      </template>
    </view>

    <view v-for="group in featureGroups" :key="group.type" class="feature-block">
      <view class="bg-block-title">{{ group.label }} · 选 {{ group.count }} 项</view>
      <view class="skill-grid">
        <view v-for="option in group.options" :key="option.name" class="skill-chip feature-option"
          :class="{ 'skill-chosen': group.selected.includes(option.name) }"
          @tap="pickFeature(group.type, option.name)">
          <text>{{ option.name }}</text>
          <button v-if="option.description || findKeyword(option.name)" class="choice-details"
            @tap.stop="showFeature(option)">详情 ›</button>
        </view>
      </view>
      <view class="muted option-count">已选 {{ group.selected.length }} / {{ group.count }}</view>
    </view>

    <view v-if="(canReplaceSpell || cantripLimit || spellLimit || spellAward) && spellsError"
      class="load-error" @tap="loadSpells">法术加载失败，点此重试</view>

    <view v-if="replaceableSpells.length" class="spell-block">
      <view class="bg-block-title">替换已知法术（可选）</view>
      <view class="muted option-hint">先选一项旧法术，再选新法术。再次点旧法术可取消。</view>
      <view class="skill-grid">
        <view v-for="spell in replaceableSpells" :key="spell.name" class="skill-chip"
          :class="{ 'skill-chosen': replacementFrom === spell.name }" @tap="pickReplacementFrom(spell.name)">
          {{ spell.name }} · {{ spellLevelLabel(spell.level) }}
        </view>
      </view>
      <template v-if="replacementFrom && replacementRows.length">
        <view class="bg-section-title">新法术</view>
        <view class="spell-list">
          <SpellChoiceCard v-for="spell in replacementRows" :key="spell.name" :spell="spell"
            :chosen="replacementTo === spell.name" @pick="pickReplacementTo(spell.name)" />
        </view>
      </template>
    </view>

    <view v-if="cantripLimit || spellLimit || spellAward" class="spell-block">
      <view class="bg-block-title">新学法术</view>
      <view v-if="spellsLoading" class="muted">正在读取法术…</view>
      <template v-else-if="!spellsError">
        <view v-if="spellHintText.trim()" class="muted option-hint"><KeywordText :text="spellHintText" /></view>
        <template v-if="cantripLimit">
          <view class="bg-section-title">戏法 · 选 {{ cantripLimit }} 个</view>
          <view class="spell-list">
            <SpellChoiceCard v-for="spell in cantripRows" :key="spell.name" :spell="spell" :chosen="spell.chosen"
              @pick="pickSpell(spell.name, 0)" />
          </view>
          <view class="muted option-count">已选 {{ draft.selectedCantrips.length }} / {{ cantripLimit }}</view>
        </template>

        <template v-if="spellLimit">
          <view v-for="group in spellGroups" :key="group.level">
            <view class="bg-section-title">{{ spellLevelLabel(group.level) }}</view>
            <view class="spell-list">
              <SpellChoiceCard v-for="spell in group.spells" :key="spell.name" :spell="spell" :chosen="spell.chosen"
                @pick="pickSpell(spell.name, spell.level)" />
            </view>
          </view>
          <view class="muted option-count">已选 {{ draft.selectedSpells.length }} / {{ spellLimit }}</view>
        </template>

        <view v-if="spellAward" class="feature-block">
          <view class="bg-section-title">{{ spellAward.name }} · 选 {{ spellAward.count }} 项</view>
          <view class="spell-list">
            <SpellChoiceCard v-for="spell in awardRows" :key="spell.name" :spell="spell"
              :chosen="bonusPicks.includes(spell.name)" @pick="pickAward(spell.name)" />
          </view>
          <view class="muted option-count">已选 {{ bonusPicks.length }} / {{ spellAward.count }}</view>
        </view>
      </template>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import type { SpellOption } from '../../../api/types'
import { spellLevelLabel } from '../../../utils/spellProgression'
import { findKeyword, openKeyword } from '../../../stores/keywords'
import type { ChoiceOption } from '../../../utils/careerChoices'
import KeywordText from '../../KeywordText/KeywordText.vue'
import SpellChoiceCard from './SpellChoiceCard.vue'

const wizard = inject<Record<string, any>>('createWizard')
if (!wizard) throw new Error('createWizard 上下文缺失')

const {
  spellAward, awardRows, bonusPicks, pickAward,
  canReplaceSpell, replaceableSpells, replacementRows, replacementFrom, replacementTo,
  pickReplacementFrom, pickReplacementTo, ensureSkillsData, featureCatalogClass,
  cantripLimit, cantripRows, currentStep, draft, featureGroups, isUpgrade,
  loadSpells, pickFeature, pickSkill, pickSpell, skillCatalog, skillHintText, skillPickCount,
  careerSwapRule, careerSwapSources, careerSwapOptions, careerSwapFrom, careerSwapTo,
  pickCareerSwapFrom, pickCareerSwapTo,
  skillRows, spellHintText, spellLimit, spellRows1, spellsError, spellsLoading,
} = wizard

const selectableSkills = computed(() => skillRows.value.filter((row: { granted: boolean; selectable: boolean }) =>
  row.selectable && !row.granted))

const spellGroups = computed(() => {
  const groups = new Map<number, (SpellOption & { chosen: boolean })[]>()
  for (const spell of spellRows1.value) {
    const group = groups.get(spell.level) ?? []
    group.push(spell)
    groups.set(spell.level, group)
  }
  return Array.from(groups, ([level, spells]) => ({ level, spells })).sort((a, b) => a.level - b.level)
})

function showFeature(option: ChoiceOption): void {
  if (option.description) {
    openKeyword('职业特性 · ' + option.name, { key: option.name, title: option.name, content: option.description, summary: '' })
  } else {
    openKeyword(option.name)
  }
}
</script>
