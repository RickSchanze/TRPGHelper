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
          <button v-if="findKeyword(row.name)" class="choice-details" @tap.stop="openKeyword(row.name)">详情 ›</button>
        </view>
      </view>
      <view class="muted option-count">已选 {{ draft.selectedSkills.length }} / {{ skillPickCount }}</view>
    </template>

    <view v-if="featureCatalogClass !== draft.classCode" class="load-error" @tap="ensureSkillsData">正在读取职业特性，点此重试</view>
    <view v-if="careerSwapSources.length" class="feature-block">
      <view class="bg-block-title">替换{{ careerSwapRule.label }}（可选）</view>
      <view class="skill-grid">
        <view v-for="name in careerSwapSources" :key="name" class="skill-chip feature-option"
          :class="{ 'skill-chosen': careerSwapFrom === name }" @tap="pickCareerSwapFrom(name)">
          <text>{{ name }}</text>
          <button class="choice-details" @tap.stop="showOldFeature(name)">详情 ›</button>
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

    <view v-if="spellsError"
      class="load-error" @tap="loadSpells">法术加载失败，点此重试</view>

    <view v-if="replaceableSpells.length" class="spell-block">
      <view class="bg-block-title">替换已知法术（可选）</view>
      <view class="muted option-hint">点「详情」查看规则。点法术名选择换出，再点一次可取消。</view>
      <view class="skill-grid known-grid">
        <view v-for="spell in replaceableSpells" :key="spell.name" class="skill-chip feature-option"
          :class="{ 'skill-chosen': replacementFrom === spell.name }" @tap="pickReplacementFrom(spell.name)">
          <view><view class="known-name">{{ spell.name }}</view><view>{{ spellLevelLabel(spell.level) }}</view></view>
          <button class="choice-details" :aria-label="'查看' + spell.name + '详情'" @tap.stop="showKnown(spell)">详情 ›</button>
        </view>
      </view>
      <template v-if="replacementFrom && replacementRows.length">
        <view class="bg-section-title">新法术</view>
        <SpellList :spells="replacementChoices" :caster="draft.className" @pick="pickReplacementTo($event.name)" />
      </template>
    </view>

    <view v-if="cantripLimit || spellLimit || spellAward" class="spell-block">
      <view class="bg-block-title">{{ preparesFromList ? '准备法术' : draft.classCode === 'wizard' ? '法术书' : '新学法术' }}</view>
      <view v-if="preparesFromList && grantRows.length" class="muted option-hint">
        {{ draft.classCode === 'druid' ? '结社法术' : draft.classCode === 'cleric' ? '领域赠予' : '誓言法术' }} · 始终可用，不占名额
        <view class="spell-list">
          <SpellChoiceCard v-for="spell in grantRows" :key="spell.name" :spell="spell" :caster="draft.className" browse />
        </view>
      </view>
      <view v-if="spellsLoading" class="muted">正在读取法术…</view>
      <template v-else-if="!spellsError">
        <view v-if="spellHintText.trim()" class="muted option-hint"><KeywordText :text="spellHintText" /></view>
        <template v-if="cantripLimit">
          <view class="bg-section-title">戏法 · 选 {{ cantripLimit }} 个</view>
          <SpellList :spells="cantripRows" :caster="draft.className" @pick="pickSpell($event.name, 0)" />
          <view class="muted option-count">已选 {{ draft.selectedCantrips.length }} / {{ cantripLimit }}</view>
        </template>

        <template v-if="spellLimit">
          <view v-for="group in spellGroups" :key="group.level">
            <view class="bg-section-title">{{ spellLevelLabel(group.level) }}</view>
            <SpellList :spells="group.spells" :caster="draft.className" @pick="pickSpell($event.name, $event.level)" />
          </view>
          <view class="muted option-count">已选 {{ draft.selectedSpells.length }} / {{ spellLimit }}</view>
          <view v-if="wizardLimit" class="wizard-preparation">
            <view class="bg-section-title">从法术书准备 · {{ draft.wizardPrepared.length }} / {{ wizardLimit }}</view>
            <view class="muted option-hint">智力调整值 + 法师等级，至少 1 个。长休后可更换。书中的仪式法术无需准备也能以仪式施放。</view>
            <view class="skill-grid known-grid">
              <view v-for="name in draft.selectedSpells" :key="name" class="skill-chip"
                :class="{ 'skill-chosen': draft.wizardPrepared.includes(name) }" @tap="toggleWizardPrepared(name)">
                <text>{{ name }}</text>
                <button class="choice-details" @tap.stop="showKnown({name})">详情 ›</button>
              </view>
            </view>
          </view>
        </template>

        <view v-if="spellAward" class="feature-block">
          <view class="bg-section-title">{{ spellAward.name }} · 选 {{ spellAward.count }} 项</view>
          <view v-if="draft.classCode === 'bard'" class="muted option-hint">
            任意职业的法术或戏法，习得后视为吟游诗人法术。{{ spellAward.name === '额外魔法奥秘' ? '不占已知法术名额。' : '计入已知法术数。' }}
          </view>
          <view v-for="group in awardGroups" :key="group.level" class="award-group">
            <view class="bg-section-title">{{ spellLevelLabel(group.level) }}</view>
            <SpellList :spells="group.spells" :caster="draft.className" @pick="pickAward($event.name)" />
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
import { findKeyword, findSpellKeyword, openKeyword } from '../../../stores/keywords'
import type { ChoiceOption } from '../../../utils/careerChoices'
import KeywordText from '../../KeywordText/KeywordText.vue'
import SpellList from './SpellList.vue'
import SpellChoiceCard from './SpellChoiceCard.vue'
import { inspectClassicSpell } from '../../../utils/inspectClassicSpell'

const wizard = inject<Record<string, any>>('createWizard')
if (!wizard) throw new Error('createWizard 上下文缺失')

const {
  spellAward, awardRows, bonusPicks, pickAward,
  canReplaceSpell, replaceableSpells, spellCatalog, bonusCatalog, replacementRows, replacementFrom, replacementTo,
  pickReplacementFrom, pickReplacementTo, ensureSkillsData, featureCatalogClass,
  cantripLimit, cantripRows, currentStep, draft, featureGroups, isUpgrade,
  loadSpells, pickFeature, pickSkill, pickSpell, skillCatalog, skillHintText, skillPickCount,
  careerSwapRule, careerSwapSources, careerSwapOptions, careerSwapFrom, careerSwapTo,
  pickCareerSwapFrom, pickCareerSwapTo,
  skillRows, wizardLimit, toggleWizardPrepared, grantRows, spellHintText, spellLimit, spellRows1, spellsError, spellsLoading,
} = wizard

const selectableSkills = computed(() => skillRows.value.filter((row: { granted: boolean; selectable: boolean }) =>
  row.selectable && !row.granted))

const preparesFromList = computed(() => ['paladin', 'cleric', 'druid'].includes(draft.value.classCode))
const replacementChoices = computed(() => replacementRows.value.map((spell: SpellOption) => ({
  ...spell, chosen: replacementTo.value === spell.name,
})))

const spellGroups = computed(() => groupByLevel(spellRows1.value))
const awardGroups = computed(() => groupByLevel(awardRows.value.map((spell: SpellOption) => ({
  ...spell, chosen: bonusPicks.value.includes(spell.name),
}))))
function groupByLevel(rows: (SpellOption & { chosen: boolean })[]) {
  const groups = new Map<number, (SpellOption & { chosen: boolean })[]>()
  for (const spell of rows) {
    const group = groups.get(spell.level) ?? []
    group.push(spell)
    groups.set(spell.level, group)
  }
  return Array.from(groups, ([level, spells]) => ({ level, spells })).sort((a, b) => a.level - b.level)
}

function showKnown(spell: {name: string; level?: number}) {
  const match = (s: SpellOption) => s.name === spell.name && (spell.level == null || s.level === spell.level)
  const info = spellCatalog.value.find(match) ?? bonusCatalog.value.find(match)
  if (info) inspectClassicSpell(info, draft.value.className)
  else openKeyword(findSpellKeyword(spell.name)?.key || spell.name)
}
function showOldFeature(name: string) {
  const option = careerSwapRule.value?.options?.find((o: ChoiceOption) => o.name === name)
  if (option) showFeature(option)
  else openKeyword(name)
}
function showFeature(option: ChoiceOption): void {
  if (option.description) {
    openKeyword('职业特性 · ' + option.name, { key: option.name, title: option.name, content: option.description, summary: '' })
  } else {
    openKeyword(option.name)
  }
}
</script>
