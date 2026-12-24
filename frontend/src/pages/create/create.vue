<template>
  <view class="page wizard-page create-wizard" :class="{ 'wizard-page-docked': flowActive, 'hero-creation': isRevised && flowActive && !isUpgrade }">
    <AppHeader current="create" />

    <view class="hero">
      <view class="hero-en">{{ isUpgrade ? '角色升级' : '前世记忆' }}</view>
      <view class="hero-zh">{{ isUpgrade ? upgradeCard?.name : isCoc && started ? '创建调查员' : '创建角色' }}</view>
    </view>

    <RuleLookup v-if="started || upgradeCard" :system="upgradeCard?.systemCode || draft.systemCode || 'dnd5e'"
      :known="upgradeCard?.sheet.spells" />
    <LevelUp v-if="upgradeCard?.systemCode === 'dnd5r'" :card="upgradeCard" />
    <template v-else>
    <view v-if="saveFailed" class="load-error">本机空间不足，草稿保存失败。请先保留本页。</view>

    <!-- 升级模式：同一套车卡流程，数据从原卡来，最后存回原卡 -->
    <view v-if="started && upgradeCard" class="upgrade-banner">
      <view class="upgrade-banner-head">
        <text class="upgrade-badge">升级模式</text>
        <text class="upgrade-level">Lv.{{ upgradeCard.level }} → Lv.{{ upgradeCard.level + 1 }}</text>
      </view>
      <view v-if="upgradeFeatureTitles.length" class="upgrade-banner-text">本级特性 · <KeywordText :text="upgradeFeatureTitles.map(keywordLabel).join('、')" /></view>
      <button v-for="gain in upgradeResourceGains" :key="gain.key" class="upgrade-resource-link"
        @tap="openKeyword('升级资源 · ' + gain.key, { key: gain.key, title: gain.label, summary: gain.text, content: gain.description })">
        {{ gain.text }}
      </button>
      <view v-if="upgradeChoiceLabels.length" class="upgrade-banner-text">本级选择 · <KeywordText auto :text="upgradeChoiceLabels.join('、')" /></view>
    </view>

    <view v-if="isUpgrade && !started && !systemsError" class="panel" :role="upgradeLoadError ? 'alert' : 'status'">
      <text class="muted">{{ upgradeLoadError || '正在加载升级流程…' }}</text>
      <button v-if="upgradeLoadError" class="btn btn-plain" @tap="init">重试</button>
    </view>

    <!-- 前置条件：选择规则书。它不算车卡流程里的步骤。 -->
    <view v-else-if="!ready" class="panel">
      <view v-if="systemsError" class="load-error" @tap="init">规则书加载失败，点此重试</view>
      <text v-else class="muted">正在读取规则书和草稿…</text>
    </view>
    <view v-else-if="!started" class="panel">
      <view class="panel-title">选择规则书</view>
      <view class="muted rulebook-hint">规则书决定属性模板和素材范围，选完才进入车卡流程，它本身不算一步。</view>

      <view v-if="!systems.length" class="load-error" @tap="init">暂时没有规则书，点此刷新</view>
      <view class="system-grid">
        <view
          v-for="system in systems"
          :key="system.code"
          class="system-card"
          :class="{
            'system-selected': draft.systemCode === system.code,
            'system-locked': !system.available,
          }"
          @tap="pickSystem(system)"
        >
          <view class="system-icon-wrap" :style="{ backgroundColor: system.accent || DEFAULT_ACCENT }">
            <image
              v-if="system.iconUrl && !failedIcons[system.code]"
              class="system-icon"
              :src="system.iconUrl"
              mode="aspectFit"
              @error="markIconFailed(system.code)"
            />
            <text v-else class="system-icon-fallback">{{ system.name.slice(0, 1) }}</text>
          </view>

          <view class="system-info">
            <view class="system-name">
              <KeywordText :text="system.name" />
            </view>
            <view class="system-desc muted">
              <KeywordText :text="system.description" />
            </view>
          </view>

          <text v-if="!system.available" class="system-lock muted">即将开放</text>
          <view v-else-if="draft.systemCode === system.code" class="system-check">✓</view>
        </view>
      </view>

      <view class="rulebook-actions">
        <button
          class="btn"
          hover-class="btn-pressed"
          hover-stay-time="80"
          :disabled="!draft.systemCode || flowLoading"
          @tap="startFlow"
        >
          {{ flowLoading ? '正在加载流程…' : flowError ? '加载失败，重新尝试' : '开始车卡' }}
        </button>
      </view>
    </view>

    <!-- 车卡流程：步骤数量和顺序来自管理台配置 -->
    <template v-else>
      <view v-if="flowLoading" class="panel">
        <text class="muted">正在加载车卡流程…</text>
      </view>

      <view v-else-if="flowError" class="panel load-error" @tap="retryFlow">
        <text class="muted">流程加载失败，点这里重试</text>
      </view>

      <view v-else-if="!steps.length" class="panel">
        <view class="panel-title">这个规则书还没配置车卡流程</view>
        <button class="btn btn-plain" @tap="prev">返回选择规则书</button>
      </view>

      <template v-else>
        <!-- 开发者模式开关：H5 / App 才有，微信小程序里整块不编译 -->
        <!-- #ifndef MP-WEIXIN -->
        <view v-if="allowDevMode && !isRevised && !isCoc" class="dev-mode-row">
          <view
            class="dev-mode-toggle"
            :class="{ 'dev-mode-on': devMode }"
            hover-class="dev-mode-toggle-pressed"
            @tap="toggleDevMode"
          >
            <text class="dev-mode-dot" />
            <text>{{ devMode ? '开发者模式：开' : '开发者模式：关' }}</text>
          </view>
        </view>
        <!-- #endif -->

        <WizardProgress
          :short-labels="isRevised ? revisedLabels : undefined"
          :steps="visibleSteps" :step="step" :completed="completed" :reachable="reachable" @select="jumpToStep"
        />

        <!-- 各步骤面板：拆在 components/create/steps/，条件与原来一致 -->
        <template v-if="isRevised && draft.hero && revised && revisedPage">
          <RevisedClassStepPanel v-if="revisedPage.kind === 'revisedClass'" />
          <RevisedRaceStepPanel v-else-if="revisedPage.kind === 'revisedSpecies'" />
          <RevisedSubraceStepPanel v-else-if="revisedPage.kind === 'revisedLineage'" />
          <RevisedBackgroundStepPanel v-else-if="revisedPage.kind === 'revisedOrigin'" />
          <RevisedAttributesStepPanel v-else-if="revisedPage.kind === 'revisedScores'" />
          <RevisedSkillsStepPanel v-else-if="revisedPage.kind === 'revisedDetails'" />
          <RevisedEquipmentStepPanel v-else-if="revisedPage.kind === 'revisedGear'" />
          <view v-if="revisedPage.error" class="load-error" role="status">{{ revisedPage.error }}</view>
        </template>
        <InvestigatorWizard v-else-if="isCoc && draft.investigator" :c="draft.investigator" :step="step" @select="jumpToStep" />
        <ClassStepPanel v-else-if="isClassStep" />
        <SubclassStepPanel v-else-if="isSubclassStep" />
        <RaceStepPanel v-else-if="isRaceStep" />
        <SubraceStepPanel v-else-if="isSubraceStep" />
        <view v-else-if="(isBackgroundStep || isSkillsStep) && backgroundError" class="panel load-error" @tap="ensureBackgroundData">
          背景、语言或技能加载失败，点此重试
        </view>
        <BackgroundStepPanel v-else-if="isBackgroundStep" />
        <AttributesStepPanel v-else-if="isAttributesStep" />
        <SkillsStepPanel v-else-if="isSkillsStep" />
        <EquipmentStepPanel v-else-if="isEquipmentStep" />

        <!-- 其它类型的步骤：面板还没做，先按配置占位 -->
        <view v-else class="panel placeholder-panel">
          <view class="panel-title">
            <KeywordText :text="currentStep?.title" />
          </view>
          <text class="muted">当前版本不支持此步骤，请检查规则书配置。</text>
          <text class="placeholder-kind muted">步骤类型：{{ currentStep?.kind }}</text>
        </view>
        <view v-if="stepHelp" class="step-help" role="status">{{ stepHelp }}</view>
        <view v-if="isLastStep && !isCoc && canNext && reviewRows.length" class="panel final-review">
          <view class="panel-title">{{ isUpgrade ? '升级核对' : '角色核对' }}</view>
          <view class="muted">点选条目可返回对应步骤调整。</view>
          <view v-for="row in reviewRows" :key="row.label" class="review-item" @tap="jumpToStep(row.index)">
            <view class="review-label">{{ row.label }} ›</view>
            <RuleText v-if="isRevised" :text="row.text" />
            <KeywordText v-else :text="row.text" auto stop />
          </view>
        </view>
      </template>
    </template>

    <view v-if="flowActive && railOptions.length > 1" class="class-rail">
      <view
        v-for="(item, index) in railOptions"
        :key="item.code"
        class="rail-item"
        :class="{ active: activeRailIndex === index }"
        @tap="scrollToRail(index)"
      >
        <KeywordText class="rail-name" :text="item.name" />
        <text v-if="railSelectedCode === item.code" class="rail-check">✓</text>
      </view>
    </view>


    <view v-if="flowActive" class="wizard-dock">
      <view class="step-counter">
        <picker v-if="railOptions.length > 1" class="rail-picker" :range="railOptions" range-key="name"
          :value="activeRailIndex" @change="scrollToRail(Number($event.detail.value))">目录 ▾</picker>
        <text>{{ step }} / {{ visibleSteps.length }}</text>
      </view>
      <button
        class="btn btn-plain"
        hover-class="btn-pressed"
        hover-stay-time="80"
        :disabled="finishing || submitted"
        @tap="prev"
      >
        上一步
      </button>
      <button
        class="btn wizard-dock-next"
        hover-class="btn-pressed"
        hover-stay-time="80"
        :disabled="!canNext || finishing"
        @tap="next"
      >
        {{ nextLabel }}
      </button>
    </view>

    <!-- 阵营九宫格：点阵营那一栏弹出来选，选完自动收起 -->
    <view v-if="alignmentSheetMotion.shown" class="align-mask popup-mask"
      :class="{ 'popup-leaving': alignmentSheetMotion.leaving }" @tap="closeAlignmentSheet">
      <view class="align-sheet popup-sheet" @tap.stop>
        <view class="align-sheet-head">
          <view class="align-sheet-title">阵营</view>
          <text class="align-sheet-close" @tap="closeAlignmentSheet">×</text>
        </view>
        <view class="muted align-sheet-hint">
          守序 ↔ 混乱是做事的方式，善良 ↔ 邪恶是动机；点右上角的「i」看每格的解释。
        </view>

        <view class="align-grid">
          <view
            v-for="item in alignmentOptions"
            :key="item.code"
            class="align-cell"
            :class="{ 'align-cell-selected': selectedAlignment === item.code }"
            :style="{ borderTopColor: item.accent || DEFAULT_ACCENT }"
            @tap="pickAlignment(item)"
          >
            <image
              v-if="item.iconUrl && !failedAlignmentIcons[item.code]"
              class="align-icon"
              :src="item.iconUrl"
              mode="aspectFit"
              @error="markAlignmentIconFailed(item.code)"
            />
            <view
              v-else
              class="align-icon align-icon-fallback"
              :style="{ backgroundColor: item.accent || DEFAULT_ACCENT }"
            >
              <text>{{ item.name.slice(0, 1) }}</text>
            </view>
            <view class="align-name">{{ item.name }}</view>
            <view
              v-if="hasAlignmentKeyword(item.name)"
              class="align-info"
              @tap.stop="openAlignmentKeyword(item)"
            >i</view>
            <view v-if="selectedAlignment === item.code" class="align-check">✓</view>
          </view>
        </view>
      </view>
    </view>

    <!-- 背景详情：点「详情」看技能 / 工具 / 语言 / 装备 / 特性 -->
    <view v-if="backgroundDetailMotion.shown && backgroundDetailItem" class="attr-mask popup-mask"
      :class="{ 'popup-leaving': backgroundDetailMotion.leaving }" @tap="closeBackgroundDetail">
      <view class="attr-sheet popup-sheet" @tap.stop>
        <view class="attr-sheet-head">
          <view class="attr-sheet-title">
            <KeywordText :text="'[' + backgroundDetailItem.name + ']'" />
          </view>
          <text class="attr-sheet-close" @tap="closeBackgroundDetail">×</text>
        </view>
        <view v-if="backgroundDetailItem.description" class="bg-detail-desc muted">
          {{ backgroundDetailItem.description }}
        </view>
        <view v-if="backgroundDetailItem.detail" class="bg-detail-long">
          <view class="bg-detail-long-title">详细介绍</view>
          <view class="bg-detail-long-text"><KeywordText auto :text="backgroundDetailItem.detail" /></view>
        </view>
        <view class="bg-grant">
          <view class="bg-grant-row">
            <KeywordText class="muted" :text="'[技能熟练]'" />
            <KeywordText auto :text="backgroundDetailItem.skills.join('、') || '无'" />
          </view>
          <view class="bg-grant-row">
            <text class="muted">工具</text>
            <KeywordText auto :text="backgroundDetailItem.tools || '无'" />
          </view>
          <view class="bg-grant-row">
            <text class="muted">额外语言</text>
            <text>{{ backgroundDetailItem.languageCount }} 门</text>
          </view>
          <view class="bg-grant-row">
            <text class="muted">装备</text>
            <KeywordText auto :text="backgroundDetailItem.equipment || '无'" />
          </view>
          <view class="bg-grant-row">
            <text class="muted">背景特性</text>
            <KeywordText auto :text="[backgroundDetailItem.featureName, backgroundDetailItem.featureText].filter(Boolean).join(' · ') || '无'" />
          </view>
        </view>
        <button class="btn attr-sheet-done" hover-class="btn-pressed" hover-stay-time="80" @tap="closeBackgroundDetail">
          完成
        </button>
      </view>
    </view>

    <!-- 属性来源：点属性的卡弹出来，一项项说清楚这个数怎么来的 -->
    <view v-if="attributeSheetMotion.shown && attributeSheetRow" class="attr-mask popup-mask"
      :class="{ 'popup-leaving': attributeSheetMotion.leaving }" @tap="closeAttributeSheet">
      <view class="attr-sheet popup-sheet" @tap.stop>
        <view class="attr-sheet-head">
          <view class="attr-sheet-title">
            <KeywordText :text="'[' + attributeSheetRow.label + ']'" />
          </view>
          <text class="attr-sheet-close" @tap="closeAttributeSheet">×</text>
        </view>

        <view class="attr-sheet-total">
          <text class="attr-sheet-number">{{ attributeSheetRow.base > 0 ? attributeSheetRow.final : '—' }}</text>
          <text class="muted attr-sheet-mod">
            调整值 {{ signed(attributeSheetRow.modifier) }}
          </text>
        </view>

        <view class="attr-sources">
          <view v-for="(source, index) in attributeSheetSources" :key="index" class="attr-source">
            <view class="attr-source-main">
              <text class="attr-source-label">{{ source.label }}</text>
              <text class="attr-source-value" :class="{ 'attr-source-plus': !source.base }">
                {{ source.base ? source.value : signed(source.value) }}
              </text>
            </view>
            <view v-if="source.note" class="attr-source-note muted">{{ source.note }}</view>
          </view>
          <view v-if="!attributeSheetSources.length" class="muted">还没有数值。</view>
        </view>

        <button class="btn attr-sheet-done" hover-class="btn-pressed" hover-stay-time="80" @tap="closeAttributeSheet">
          完成
        </button>
      </view>
    </view>

    <!-- 衍生数值来源：生命值 / AC / 先攻 / 被动察觉，点一下看怎么算出来的 -->
    <view v-if="statSheetMotion.shown && statSheetRow" class="attr-mask popup-mask"
      :class="{ 'popup-leaving': statSheetMotion.leaving }" @tap="closeStatSheet">
      <view class="attr-sheet popup-sheet" @tap.stop>
        <view class="attr-sheet-head">
          <view class="attr-sheet-title">{{ statSheetRow.label }}</view>
          <text class="attr-sheet-close" @tap="closeStatSheet">×</text>
        </view>

        <view class="attr-sheet-total">
          <text class="attr-sheet-number">{{ statSheetRow.value }}</text>
        </view>

        <view class="attr-sources">
          <view v-for="(source, index) in statSheetRow.sources" :key="index" class="attr-source">
            <view class="attr-source-main">
              <text class="attr-source-label">{{ source.label }}</text>
              <text class="attr-source-value" :class="{ 'attr-source-plus': source.plus }">
                {{ source.plus ? signed(source.value) : source.value }}
              </text>
            </view>
            <view class="attr-source-note muted">{{ source.note }}</view>
          </view>
        </view>

        <button class="btn attr-sheet-done" hover-class="btn-pressed" hover-stay-time="80" @tap="closeStatSheet">
          完成
        </button>
      </view>
    </view>

    <ClassDetailModal
      :visible="detailVisible"
      :option="detailClass"
      :system-code="draft.systemCode"
      @close="detailVisible = false"
    />
    </template>
    <KeywordModal><template #revised="{content,title,ruleKey}"><RuleDetail :content="content" :title="title" :rule-key="ruleKey" /></template></KeywordModal>
  </view>
  <!-- #ifdef H5 -->
  <IcpFooter />
  <!-- #endif -->
</template>

<script setup lang="ts">
// #ifdef H5
import IcpFooter from '../../components/IcpFooter.vue'
// #endif
import { computed, nextTick, provide, ref, watch } from 'vue'
import { onLoad, onPageScroll, onUnload } from '@dcloudio/uni-app'
import { getToken, request } from '../../api/http'
import WizardProgress from '../../components/create/WizardProgress.vue'
import LevelUp from '../../dnd5r/LevelUp.vue'
import RuleLookup from '../../components/RuleLookup.vue'
import RuleText from '../../dnd5r/RuleText.vue'
import RevisedClassStepPanel from '../../dnd5r/create/ClassStepPanel.vue'
import RevisedRaceStepPanel from '../../dnd5r/create/RaceStepPanel.vue'
import RevisedSubraceStepPanel from '../../dnd5r/create/SubraceStepPanel.vue'
import RevisedBackgroundStepPanel from '../../dnd5r/create/BackgroundStepPanel.vue'
import RevisedAttributesStepPanel from '../../dnd5r/create/AttributesStepPanel.vue'
import RevisedSkillsStepPanel from '../../dnd5r/create/SkillsStepPanel.vue'
import RevisedEquipmentStepPanel from '../../dnd5r/create/EquipmentStepPanel.vue'
import { creationKey, railClasses, railSpecies, details as revisedDetails } from '../../dnd5r/create/useCreation'
import { newHero, creationPages, heroDraftPage, build as buildHero } from '../../dnd5r/rules'
import InvestigatorWizard from '../../coc7/InvestigatorWizard.vue'
import { newInvestigator, payload, sheet as investigatorSheet } from '../../coc7/rules'
import { useCatalog, useCreationCatalogs } from './useCreationCatalogs'
import { useWizardNavigation } from './useWizardNavigation'
import { useDraftPersistence } from './useDraftPersistence'
import type {
  AbilityScoresResponse,
  AlignmentOption,
  BackgroundDetail,
  CharacterDetail,
  ClassOption,
  ClassLevels,
  EquipmentKit,
  FeatureOption,
  GameSystem,
  RaceOption,
  SpellOption,
  SubclassOption,
  SubraceOption,
  WeaponOption,
} from '../../api/types'
import subclassSpells from '../../utils/subclassSpells.json'
import {
  abilityNames, featCasters, featElements, featManeuvers, featTools, featWeapons, feats, instruments,
  isAttackCantrip, isFeatSpell, readFeats, featTitle, type FeatSelection,
} from '../../utils/feats'
import { careerChoices, splitCareerPicks, type ChoiceOption } from '../../utils/careerChoices'
import { druidMeleeOptions, equipmentArmor, equipmentWeapon, simpleWeaponNames, simpleWeaponOptions } from '../../utils/dndEquipment'
import { classicDefense } from '../../utils/classicLoadout'
import { attributeSourceLines } from '../../utils/format'
import { attributeParts, levelSource } from '../../utils/attributeSources'
import { usePopupMotion } from '../../utils/popupMotion'
import { isPreparedPick, oathDisplayName, grantedSpells, preparationHint } from '../../utils/preparedSpells'
import { preparedNote as preparedMarker, preparationLimit } from '../../utils/wizardSpells'
import { compareNames, compareSpells, sortedSpellNames } from '../../utils/spellOrder'
import { spellProgression } from '../../utils/spellProgression'
import { resourceGains } from '../../utils/cardResources'
import { preferredWeaponAbility, weaponDamage, weaponDamageModifiers, weaponProficient, weaponUses } from '../../utils/weaponAttack'
import { emptyDraft, loadDraft, type CreateDraft } from '../../stores/createDraft'
import { ensureKeywords, findKeyword, openKeyword } from '../../stores/keywords'
import AppHeader from '../../components/AppHeader/AppHeader.vue'
import KeywordText from '../../components/KeywordText/KeywordText.vue'
import RuleDetail from '../../dnd5r/RuleDetail.vue'
import KeywordModal from '../../components/KeywordModal/KeywordModal.vue'
import ClassDetailModal from '../../components/ClassDetailModal/ClassDetailModal.vue'
import ClassStepPanel from '../../components/create/steps/ClassStepPanel.vue'
import SubclassStepPanel from '../../components/create/steps/SubclassStepPanel.vue'
import RaceStepPanel from '../../components/create/steps/RaceStepPanel.vue'
import SubraceStepPanel from '../../components/create/steps/SubraceStepPanel.vue'
import BackgroundStepPanel from '../../components/create/steps/BackgroundStepPanel.vue'
import AttributesStepPanel from '../../components/create/steps/AttributesStepPanel.vue'
import SkillsStepPanel from '../../components/create/steps/SkillsStepPanel.vue'
import EquipmentStepPanel from '../../components/create/steps/EquipmentStepPanel.vue'

/** 内容里没配主色时的兜底（纯展示默认值，不是内容） */
const DEFAULT_ACCENT = '#5b4636'

/** 规则系统没配属性模板时的兜底（DND 5E 六维） */
const DEFAULT_ATTRIBUTE_TEMPLATES = [
  { key: 'STR', label: '力量', formula: '4d6kh3' },
  { key: 'DEX', label: '敏捷', formula: '4d6kh3' },
  { key: 'CON', label: '体质', formula: '4d6kh3' },
  { key: 'INT', label: '智力', formula: '4d6kh3' },
  { key: 'WIS', label: '感知', formula: '4d6kh3' },
  { key: 'CHA', label: '魅力', formula: '4d6kh3' },
]

interface AttributeSource {
  label: string
  note: string
  value: number
  short?: string
}

interface AttributeRow {
  key: string
  label: string
  base: number
  limitError: string
  final: number
  modifier: number
  formula: string
  sources: AttributeSource[]
}

/** 衍生数值的来源：基础值不带符号，加值显示 +N */
interface StatSource {
  label: string
  note: string
  value: number
  plus: boolean
}

/** 面板底部的衍生数值：值 + 怎么算出来的 */
interface StatRow {
  key: string
  label: string
  value: string
  sources: StatSource[]
}

const draft = ref<CreateDraft>(emptyDraft())
const isRevised = computed(() => draft.value.systemCode === 'dnd5r')
const revised = computed(() => draft.value.hero && buildHero(draft.value.hero))
const isCoc = computed(() => draft.value.systemCode === 'coc7')
const cocErrors = computed(() => draft.value.investigator ? investigatorSheet(draft.value.investigator).errors : [])
/** 升级模式：从哪张卡升上来（空 = 车新卡）；流程和排版与车卡完全同一套 */
const upgradeId = ref('')
const upgradeCard = ref<CharacterDetail | null>(null)
const upgradeLoadError = ref('')
const isUpgrade = computed(() => Boolean(upgradeId.value))
const systems = ref<GameSystem[]>([])
const systemsError = ref(false)
const catalogs = useCreationCatalogs(draft)
const { steps, backgroundError, backgroundReady, ensureBackgroundData } = catalogs
const { load: loadFlow, loading: flowLoading, error: flowError } = catalogs.flow
const { data: classes, load: loadClasses, loading: classesLoading, error: classesError } = catalogs.classes
const { data: subclasses, loading: subclassesLoading, error: subclassesError } = catalogs.subclasses
const { data: races, loading: racesLoading, error: racesError } = catalogs.races
const { data: subraces, loading: subracesLoading, error: subracesError } = catalogs.subraces
const { data: alignments, loaded: alignmentsLoaded, loading: alignmentsLoading, error: alignmentsError } = catalogs.alignments
const { data: equipmentCatalog, load: ensureEquipmentData, error: equipmentError } = catalogs.equipment
const { data: skillCatalog } = catalogs.skills
const { data: languageCatalog } = catalogs.languages
const { data: backgroundCatalog } = catalogs.backgrounds
const { data: featureCatalog, load: loadFeatureCatalog } = catalogs.features
const featureCatalogClass = computed(() => catalogs.features.loaded.value ? draft.value.classCode : null)
const alignmentSheetVisible = ref(false)
const alignmentSheetMotion = usePopupMotion(() => alignmentSheetVisible.value)
/** 决定属性：生成中标记、属性来源弹窗 */
const attributeRolling = ref(false)
const attributeError = ref(false)
const attributeSheetVisible = ref(false)
const attributeSheetKey = ref<string | null>(null)
const attributeSheetMotion = usePopupMotion(() => attributeSheetVisible.value)
/** 衍生数值（生命值 / AC / 先攻 / 被动察觉）的来源弹窗 */
const statSheetVisible = ref(false)
const statSheetKey = ref<string | null>(null)
const statSheetMotion = usePopupMotion(() => statSheetVisible.value)
const ready = ref(false)
const started = ref(false)
const finishing = ref(false)
const submitted = ref(false)
const failedIcons = ref<Record<string, boolean>>({})
const failedCovers = ref<Record<string, boolean>>({})
const failedSubclassCovers = ref<Record<string, boolean>>({})
const failedAlignmentIcons = ref<Record<string, boolean>>({})
const activeRailIndex = ref(0)
const railTops = ref<number[]>([])
const jumping = ref(false)
const detailVisible = ref(false)
const detailClass = ref<ClassOption | null>(null)

let jumpTimer: ReturnType<typeof setTimeout> | null = null
let scrollTimer: ReturnType<typeof setTimeout> | null = null

const isClassStep = computed(() => currentStep.value?.kind === 'class')
const isSubclassStep = computed(() => currentStep.value?.kind === 'subclass')
/**
 * 各职业获得子职的等级（2014《玩家手册》）：牧师、术士、魔契师 1 级；
 * 德鲁伊、法师 2 级；野蛮人、吟游诗人、战士、武僧、圣武士、游侠、游荡者 3 级。
 * 1 级车卡时只有前三个职业需要真的选子职，其余职业整个「选择子职」步骤都不出现。
 */
const SUBCLASS_LEVEL: Record<string, number> = {
  cleric: 1,
  sorcerer: 1,
  warlock: 1,
  druid: 2,
  wizard: 2,
}
const subclassLevel = computed(() => SUBCLASS_LEVEL[draft.value.classCode ?? ''] ?? 3)
const subclassRequired = computed(() => draft.value.classCode !== null && subclassLevel.value <= 1)

/** 升级时这些步骤在原卡上已经定下来，直接沿用，不再让玩家重选。 */
const UPGRADE_LOCKED_KINDS = new Set(['class', 'race', 'subrace', 'background', 'equipment'])

/**
 * 升级到这一级时，是否正好该首次选择子职（原卡上还没有子职，且这次会达到子职等级）。
 * 只看原卡的状态，不看草稿：否则选完子职后这一步会立刻从步骤条里消失，把当前步号挤错。
 */
const upgradeGainsSubclass = computed(() => {
  if (!isUpgrade.value) {
    return false
  }

  if (upgradeCard.value?.subclassName) {
    return false
  }

  const targetLevel = (upgradeCard.value?.level ?? 0) + 1
  return targetLevel >= subclassLevel.value
})

/** 开发者模式：让 1 级不需要子职的职业也能进「选择子职」步骤看效果（微信小程序里不提供这个开关）。 */
const allowDevMode = import.meta.env.MODE !== 'publish'
const DEV_MODE_KEY = 'trpghelper.create.devMode'
const devMode = ref(false)
const subclassStepHidden = computed(() => {
  if (isUpgrade.value) {
    // 升级：已有子职就跳过；没有子职时只有这次升级正好拿到子职才出现
    return !upgradeGainsSubclass.value
  }

  return !subclassRequired.value && !devMode.value
})

/**
 * 实际展示的步骤：默认把「1 级不需要子职」的「选择子职」整步去掉，
 * 这样 draft.step 始终是可见步骤的序号；开发者模式打开时它才回到流程里。
 * 升级模式再把已经定下来的步骤（职业 / 种族 / 亚种 / 背景）整步去掉，只留下会变的部分。
 */
const revisedPages = computed(() => isRevised.value && revised.value ? creationPages(steps.value, revised.value) : [])
const shortTitles: Record<string, string> = {
  revisedClass: '职业', revisedSpecies: '物种', revisedLineage: '血系', revisedOrigin: '背景',
  revisedScores: '属性', revisedDetails: '特性', revisedGear: '装备',
}
const revisedLabels = computed(() => revisedPages.value.map(p => shortTitles[p.kind]))
const visibleSteps = computed(() =>
  isRevised.value ? revisedPages.value : steps.value.filter((item) => {
    if (item.kind === 'subclass' && subclassStepHidden.value) {
      return false
    }

    if (isUpgrade.value && UPGRADE_LOCKED_KINDS.has(item.kind)) {
      return false
    }

    if (isUpgrade.value && item.kind === 'skills' && !showsUpgradeChoices.value) return false
    return true
  }),
)
const { persistDraft, saveFailed, completeDraft } = useDraftPersistence(
  draft, () => ready.value && !isUpgrade.value && !submitted.value,
)
const { step, currentStep, completed, reachable, canNext, isLastStep, restoreStep, jumpToStep, next, prev } =
  useWizardNavigation({
    draft, steps: visibleSteps, ready, started, upgrade: isUpgrade,
    busy: () => finishing.value || submitted.value, isDone: isStepDone, persist: persistDraft, finish,
  })
const revisedPage = computed(() => revisedPages.value[step.value - 1])
provide(creationKey, {
  h: computed(() => draft.value.hero!),
  model: computed(() => revised.value!),
  page: revisedPage,
})
const isRaceStep = computed(() => currentStep.value?.kind === 'race')
const isSubraceStep = computed(() => currentStep.value?.kind === 'subrace')
const isBackgroundStep = computed(() => currentStep.value?.kind === 'background')
const isAttributesStep = computed(() => currentStep.value?.kind === 'attributes')
const attributeTemplates = computed(() => {
  const system = systems.value.find((item) => item.code === draft.value.systemCode)
  return system?.attributes?.length ? system.attributes : DEFAULT_ATTRIBUTE_TEMPLATES
})
const raceOption = computed<RaceOption | null>(
  () => races.value.find((item) => item.code === draft.value.raceCode) ?? null,
)
const subraceOption = computed<SubraceOption | null>(
  () => subraces.value.find((item) => item.code === draft.value.subraceCode) ?? null,
)
/** 半精灵这类「任选两项 +1」；开了可选规则时改用自选 +2/+1 */
const raceChoice = computed(() =>
  draft.value.houseRuleAbilityScores ? null : raceOption.value?.abilityChoices?.[0] ?? null,
)
const chosenRaceChoices = computed(() => draft.value.attributeChoices['race'] ?? [])
/** 「任选两项+1」显示成「任选两项 +1」 */
const raceChoiceLabel = computed(() => (raceChoice.value?.label ?? '').replace(/\+/g, ' + ').trim())
const housePlus2 = computed(() => draft.value.attributeChoices['housePlus2']?.[0] ?? '')
const housePlus1 = computed(() => draft.value.attributeChoices['housePlus1']?.[0] ?? '')

/**
 * 升级时的属性限制（依 5E 不全书）：属性不能重投、不能手改；
 * 只有职业表里标了「属性值提升」的等级，才能一项 +2 或两项各 +1（上限 20）。
 * 战士 4/6/8/12/14/16/19、游荡者 4/8/10/12/16/19，其余职业 4/8/12/16/19。
 */
const upgradeTargetLevel = computed(() => (upgradeCard.value?.level ?? 0) + 1)
const classLevels = ref<ClassLevels | null>(null)
const DEFAULT_ASI_LEVELS = [4, 8, 12, 16, 19]
const asiLevels = computed<Set<number>>(() => {
  const levels = new Set<number>()
  const features = classLevels.value?.features ?? []

  if (!features.length) {
    if (!isUpgrade.value) {
      return levels
    }

    if (draft.value.classCode === 'fighter') { levels.add(6); levels.add(14) }
    if (draft.value.classCode === 'rogue') levels.add(10)
    for (const level of DEFAULT_ASI_LEVELS) {
      levels.add(level)
    }

    return levels
  }

  for (const feature of features) {
    if (feature.title.includes('属性值提升')) {
      levels.add(feature.level)
    }
  }

  return levels
})
const isAsiLevel = computed(() => isUpgrade.value && asiLevels.value.has(upgradeTargetLevel.value))
const asiMode = ref<'plus2' | 'plus1x2' | 'feat'>('plus2')
const asiPlus2 = ref<string | null>(null)
const asiPlus1 = ref<string[]>([])
const featSelection = ref<FeatSelection>({ id: '', choices: {} })
const featCatalog = ref<SpellOption[]>([])
const featCatalogClass = ref('')
const featCatalogLoading = ref(false)
const featCatalogError = ref(false)
const previousFeats = computed(() => readFeats(upgradeCard.value?.sheet.featureChoices))
const selectedFeat = computed(() => asiMode.value === 'feat' ? feats.find(feat => feat.id === featSelection.value.id) : undefined)
const domainArmor = computed(() => draft.value.classCode === 'cleric' &&
  ['life', 'nature', 'tempest', 'war'].includes(draft.value.subclassCode ?? '') ? ['重甲'] : [])
const domainWeapons = computed(() => draft.value.classCode === 'cleric' &&
  ['tempest', 'war'].includes(draft.value.subclassCode ?? '') ? ['军用武器'] : [])
const weaponTraining = computed(() => [...(classOption.value?.weaponProficiencies ?? []), ...domainWeapons.value])
const originalArmor = computed(() => {
  const card = upgradeCard.value
  const armor = new Set([...(card?.sheet.proficiencies?.armor ?? []), ...(classOption.value?.armorProficiencies ?? [])])
  if (armor.has('全部护甲')) ['轻甲', '中甲', '重甲'].forEach(item => armor.add(item))
  if (draft.value.subraceCode === 'mountain-dwarf') ['轻甲', '中甲'].forEach(item => armor.add(item))
  domainArmor.value.forEach(item => armor.add(item))
  if (draft.value.subclassCode === 'valor' && upgradeTargetLevel.value >= 4) armor.add('中甲')
  return armor
})
const originalAbility = (key: string): number =>
  upgradeCard.value?.sheet.attributes?.find(row => row.key === key)?.value ?? 0
const hasExistingSpellcasting = computed(() => progression(upgradeTargetLevel.value - 1).maxLevel > 0 ||
  originalSpells.value.length > 0 || draft.value.raceCode === 'tiefling' ||
  ['high-elf', 'drow', 'forest-gnome'].includes(draft.value.subraceCode ?? ''))
const featOptions = computed(() => feats.map(feat => {
  const labels = { DEX: '敏捷 13', STR: '力量 13', CHA: '魅力 13', ritual: '智力或感知 13',
    spell: '能够施展至少一个法术', light: '轻甲熟练', medium: '中甲熟练', heavy: '重甲熟练' }
  const available = {
    DEX: originalAbility('DEX') >= 13, STR: originalAbility('STR') >= 13, CHA: originalAbility('CHA') >= 13,
    ritual: Math.max(originalAbility('INT'), originalAbility('WIS')) >= 13, spell: hasExistingSpellcasting.value,
    light: originalArmor.value.has('轻甲'), medium: originalArmor.value.has('中甲'), heavy: originalArmor.value.has('重甲'),
  }
  const learned = previousFeats.value.filter(item => item.id === feat.id)
  const used = feat.id === 'elemental-adept' ? learned.length >= featElements.length : learned.length > 0
  return { ...feat, disabledReason: used ? '已习得' : feat.prerequisite && !available[feat.prerequisite]
    ? `需要${labels[feat.prerequisite]}` : '' }
}))

interface FeatChoiceGroup {
  key: string
  title: string
  count: number
  options: { value: string; label: string }[]
}

const availableFeats = computed(() => featOptions.value.filter(feat => !feat.disabledReason))

const featChoiceGroups = computed(() => {
  const feat = selectedFeat.value
  const groups: FeatChoiceGroup[] = []
  if (!feat) return groups

  const add = (key: string, title: string, count: number, values: string[], labels: Record<string, string> = {}) => {
    groups.push({ key, title, count, options: values.map(value => ({ value, label: labels[value] ?? value })) })
  }
  if (feat.abilities?.length) add('ability', '属性 +1（上限 20）', 1, feat.abilities, abilityNames)
  if (feat.id === 'elemental-adept') {
    const used = previousFeats.value.flatMap(item => item.id === feat.id ? item.choices.element ?? [] : [])
    add('element', '伤害类型', 1, featElements.filter(element => !used.includes(element)))
  }
  if (feat.id === 'linguist') add('languages', '语言', 3, languageCatalog.value.filter(language =>
    !upgradeCard.value?.sheet.languages.includes(language.name)).map(language => language.name))
  if (feat.id === 'martial-adept') add('maneuvers', '战技', 2, featManeuvers)
  if (feat.id === 'skilled') {
    const proficiencies = upgradeCard.value?.sheet.proficiencies
    const known = new Set([...(upgradeCard.value?.sheet.skills.map(skill => skill.name) ?? []), ...(proficiencies?.tools ?? [])])
    add('skills', '技能或工具', 3, [...skillCatalog.value.map(item => item.name), ...featTools].filter(name => !known.has(name)))
  }
  if (feat.id === 'weapon-master') add('weapons', '武器', 4, featWeapons)
  const magic = ['magic-initiate', 'ritual-caster', 'spell-sniper'].includes(feat.id)
  if (!magic) return groups

  const caster = featSelection.value.choices.caster?.[0]
  const casters = Object.keys(featCasters)
  add('caster', '施法职业', 1, feat.id === 'spell-sniper' ? casters.filter(item => !['bard', 'cleric'].includes(item)) : casters, featCasters)
  if (!caster) return groups

  const library = featCatalogClass.value === caster ? [...featCatalog.value].sort(compareSpells) : []
  if (feat.id === 'spell-sniper') add('cantrips', '攻击戏法', 1, library.filter(isAttackCantrip).map(item => item.name))
  if (feat.id !== 'spell-sniper') {
    const ritual = feat.id === 'ritual-caster'
    add('spells', ritual ? '一环仪式' : '一环法术', ritual ? 2 : 1,
      library.filter(item => item.level === 1 && (!ritual || item.ritual)).map(item => item.name))
  }
  if (feat.id === 'magic-initiate') add('cantrips', '戏法', 2, library.filter(item => item.level === 0).map(item => item.name))
  return groups
})

const featReady = computed(() => {
  if (!featOptions.value.some(item => item.id === selectedFeat.value?.id && !item.disabledReason)) return false
  return featChoiceGroups.value.every(group => {
    const picked = featSelection.value.choices[group.key] ?? []
    return picked.length === group.count && picked.every(value => group.options.some(item => item.value === value))
  })
})

function pickFeat(id: string): void {
  if (!featOptions.value.some(item => item.id === id && !item.disabledReason)) return
  if (featSelection.value.id === id) return
  const feat = feats.find(item => item.id === id)
  const choices: Record<string, string[]> = feat?.abilities?.length === 1 ? { ability: [...feat.abilities] } : {}
  featSelection.value = { id, choices }
}

async function loadFeatSpells(): Promise<void> {
  const caster = featSelection.value.choices.caster?.[0]
  if (!caster) return
  featCatalogLoading.value = true
  featCatalogError.value = false
  try {
    const spells = await request<SpellOption[]>({
      url: `/api/generator/spells?systemCode=dnd5e&classId=${caster}`, auth: false,
    })
    if (caster === featSelection.value.choices.caster?.[0]) {
      featCatalogClass.value = caster
      featCatalog.value = spells
    }
  } catch {
    if (caster === featSelection.value.choices.caster?.[0]) featCatalogError.value = true
  } finally {
    if (caster === featSelection.value.choices.caster?.[0]) featCatalogLoading.value = false
  }
}

function pickFeatOption(key: string, value: string): void {
  const group = featChoiceGroups.value.find(item => item.key === key)
  if (!group?.options.some(item => item.value === value)) return
  const choices = featSelection.value.choices
  const picked = choices[key] ?? []
  if (group.count === 1) {
    choices[key] = [value]
  } else if (picked.includes(value)) {
    choices[key] = picked.filter(item => item !== value)
  } else if (picked.length < group.count) {
    choices[key] = [...picked, value]
  }
  if (key === 'caster' && picked[0] !== value) {
    delete choices.cantrips
    delete choices.spells
    featCatalogClass.value = ''
    void loadFeatSpells()
  }
}

const asiBonuses = computed<Record<string, number>>(() => {
  const map: Record<string, number> = {}
  if (!isAsiLevel.value) {
    return map
  }

  if (asiMode.value === 'feat') {
    const key = featSelection.value.choices.ability?.[0]
    return key ? { [key]: 1 } : map
  }

  if (asiMode.value === 'plus2') {
    if (asiPlus2.value) {
      map[asiPlus2.value] = 2
    }
    return map
  }

  for (const key of asiPlus1.value) {
    map[key] = (map[key] ?? 0) + 1
  }

  return map
})
const asiReady = computed(() => {
  if (isAsiLevel.value && asiMode.value === 'feat') return featReady.value
  if (!isAsiLevel.value || attributeRows.value.every(row => row.base >= 20)) {
    return true
  }

  return asiMode.value === 'plus2' ? Boolean(asiPlus2.value) : asiPlus1.value.length === 2
})
/** 「已选：力量 +2」/「力量 +1、敏捷 +1」 */
const asiSummary = computed(() => {
  const parts: string[] = []
  for (const [key, value] of Object.entries(asiBonuses.value)) {
    const row = attributeRows.value.find((item) => item.key === key)
    if (row) {
      parts.push(`${row.label} +${value}`)
    }
  }

  return parts.join('、')
})

function setAsiMode(mode: 'plus2' | 'plus1x2' | 'feat'): void {
  if (asiMode.value === mode) {
    return
  }

  asiMode.value = mode
  asiPlus2.value = null
  asiPlus1.value = []
}

/** 点属性 chip 选择 / 取消这次升级的 +2 或 +1；已经到 20 的不能再选 */
function pickAsi(key: string): void {
  if (!isAsiLevel.value || asiMode.value === 'feat') {
    return
  }

  const row = attributeRows.value.find((item) => item.key === key)
  if (!row) {
    return
  }

  if (asiMode.value === 'plus2') {
    if (asiPlus2.value === key) {
      asiPlus2.value = null
      return
    }

    if (row.final >= 20) {
      toast('这一项已经到 20 了')
      return
    }

    asiPlus2.value = key
    return
  }

  if (asiPlus1.value.includes(key)) {
    asiPlus1.value = asiPlus1.value.filter((item) => item !== key)
    return
  }

  if (asiPlus1.value.length >= 2) {
    return
  }

  if (row.final >= 20) {
    toast('这一项已经到 20 了')
    return
  }

  asiPlus1.value = [...asiPlus1.value, key]
}

const limitStartingScores = computed(() => !isUpgrade.value && draft.value.systemCode === 'dnd5e')
/** 六项属性：初始数值 + 种族 / 亚种 / 自选加值，每一项都带着来源 */
const attributeRows = computed<AttributeRow[]>(() =>
  attributeTemplates.value.map((template) => {
    const base = draft.value.attributeValues[template.key] ?? 0
    const sources: AttributeSource[] = []

    if (base > 0) {
      sources.push({ label: isUpgrade.value ? '原卡' : '初始', note: isUpgrade.value ? '升级前的最终属性' : '车卡时填写', value: base })
    }

    if (!isUpgrade.value && draft.value.houseRuleAbilityScores) {
      const raceName = raceOption.value?.name ?? '种族'

      if (housePlus2.value === template.key) {
        sources.push({
          label: `种族「${raceName}」`,
          note: '任意两项 +2 / +1',
          value: 2,
          short: `种族「${raceName}」自选`,
        })
      }

      if (housePlus1.value === template.key) {
        sources.push({
          label: `种族「${raceName}」`,
          note: '任意两项 +2 / +1',
          value: 1,
          short: `种族「${raceName}」自选`,
        })
      }
    } else if (!isUpgrade.value) {
      const race = raceOption.value
      if (race) {
        for (const bonus of race.abilityBonuses ?? []) {
          if (bonus.key === template.key) {
            sources.push({
              label: `种族「${race.name}」`,
              note: `${bonus.label} +${bonus.value}`,
              value: bonus.value,
            })
          }
        }

        if (raceChoice.value && chosenRaceChoices.value.includes(template.key)) {
          sources.push({
            label: `种族「${race.name}」`,
            note: raceChoice.value.label,
            value: raceChoice.value.value,
            short: `种族「${race.name}」自选`,
          })
        }
      }

      const subrace = subraceOption.value
      if (subrace) {
        for (const bonus of subrace.abilityBonuses ?? []) {
          if (bonus.key === template.key) {
            sources.push({
              label: `亚种「${subrace.name}」`,
              note: `${bonus.label} +${bonus.value}`,
              value: bonus.value,
            })
          }
        }
      }
    }

    if (isUpgrade.value && draft.value.classCode === 'barbarian' && upgradeTargetLevel.value === 20 &&
        ['STR', 'CON'].includes(template.key)) {
      sources.push({ label: '原初斗士', note: '20 级野蛮人特性', value: Math.min(4, Math.max(0, 24 - base)) })
    }
    // 升级时只有职业表的属性值提升等级能加值，且不能超过 20
    if (isAsiLevel.value) {
      const wanted = asiBonuses.value[template.key] ?? 0
      if (wanted > 0) {
        const withoutAsi = sources.reduce((sum, source) => sum + source.value, 0)
        const applied = Math.min(wanted, Math.max(0, 20 - withoutAsi))
        if (applied > 0) {
          sources.push({
            label: levelSource(upgradeCard.value?.className || '', upgradeTargetLevel.value + '级',
              selectedFeat.value ? '专长「' + selectedFeat.value.name + '」' : '属性值提升'),
            note: '升级时选择，上限 20',
            value: applied,
          })
        }
      }
    }

    const final = sources.reduce((sum, source) => sum + source.value, 0)
    let limitError = ''
    if (limitStartingScores.value) {
      if (base > 18) limitError = '初始值最高为 18'
      else if (final > 20) limitError = '计入加值后最高为 20'
    }

    return {
      key: template.key,
      label: template.label,
      base,
      limitError,
      final,
      modifier: Math.floor((final - 10) / 2),
      formula: sources
        .map((source) =>
          source.label === '初始' ? `初始 ${source.value}` : `${source.short ?? source.label} +${source.value}`,
        )
        .join(' + '),
      sources,
    }
  }),
)
/** 有没有填过初始属性：填了才显示「最终属性」栏 */
const hasFilledAttributes = computed(() => attributeRows.value.some((row) => row.base > 0))
/** 面板底部的小结：生命值上限 / 无甲 AC / 先攻 / 被动察觉；每项都能点开看怎么算出来的 */
const attributeSnapshot = computed<StatRow[]>(() => {
  const rows = attributeRows.value
  if (!rows.length || rows.some((row) => !row.base)) {
    return []
  }

  const rowOf = (key: string) => rows.find((row) => row.key === key)
  const dexRow = rowOf('DEX')
  const conRow = rowOf('CON')
  const wisRow = rowOf('WIS')
  const dex = dexRow?.modifier ?? 0
  const con = conRow?.modifier ?? 0
  const wis = wisRow?.modifier ?? 0
  const dexNote = `敏捷 ${dexRow?.final ?? 10} → 调整值 ${signed(dex)}`

  const items: StatRow[] = []

  const className = classOption.value?.name ?? '职业'
  const hitDie = classOption.value?.hitDie ?? ''
  const sides = Number(hitDie.replace(/\D/g, ''))
  if (sides > 0) {
    items.push({
      key: 'hitPoints',
      label: '生命值上限',
      value: String(Math.max(1, sides + con) + hpTraitBonus.value),
      sources: [
        { label: '职业生命骰', note: `${className} ${hitDie}，1 级直接取满`, value: sides, plus: false },
        ...(hpTraitBonus.value ? [{ label: '种族或职业特性', note: '每级额外生命值', value: hpTraitBonus.value, plus: true }] : []),
        { label: '体质调整值', note: `体质 ${conRow?.final ?? 10} → 调整值 ${signed(con)}`, value: con, plus: true },
      ],
    })
  }

  // AC 和装备页一致：职业起始护甲 + 盾；没甲时武僧走无甲防御，其它职业 10 + 敏捷
  const armor = armorOption.value
  const shield = selectedKit.value?.shield ? 2 : 0
  const acSources: StatSource[] = []
  let armorClass = 10 + dex

  if (armor) {
    const heavy = armor.type === '重甲'
    const cap = heavy ? 0 : armor.dexCap
    const dexPart = heavy ? 0 : cap === null || cap === undefined ? dex : Math.min(dex, cap)
    armorClass = armor.baseAc + dexPart + shield
    acSources.push({
      label: armor.name,
      note: `${armor.type}，基础 AC ${armor.baseAc}`,
      value: armor.baseAc,
      plus: false,
    })
    acSources.push({
      label: '敏捷调整值',
      note: heavy ? `${armor.name}是重甲，不计敏捷调整值` : dexNote,
      value: dexPart,
      plus: true,
    })
  } else if (draft.value.classCode === 'monk' && !shield) {
    armorClass = 10 + dex + Math.max(0, wis)
    acSources.push(
      { label: '基础 AC', note: '不穿护甲时的起始值', value: 10, plus: false },
      { label: '敏捷调整值', note: dexNote, value: dex, plus: true },
      { label: '感知调整值', note: '武僧「无甲防御」把感知也计入 AC', value: wis, plus: true },
    )
  } else {
    armorClass = 10 + dex + shield + unarmoredBonus.value
    acSources.push(
      { label: '基础 AC', note: '不穿护甲时的起始值', value: 10, plus: false },
      { label: '敏捷调整值', note: dexNote, value: dex, plus: true },
    )
    if (unarmoredBonus.value) acSources.push({ label: '职业特性', note: '无甲时的额外防御', value: unarmoredBonus.value, plus: true })
  }

  if (armor && draft.value.featureChoices.fightingStyle === '防御') {
    armorClass += 1
    acSources.push({ label: '防御', note: '着甲时 AC +1', value: 1, plus: true })
  }
  if (shield > 0) {
    acSources.push({ label: '盾', note: '盾牌 AC +2', value: shield, plus: true })
  }

  items.push({
    key: 'armorClass',
    label: 'AC',
    value: String(armorClass),
    sources: acSources,
  })

  items.push({
    key: 'initiative',
    label: '先攻',
    value: signed(dex),
    sources: [{ label: '敏捷调整值', note: dexNote, value: dex, plus: true }],
  })

  const perceptionProficient = proficientSkillNames.value.has('察觉')
  const perceptionBonus = perceptionProficient ? (allExpertise.value.includes('察觉') ? 4 : 2) : 0
  items.push({
    key: 'passivePerception',
    label: '被动察觉',
    value: String(10 + wis + perceptionBonus),
    sources: [
      { label: '基础值', note: '被动检定从 10 起算', value: 10, plus: false },
      { label: '感知调整值', note: `感知 ${wisRow?.final ?? 10} → 调整值 ${signed(wis)}`, value: wis, plus: true },
      ...(perceptionProficient
        ? [{ label: '察觉熟练', note: perceptionBonus === 4 ? '专精，双倍熟练加值' : '熟练加值', value: perceptionBonus, plus: true }]
        : []),
    ],
  })

  return items
})
/**
 * 升级时的生命值提升（依 5E 不全书「高于 1 级」）：每升一级获得 1 个生命骰，
 * 可以掷骰，也可以取职业表给的固定值（平均值向上取整），再加体质调整值，最少 +1。
 */
const hpMode = ref<'fixed' | 'custom'>('fixed')
/** 自定模式下的骰值（文本：可以手填，也可以在投掷后自己改） */
const hpDieInput = ref('')
const hitDieSides = computed(() => Number((classOption.value?.hitDie ?? 'd8').replace(/\D/g, '')) || 8)
/** 固定值 = 生命骰平均值向上取整（d6→4、d8→5、d10→6、d12→7） */
const hpFixedGain = computed(() => Math.floor(hitDieSides.value / 2) + 1)
/** 手填 / 投掷的骰值：必须是 1..生命骰面数 的整数 */
const hpDieValue = computed<number | null>(() => {
  const trimmed = hpDieInput.value.trim()
  if (!trimmed) {
    return null
  }

  const value = Number(trimmed)
  if (!Number.isInteger(value) || value < 1 || value > hitDieSides.value) {
    return null
  }

  return value
})
const hpPending = computed(() => isUpgrade.value && hpMode.value === 'custom' && hpDieValue.value === null)
const currentHitPoints = computed(() => upgradeCard.value?.sheet.combat?.hitPoints ?? 0)
const oldConModifier = computed(() => {
  const value = upgradeCard.value?.sheet.attributes?.find((item) => item.key === 'CON')?.value ?? 10
  return Math.floor((value - 10) / 2)
})
const newConModifier = computed(() => {
  const row = attributeRows.value.find((item) => item.key === 'CON')
  return Math.floor(((row?.final ?? 10) - 10) / 2)
})
const hpDieGain = computed(() =>
  hpMode.value === 'fixed' ? hpFixedGain.value : (hpDieValue.value ?? 0),
)
const toughGain = computed(() => selectedFeat.value?.id === 'tough' ? 2 * upgradeTargetLevel.value
  : previousFeats.value.some(feat => feat.id === 'tough') ? 2 : 0)
const hpGain = computed(() => {
  if (!isUpgrade.value || hpPending.value) {
    return 0
  }

  const die = hpDieGain.value
  const levelGain = Math.max(1, die + newConModifier.value) + hpTraitBonus.value
  // 属性提升把体质调整值抬高时，之前每一级也补回差值（PHB：等于当前等级）
  const retroactive = (newConModifier.value - oldConModifier.value) * (upgradeCard.value?.level ?? 0)
  return levelGain + retroactive + toughGain.value
})
const nextHitPoints = computed(() => currentHitPoints.value + hpGain.value)
const hpBreakdown = computed(() => {
  if (!isUpgrade.value || hpPending.value) {
    return ''
  }

  const die = hpDieGain.value
  const parts = [
    hpMode.value === 'fixed' ? `固定 ${hpFixedGain.value}` : `骰值 ${die}`,
    `体质 ${signed(newConModifier.value)}`,
  ]
  if (hpTraitBonus.value) parts.push(`种族或职业特性 +${hpTraitBonus.value}`)
  if (toughGain.value) parts.push(`健壮 +${toughGain.value}`)
  const retroactive = hpGain.value - Math.max(1, die + newConModifier.value) - hpTraitBonus.value - toughGain.value
  if (retroactive !== 0) {
    parts.push(`体质提升回溯 ${signed(retroactive)}`)
  }

  return parts.join(' + ')
})
const hpTraitBonus = computed(() => Number(draft.value.subraceCode === 'hill-dwarf') + Number(draft.value.classCode === 'sorcerer' && draft.value.subclassName === '龙族血脉'))
const hpReady = computed(() => !hpPending.value)

function setHpMode(mode: 'fixed' | 'custom'): void {
  hpMode.value = mode
}

/** 手填骰值：只收数字，范围由 hpDieValue 校验（1..生命骰面数） */
function setHpDieInput(raw: string): void {
  hpDieInput.value = String(raw ?? '').replace(/[^\d]/g, '').slice(0, 2)
}

/** 投自己职业的生命骰；投出来的数写进输入框，仍然可以手动改 */
async function rollHitDie(): Promise<void> {
  if (!isUpgrade.value) {
    return
  }

  try {
    const result = await request<{ total: number }>({
      url: '/api/generator/roll',
      method: 'POST',
      data: { expression: `d${hitDieSides.value}` },
      auth: false,
    })
    hpMode.value = 'custom'
    setHpDieInput(String(result.total))
  } catch {
    toast('投掷失败，检查后端是否在跑')
  }
}
const attributeSheetRow = computed<AttributeRow | null>(
  () => attributeRows.value.find((row) => row.key === attributeSheetKey.value) ?? null,
)
const attributeSheetSources = computed(() => {
  const row = attributeSheetRow.value
  if (!row) return []
  const card = upgradeCard.value
  const prior = isUpgrade.value && card?.sheet.attributes.find(a => a.key === row.key)
  const lines = row.sources.map(s => ({ ...s, base: s.label === '初始' || s.label === '原卡' }))
  if (!card || !prior) return lines
  return [
    ...attributeParts(card, prior).map(s => ({ ...s, note: '' })),
    ...lines.filter(s => !s.base),
  ]
})
const statSheetRow = computed<StatRow | null>(
  () => attributeSnapshot.value.find((row) => row.key === statSheetKey.value) ?? null,
)
/** 选中的阵营：内容还没加载完（旧草稿）时先用草稿里的名字兜底 */
const pickedAlignment = computed<AlignmentOption | null>(() => {
  const code = draft.value.alignmentCode
  if (!code) {
    return null
  }

  return (
    alignments.value.find((item) => item.code === code) ?? {
      code,
      name: draft.value.alignmentName,
    }
  )
})
/** 右侧卡片进度条：职业、种族、亚种都用同一套 */
const railOptions = computed(() => {
  switch (revisedPage.value?.kind) {
    case 'revisedClass': return railClasses
    case 'revisedSpecies': return railSpecies
    case 'revisedLineage': return revisedPage.value.groups[0].options.map(name => ({ name, code: name }))
  }
  if (isClassStep.value) {
    return classes.value
  }

  if (isRaceStep.value) {
    return races.value
  }

  if (isSubraceStep.value) {
    return subraces.value
  }

  return []
})
watch(railOptions, () => { void nextTick(measureRail) })
const railSelectedCode = computed(() => {
  switch (revisedPage.value?.kind) {
    case 'revisedClass': return draft.value.hero?.job
    case 'revisedSpecies': return draft.value.hero?.species
    case 'revisedLineage': return revisedPage.value.groups[0].selected[0]
  }
  if (isClassStep.value) {
    return draft.value.classCode
  }

  if (isRaceStep.value) {
    return draft.value.raceCode
  }

  if (isSubraceStep.value) {
    return draft.value.subraceCode
  }

  return null
})
const railSelector = computed(() =>
  isClassStep.value || revisedPage.value?.kind === 'revisedClass' ? '.class-card'
    : isRaceStep.value || revisedPage.value?.kind === 'revisedSpecies' ? '.race-card' : '.subrace-card',
)
/** 只有流程就绪后才显示底部操作栏。 */
const flowActive = computed(() => ready.value && started.value && visibleSteps.value.length > 0)
const nextLabel = computed(() => {
  if (isCoc.value && step.value === 2 && !completed.value[0]) return '填写属性与年龄'
  if (isCoc.value && step.value === 1 && completed.value[1]) return '分配技能'
  if (!isLastStep.value) {
    return '下一步'
  }

  if (!getToken()) return '登录并保存'
  if (isUpgrade.value) {
    return finishing.value ? '保存中…' : '保存升级'
  }

  return finishing.value ? '提交中…' : '完成'
})
function isStepDone(index: number): boolean {
  if (isRevised.value) return revisedPages.value[index]?.error === ''
  if (isCoc.value) {
    if (index < 2) return cocErrors.value[index] === ''
    return cocErrors.value.length > index && cocErrors.value.slice(0, index + 1).every(e => !e)
  }
  const item = visibleSteps.value[index]
  if (!item) return false
  switch (item.kind) {
    case 'class': return Boolean(classOption.value)
    case 'subclass':
      return !subclassesLoading.value && !subclassesError.value && catalogs.subclasses.loaded.value &&
        (!subclasses.value.length || (!subclassRequired.value && !upgradeGainsSubclass.value) || Boolean(draft.value.subclassCode))
    case 'race': return !racesError.value && !racesLoading.value && Boolean(raceOption.value)
    case 'subrace':
      return !subracesLoading.value && !subracesError.value && catalogs.subraces.loaded.value &&
        (!subraces.value.length || Boolean(subraceOption.value))
    case 'background':
      return backgroundReady.value && alignmentsLoaded.value &&
        (!alignments.value.length || alignments.value.some(item => item.code === draft.value.alignmentCode)) &&
        draft.value.characterName.trim().length <= 40 &&
        (draft.value.age == null || (draft.value.age >= 0 && draft.value.age <= 9999)) &&
        Boolean(backgroundOption.value) && (draft.value.backgroundCode !== CUSTOM_BACKGROUND_CODE || Boolean(draft.value.customBackground.name.trim()))
    case 'attributes': return isUpgrade.value ? asiReady.value && hpReady.value : attributesReady()
    case 'skills':
      return Boolean(classOption.value) && backgroundReady.value && catalogs.features.loaded.value &&
        !spellsLoading.value && !spellsError.value && (isUpgrade.value || skillsReady.value) &&
        featuresReady.value && spellsReady.value
    case 'equipment': return isUpgrade.value || equipmentReady.value
    default: return false
  }
}
// 同一个入口负责首次进入、恢复草稿、升级和前后切换。
watch(() => ready.value && started.value ? currentStep.value?.kind : undefined, kind => {
  if (!kind) return
  railTops.value = []
  activeRailIndex.value = 0
  alignmentSheetVisible.value = false
  attributeSheetVisible.value = false
  statSheetVisible.value = false
  void nextTick(measureRail)
  switch (kind) {
    case 'subclass':
      if (!catalogs.subclasses.loaded.value) void loadSubclasses()
      break
    case 'race':
      if (!races.value.length) void loadRaces()
      break
    case 'subrace':
      if (!catalogs.subraces.loaded.value) void loadSubraces()
      break
    case 'background':
      if (!alignmentsLoaded.value) void loadAlignments()
      void ensureBackgroundData()
      break
    case 'attributes':
      void ensureAttributeContext()
      if (!isUpgrade.value) void ensureEquipmentData()
      break
    case 'skills':
      void ensureSkillsData()
      break
    case 'equipment':
      if (!isUpgrade.value) void ensureEquipmentData()
      break
  }
})

onUnload(() => {
  if (jumpTimer) clearTimeout(jumpTimer)
  if (scrollTimer) clearTimeout(scrollTimer)
})

onLoad((options?: Record<string, string>) => {
  upgradeId.value = options?.upgrade ?? ''
  if (isUpgrade.value) uni.setNavigationBarTitle({ title: '升级' })
  void init()
})

onPageScroll((event) => {
  // 跳转动画期间不跟着滚动事件改高亮，避免来回闪
  if (jumping.value || railTops.value.length === 0) {
    return
  }

  if (scrollTimer) {
    clearTimeout(scrollTimer)
  }

  scrollTimer = setTimeout(() => {
    const threshold = event.scrollTop + 160
    let index = 0
    railTops.value.forEach((top, position) => {
      if (top <= threshold) {
        index = position
      }
    })
    activeRailIndex.value = index
  }, 60)
})

function measureRail(): void {
  const selector = railSelector.value
  if (!railOptions.value.length) {
    railTops.value = []
    return
  }

  const query = uni.createSelectorQuery()
  query.selectAll(selector).boundingClientRect()
  query.selectViewport().scrollOffset(() => {})
  query.exec((result) => {
    const rects = (result?.[0] ?? []) as Array<{ top: number }>
    const scrollTop = (result?.[1]?.scrollTop ?? 0) as number
    railTops.value = rects.map((rect) => rect.top + scrollTop)
  })
}

function scrollToRail(index: number): void {
  jumping.value = true
  activeRailIndex.value = index

  if (jumpTimer) {
    clearTimeout(jumpTimer)
  }

  jumpTimer = setTimeout(() => {
    jumping.value = false
  }, 420)

  // 每次点击都现量一次，避免图片加载 / 步骤切换后缓存的位置过期
  const query = uni.createSelectorQuery()
  query.selectAll(railSelector.value).boundingClientRect()
  query.selectViewport().scrollOffset(() => {})
  query.exec((result) => {
    const rects = (result?.[0] ?? []) as Array<{ top: number }>
    const scrollTop = (result?.[1]?.scrollTop ?? 0) as number
    const rect = rects[index]
    if (!rect) {
      measureRail()
      return
    }

    const isDesktop = uni.getSystemInfoSync().windowWidth >= 900
    uni.pageScrollTo({
      scrollTop: Math.max(0, rect.top + scrollTop - (isDesktop ? 96 : 24)),
      duration: 300,
    })
  })
}

async function restoreCatalogs() {
  await Promise.all([
    loadSubclasses(), loadAlignments(), ensureAttributeContext(), ensureSkillsData(), ensureEquipmentData(),
  ])
}

async function init(): Promise<void> {
  loadDevMode()

  // 升级模式：不读本地草稿，直接从原卡把数据填进来，流程与排版照旧
  if (upgradeId.value) {
    upgradeLoadError.value = ''
    await initUpgrade()
    return
  }

  const restored = loadDraft()
  if (restored) {
    draft.value = restored
  }

  await loadSystems()
  if (systemsError.value) return

  if (draft.value.systemCode && !systems.value.some(item => item.code === draft.value.systemCode && item.available)) {
    draft.value.systemCode = null
    draft.value.classCode = null
    draft.value.className = ''
  }

  if (draft.value.systemCode) {
    await Promise.all([loadFlow(), isRevised.value || isCoc.value ? undefined : loadClasses()])
    started.value = !draft.value.atRulebook

    if (visibleSteps.value.length) restoreCreationStep(draft.value.stepId, draft.value.stepKind)
  } else {
    draft.value.step = 1
  }

  if (restored && draft.value.systemCode && draft.value.classCode && started.value && !flowError.value) {
    await restoreCatalogs()
  }

  // 这一步不展示子职（1 级不需要选）时，把可能残留的预选清掉，免得卡面带着一个用不上的子职
  if (!classesError.value && subclassStepHidden.value) {
    draft.value.subclassCode = null
    draft.value.subclassName = ''
  }

  ready.value = true
}

/**
 * 升级模式：读原卡 → 把数据铺进草稿 → 照车卡流程同一套步骤走一遍，最后存回原卡。
 * 排版、步骤、面板全部复用，不做另一套界面。
 */
async function initUpgrade(): Promise<void> {
  await loadSystems()
  if (systemsError.value) return

  const card = await request<CharacterDetail>({ url: `/api/characters/${upgradeId.value}` }).catch(() => null)
  if (!card) {
    leaveUnavailableUpgrade('读不到这张卡')
    return
  }

  if (card.systemCode === 'coc7') {
    leaveUnavailableUpgrade('调查员不使用职业等级升级')
    return
  }
  if (card.level >= 20) {
    leaveUnavailableUpgrade('已经 20 级了，不能再升')
    return
  }

  upgradeCard.value = card
  if (card.systemCode === 'dnd5r') return
  try {
    draft.value = await buildDraftFromCard(card)
  } catch (err) {
    upgradeLoadError.value = err instanceof Error ? err.message : '升级资料读取失败'
    return
  }

  // 属性值提升的等级按职业表来（战士 6/14、游荡者 10 级也有）
  asiMode.value = 'plus2'
  asiPlus2.value = null
  asiPlus1.value = []
  hpMode.value = 'fixed'
  hpDieInput.value = ''
  await Promise.all([loadClassLevels(), loadFlow()])
  if (!classLevels.value || flowError.value) {
    upgradeLoadError.value = '职业等级或升级流程加载失败'
    return
  }

  // 升级时可能直接落在「决定属性」：先把种族 / 亚种加值准备好，
  // 否则属性页会先按「没有加值」算一遍，保存时把种族加值丢掉。
  await Promise.all([ensureAttributeContext(), ensureSkillsData()])
  if (preparesFromList.value) restorePreparedPicks()

  started.value = true
  draft.value.step = 1
  ready.value = true
}

function leaveUnavailableUpgrade(message: string): void {
  if (getCurrentPages().length <= 1) {
    upgradeLoadError.value = message
    return
  }

  toast(message)
  uni.navigateBack({ fail: () => { upgradeLoadError.value = message } })
}

/** 升级时读职业表：需要知道哪几级有「属性值提升」（不同职业不一样）。 */
async function loadClassLevels(): Promise<void> {
  classLevels.value = null
  const code = draft.value.classCode
  if (!code) {
    return
  }

  try {
    classLevels.value = await request<ClassLevels>({
      url: `/api/classes/${encodeURIComponent(code)}/levels`,
      auth: false,
    })
  } catch {
    classLevels.value = null
  }
}

/** 把一张已存在的卡（卡面存的是最终属性）还原成车卡草稿：名称、职业、种族、背景、技能、法术、描述都填好。 */
async function buildDraftFromCard(card: CharacterDetail): Promise<CreateDraft> {
  const next = emptyDraft()
  const systemCode = card.systemCode || 'dnd5e'
  next.systemCode = systemCode
  next.upgradeCardId = card.id
  next.upgradeFromLevel = card.level

  next.characterName = card.name ?? ''
  next.gender = card.sheet.gender ?? ''
  next.age = card.age ?? null
  next.height = card.sheet.height ?? ''
  next.weight = card.sheet.weight ?? ''
  next.appearance = card.sheet.appearance ?? ''
  next.trait = card.sheet.personality?.trait ?? ''
  next.ideal = card.sheet.personality?.ideal ?? ''
  next.bond = card.sheet.personality?.bond ?? ''
  next.flaw = card.sheet.personality?.flaw ?? ''

  draft.value.systemCode = systemCode
  await Promise.all([loadClasses(), loadAlignments(), ensureBackgroundData()])
  if (classesError.value || racesError.value || alignmentsError.value || !backgroundReady.value) {
    throw new Error('升级资料读取失败')
  }

  const klass = classes.value.find((item) => item.name === (card.className === '邪术师' ? '魔契师' : card.className)) ?? null
  next.classCode = klass?.code ?? null
  next.className = card.className ?? ''

  const race = races.value.find(item => item.name === card.raceName)
  if (!klass || (card.raceName && !race)) throw new Error('原卡职业或种族不在当前规则书中')
  draft.value.classCode = next.classCode
  draft.value.raceCode = race?.code ?? null
  await Promise.all([catalogs.subclasses.load(), catalogs.subraces.load()])
  if (subclassesError.value || subracesError.value) throw new Error('子职或亚种读取失败')
  const subclass = subclasses.value.find((item) => item.name === card.subclassName) ?? null
  next.subclassCode = subclass?.code ?? null
  next.subclassName = card.subclassName ?? ''
  if (klass && subclass) {
    next.classStates[klass.code] = { subclassCode: subclass.code, subclassName: subclass.name }
  }

  next.raceCode = race?.code ?? null
  next.raceName = card.raceName ?? ''
  const subrace = subraces.value.find((item) => item.name === card.subraceName) ?? null
  next.subraceCode = subrace?.code ?? null
  next.subraceName = card.subraceName ?? ''

  const background = backgroundCatalog.value.find((item) => item.name === card.sheet.backgroundName) ?? null
  if (background) {
    next.backgroundCode = background.id
    next.backgroundName = background.name
  } else if (card.sheet.backgroundName) {
    next.backgroundCode = CUSTOM_BACKGROUND_CODE
    next.backgroundName = card.sheet.backgroundName
    next.customBackground = {
      name: card.sheet.backgroundName,
      description: '',
      skills: [],
      tools: '',
      languageCount: 0,
      equipment: '',
      featureName: card.sheet.backgroundFeatureName ?? '',
      featureText: card.sheet.backgroundFeatureText ?? '',
    }
  }

  const alignment = alignments.value.find((item) => item.name === card.alignmentName) ?? null
  next.alignmentCode = alignment?.code ?? null
  next.alignmentName = card.alignmentName ?? ''

  for (const attribute of card.sheet.attributes ?? []) {
    next.attributeValues[attribute.key] = attribute.value
  }

  next.selectedSkills = (card.sheet.skills ?? []).map((skill) => skill.name)
  next.featureChoices = { ...(card.sheet.featureChoices ?? {}) }
  return next
}

async function loadSystems(): Promise<void> {
  systemsError.value = false
  try {
    systems.value = await request<GameSystem[]>({ url: '/api/systems', auth: false })
  } catch {
    systemsError.value = true
  }
}

/** 职业配图完全来自内容配置（generator.xlsx 的 imageUrl），没配就显示主色块。 */
function coverFor(option: ClassOption): string {
  return (option.imageUrl ?? '').trim()
}

/** 子职配图来自 子职.xlsx 的 imageUrl；没配时显示主色块。 */
function subclassCover(option: SubclassOption): string {
  return (option.imageUrl ?? '').trim()
}

async function loadSubclasses(): Promise<void> {
  await catalogs.subclasses.load()
  if (!catalogs.subclasses.loaded.value) return
  if (draft.value.subclassCode && !subclasses.value.some(item => item.code === draft.value.subclassCode)) {
    draft.value.subclassCode = null
    draft.value.subclassName = ''
  }
  syncClassState()
}

/** 把当前职业的子职选择存进该职业自己的位置，来回切职业时不丢。 */
function syncClassState(): void {
  const code = draft.value.classCode
  if (!code) {
    return
  }

  draft.value.classStates[code] = {
    subclassCode: draft.value.subclassCode,
    subclassName: draft.value.subclassName,
  }
}

async function loadRaces(): Promise<void> {
  await catalogs.races.load()
  if (catalogs.races.loaded.value && draft.value.raceCode && !raceOption.value) {
    draft.value.raceCode = draft.value.subraceCode = null
    draft.value.raceName = draft.value.subraceName = ''
  }
}

function pickRace(option: RaceOption): void {
  if (draft.value.raceCode !== option.code) {
    draft.value.selectedSkills = []
    draft.value.selectedLanguages = []
    // 换种族后，之前选的亚种和自选属性加值都不再适用
    draft.value.subraceCode = null
    draft.value.subraceName = ''
    draft.value.attributeChoices = { ...draft.value.attributeChoices, race: [] }
  }

  draft.value.raceCode = option.code
  draft.value.raceName = option.name
}

async function loadSubraces(): Promise<void> {
  await catalogs.subraces.load()
  if (catalogs.subraces.loaded.value && draft.value.subraceCode && !subraceOption.value) {
    draft.value.subraceCode = null
    draft.value.subraceName = ''
  }
}

function pickSubrace(option: SubraceOption): void {
  draft.value.subraceCode = option.code
  draft.value.subraceName = option.name
}

/* ---------------- 决定背景：阵营九宫格 ---------------- */

async function loadAlignments(): Promise<void> {
  await catalogs.alignments.load()
  if (alignmentsLoaded.value && draft.value.alignmentCode &&
    !alignments.value.some(item => item.code === draft.value.alignmentCode)) {
    draft.value.alignmentCode = null
    draft.value.alignmentName = ''
  }
}

const alignmentIcons: Record<string, string> = {
  守序善良: 'lawful-good', 中立善良: 'neutral-good', 混乱善良: 'chaotic-good',
  守序中立: 'lawful-neutral', 绝对中立: 'true-neutral', 混乱中立: 'chaotic-neutral',
  守序邪恶: 'lawful-evil', 中立邪恶: 'neutral-evil', 混乱邪恶: 'chaotic-evil',
}
const alignmentOptions = computed<AlignmentOption[]>(() => {
  if (!isRevised.value) return alignments.value
  const group = revisedPage.value?.groups.find(g => g.title === '阵营')
  return group?.options.map(name => ({ code: name, name, iconUrl: '/static/alignments/' + alignmentIcons[name] + '.svg' })) ?? []
})
const selectedAlignment = computed(() => isRevised.value ? revised.value?.payload.alignmentName : draft.value.alignmentCode)
function openAlignmentSheet(): void {
  if (isRevised.value) {
    alignmentSheetVisible.value = true
    return
  }
  if (!alignments.value.length) {
    void loadAlignments()
    return
  }

  // 九宫格里每格都能点「i」看解释，先把词条拉一遍
  void ensureKeywords()
  alignmentSheetVisible.value = true
}

function closeAlignmentSheet(): void {
  alignmentSheetVisible.value = false
}

function pickAlignment(option: AlignmentOption): void {
  if (isRevised.value && draft.value.hero) {
    draft.value.hero.picks.阵营 = [option.name]
  } else {
    draft.value.alignmentCode = option.code
    draft.value.alignmentName = option.name
  }
  alignmentSheetVisible.value = false
  persistDraft()
}

function hasAlignmentKeyword(name: string): boolean {
  return isRevised.value || Boolean(findKeyword(name))
}

function openAlignmentKeyword(option: AlignmentOption): void {
  if (isRevised.value) return revisedDetails(option.name, '阵营')
  if (!findKeyword(option.name)) {
    return
  }

  openKeyword(option.name)
}

function markAlignmentIconFailed(code: string): void {
  failedAlignmentIcons.value[code] = true
}

/* ---------------- 决定属性 ---------------- */

function signed(value: number): string {
  return value >= 0 ? `+${value}` : String(value)
}

/** 六项都填了、需要自选的加值也选完了，才能进入下一步 */
function attributesReady(): boolean {
  const rows = attributeRows.value
  if (!rows.length || rows.some((row) => row.base <= 0 || row.limitError)) {
    return false
  }

  if (draft.value.houseRuleAbilityScores) {
    return Boolean(housePlus2.value && housePlus1.value && housePlus2.value !== housePlus1.value)
  }

  if (raceChoice.value) {
    return chosenRaceChoices.value.length === raceChoice.value.count &&
      chosenRaceChoices.value.every(key => isRaceChoiceAllowed(key))
  }

  return true
}

/** 投掷：4d6 取高 3 给六个数，直接填进六项；之后怎么改都随你 */
async function rollAttributeValues(): Promise<void> {
  // 升级时属性不能重投
  if (isUpgrade.value) {
    return
  }

  if (attributeRolling.value) {
    return
  }

  attributeRolling.value = true
  attributeError.value = false

  try {
    const code = draft.value.systemCode ?? 'dnd5e'
    const result = await request<AbilityScoresResponse>({
      url: '/api/generator/ability-scores',
      method: 'POST',
      data: { systemCode: code, method: 'roll' },
    })

    const values: Record<string, number> = { ...draft.value.attributeValues }
    for (const item of result.attributes ?? []) {
      values[item.key] = item.base
    }

    draft.value.attributeValues = values
    persistDraft()
  } catch {
    attributeError.value = true
    toast('投掷失败，检查后端是否在跑')
  } finally {
    attributeRolling.value = false
  }
}

/** 卡片上直接改初始数值；清空或 0 都算没填 */
function setAttributeValue(key: string, raw: string): void {
  // 升级时属性不能手改，只有职业表的「属性值提升」能加值
  if (isUpgrade.value) {
    return
  }

  const value = Number(raw)
  const next = { ...draft.value.attributeValues }
  if (!Number.isFinite(value) || value <= 0) {
    delete next[key]
  } else {
    next[key] = Math.min(99, Math.floor(value))
  }

  draft.value.attributeValues = next
}

/** 进入这一步时先把种族 / 亚种内容准备好，属性本身留空等玩家自己填 */
async function ensureAttributeContext(): Promise<void> {
  if (!races.value.length) {
    await loadRaces()
  }

  if (draft.value.raceCode && !catalogs.subraces.loaded.value) {
    await loadSubraces()
  }
}

function openAttributeSheet(key: string): void {
  attributeSheetKey.value = key
  attributeSheetVisible.value = true
}

function closeAttributeSheet(): void {
  attributeSheetVisible.value = false
}

function openStatSheet(key: string): void {
  statSheetKey.value = key
  statSheetVisible.value = true
}

function closeStatSheet(): void {
  statSheetVisible.value = false
}

/** 半精灵「任选两项 +1」：点一下选中，再点取消 */
function isRaceChoiceAllowed(key: string): boolean {
  return draft.value.raceCode !== 'half-elf' || key !== 'CHA'
}
function toggleRaceChoice(key: string): void {
  if (!raceChoice.value) {
    return
  }

  const chosen = [...chosenRaceChoices.value]
  const index = chosen.indexOf(key)
  if (index >= 0) {
    chosen.splice(index, 1)
  } else if (!isRaceChoiceAllowed(key)) {
    toast('半精灵需在魅力以外的属性中选择')
    return
  } else if (chosen.length < raceChoice.value.count) {
    chosen.push(key)
  } else {
    toast(`最多选 ${raceChoice.value.count} 项，先取消一个`)
    return
  }

  draft.value.attributeChoices = { ...draft.value.attributeChoices, race: chosen }
  persistDraft()
}

/** 可选规则：+2 / +1 各挑一项，不能是同一项 */
function pickHouseBonus(slot: 'housePlus2' | 'housePlus1', key: string): void {
  const choices = { ...draft.value.attributeChoices }
  const other = slot === 'housePlus2' ? choices['housePlus1']?.[0] : choices['housePlus2']?.[0]
  if (other === key) {
    toast('+2 和 +1 不能是同一项')
    return
  }

  choices[slot] = choices[slot]?.[0] === key ? [] : [key]
  draft.value.attributeChoices = choices
  persistDraft()
}

/** 可选规则：所有种族改用「任意两项 +2 / +1」，替换各族的固定属性加值。 */
const HOUSE_RULE_BONUS = '[属性值加成]：任意两项 +2 / +1'

/* ---------------- 背景详情 / 技能 / 语言 / 职业特性 / 装备 / 描述 ---------------- */

const FEATURE_LABELS: Record<string, string> = {
  fightingStyle: '战斗风格',
  circleLand: '结社地形',
  additionalFightingStyle: '额外战斗风格',
  favoredEnemy6: '宿敌（6 级）',
  favoredEnemy14: '宿敌（14 级）',
  naturalExplorer6: '自然探索者（6 级）',
  naturalExplorer10: '自然探索者（10 级）',
  favoredEnemy: '宿敌',
  naturalExplorer: '自然探索者',
}

const backgroundDetailVisible = ref(false)
const backgroundDetailItem = ref<BackgroundDetail | null>(null)
const backgroundDetailMotion = usePopupMotion(() => backgroundDetailVisible.value)

const isSkillsStep = computed(() => currentStep.value?.kind === 'skills')
const isEquipmentStep = computed(() => currentStep.value?.kind === 'equipment')

const classOption = computed<ClassOption | null>(
  () => classes.value.find((item) => item.code === draft.value.classCode) ?? null,
)
const CUSTOM_BACKGROUND_CODE = 'custom'
const backgroundOption = computed<BackgroundDetail | null>(() => {
  const custom = draft.value.customBackground
  if (draft.value.backgroundCode === CUSTOM_BACKGROUND_CODE) {
    return {
      id: CUSTOM_BACKGROUND_CODE,
      name: custom.name || '自定义背景',
      description: custom.description,
      detail: '',
      skills: custom.skills,
      tools: custom.tools,
      languageCount: custom.languageCount,
      equipment: custom.equipment,
      featureName: custom.featureName,
      featureText: custom.featureText,
    }
  }

  return backgroundCatalog.value.find((item) => item.id === draft.value.backgroundCode) ?? null
})

const clericArmors = computed(() => (equipmentCatalog.value?.armor ?? []).filter(item =>
  ['scale', 'leather'].includes(item.id) || (item.id === 'chain' && originalArmor.value.has('重甲'))))
const druidExtras = ['木盾', ...simpleWeaponNames]
const clericExtras = ['轻弩与20支弩矢', ...simpleWeaponNames]
const equipmentKits = computed<EquipmentKit[]>(() => equipmentCatalog.value?.kits ?? [])
/** 选中的起始套装：草稿里记的 kitId 找不到就用第一套 */
const selectedKit = computed<EquipmentKit | null>(() => {
  const kits = equipmentKits.value
  if (!kits.length) {
    return null
  }

  if (draft.value.classCode === 'bard') {
    return { ...kits[0], armorId: 'leather', shield: false, pack: draft.value.bardPack, defaultWeaponId: 'rapier' }
  }
  if (draft.value.classCode === 'druid') {
    return { ...kits[0], armorId: 'leather', pack: '探索者包', defaultWeaponId: 'scimitar',
      shield: !simpleWeaponNames.includes(draft.value.druidExtra) }
  }
  if (draft.value.classCode === 'cleric') {
    const hammer = domainWeapons.value.length || draft.value.raceCode === 'dwarf'
    return {
      ...kits[0], shield: true, pack: draft.value.clericPack,
      armorId: clericArmors.value.find(item => item.id === draft.value.clericArmor)?.id ?? 'scale',
      weaponIds: hammer ? ['mace', 'warhammer'] : ['mace'], defaultWeaponId: 'mace',
    }
  }
  return kits.find((kit) => kit.kitId === draft.value.equipmentKitId) ?? kits[0]
})
const armorOption = computed(() => {
  const kit = selectedKit.value
  if (!kit?.armorId) {
    return null
  }

  return equipmentCatalog.value?.armor.find((item) => item.id === kit.armorId) ?? null
})
const weaponOptions = computed<WeaponOption[]>(() => {
  const kit = selectedKit.value
  if (!kit) {
    return []
  }

  if (draft.value.classCode === 'bard') {
    const blades = equipmentCatalog.value?.weapons.filter(item => ['rapier', 'longsword'].includes(item.id)) ?? []
    return [...blades, ...simpleWeaponOptions]
  }
  if (draft.value.classCode === 'druid') {
    const blade = equipmentCatalog.value?.weapons.find(weapon => weapon.id === 'scimitar')
    return blade ? [blade, ...druidMeleeOptions] : druidMeleeOptions
  }
  const ids = draft.value.classCode === 'wizard' ? equipmentKits.value.map(option => option.defaultWeaponId) : kit.weaponIds
  return ids
    .map((id) => equipmentCatalog.value?.weapons.find((weapon) => weapon.id === id))
    .filter((weapon): weapon is WeaponOption => Boolean(weapon))
    .map(weapon => draft.value.classCode === 'cleric' && weapon.id === 'mace' ? { ...weapon, name: '硬头锤' } : weapon)
})
const selectedWeapon = computed<WeaponOption | null>(() => {
  const weapons = weaponOptions.value
  if (!weapons.length) {
    return null
  }

  const id = draft.value.equipmentWeaponId
  const found = id ? weapons.find((weapon) => weapon.id === id) : null
  const fallback =
    weapons.find((weapon) => weapon.id === selectedKit.value?.defaultWeaponId) ?? weapons[0]
  return found ?? fallback
})

/** 套装卡片的副标题：护甲 · 盾 · 武器 */
function kitSummary(kit: EquipmentKit): string {
  const parts: string[] = []
  const armor = equipmentCatalog.value?.armor.find((item) => item.id === kit.armorId)
  parts.push(armor?.name ?? '无甲')
  if (kit.shield) {
    parts.push('盾')
  }

  const weapons = kit.weaponIds
    .map((id) => equipmentCatalog.value?.weapons.find((weapon) => weapon.id === id)?.name)
    .filter(Boolean)
  if (weapons.length) {
    parts.push(weapons.join(' / '))
  }
  if (kit.pack) {
    parts.push(kit.pack)
  }

  return parts.join(' · ')
}

/** 背景 + 种族直接给的技能，不可再选 */
const grantedSkills = computed(
  () => new Set<string>([...(backgroundOption.value?.skills ?? []), ...(raceOption.value?.skills ?? [])]),
)
const skillPickCount = computed(
  () => (classOption.value?.skillChoiceCount ?? 0) + (raceOption.value?.skillChoiceCount ?? 0),
)
/** 技能选项上方的提示：带 [] 的关键词交给 KeywordText 渲染 */
const skillHintText = computed(() => {
  const count = classOption.value?.skillChoiceCount ?? 0
  const race = raceOption.value
  const racePart = race && race.skillChoiceCount > 0 ? ` + ${race.skillChoiceCount}（种族自选）` : ''
  return `自选 ${count} 项技能${racePart}`
})
const allowedSkillNames = computed(() => {
  const allowed = new Set(classOption.value?.skillOptions ?? [])
  if (draft.value.classCode === 'bard' || (raceOption.value?.skillChoiceCount ?? 0) > 0) {
    for (const skill of skillCatalog.value) {
      allowed.add(skill.name)
    }
  }

  return allowed
})
const skillRows = computed(() =>
  skillCatalog.value.map((skill) => ({
    ...skill,
    granted: grantedSkills.value.has(skill.name),
    chosen: draft.value.selectedSkills.includes(skill.name),
    selectable: allowedSkillNames.value.has(skill.name),
  })),
)
const skillsReady = computed(() => draft.value.selectedSkills.length === skillPickCount.value &&
  draft.value.selectedSkills.every(name => allowedSkillNames.value.has(name) && !grantedSkills.value.has(name)) &&
  (draft.value.classCode === 'bard' || draft.value.selectedSkills.filter(name => !classOption.value?.skillOptions.includes(name)).length <= (raceOption.value?.skillChoiceCount ?? 0)))

const thirdCaster = computed(() => ['奥法骑士', '诡术师'].includes(draft.value.subclassName))
const spellClass = computed(() => thirdCaster.value ? 'wizard' : draft.value.classCode)
function isCareerSpell(note?: string | null): boolean {
  return ['书之魔契', '链之魔契', '远古奥秘之书', '自然侍僧', '幻术学派'].includes(note ?? '')
}
const originalSpells = computed(() => upgradeCard.value?.sheet.spells ?? [])
const originalSpellNames = computed(() => new Set(originalSpells.value.filter(spell => !isFeatSpell(spell.note) && !isCareerSpell(spell.note)).map(spell => spell.name)))
const replacementFrom = ref('')
const replacementTo = ref('')
const unrestrictedSpellNote = '不限学派'
const thirdCasterSchools = computed(() => draft.value.subclassCode === 'arcane-trickster'
  ? ['惑控', '幻术'] : ['防护', '塑能'])
const canReplaceSpell = computed(() => isUpgrade.value &&
  (thirdCaster.value || ['bard', 'ranger', 'sorcerer', 'warlock'].includes(draft.value.classCode ?? '')))
const replacementPool = computed(() => spellCatalog.value.filter(spell => spell.level > 0 &&
  spell.level <= spellPlan.value.maxLevel && !originalSpellNames.value.has(spell.name) &&
  !draft.value.selectedSpells.includes(spell.name) && !bonusPicks.value.includes(spell.name)))

function unrestrictedReplacement(spell: { name: string; note?: string | null }): boolean {
  if (!thirdCaster.value) return true
  const school = spellCatalog.value.find(row => row.name === spell.name)?.school
  return spell.note === unrestrictedSpellNote || Boolean(school && !thirdCasterSchools.value.includes(school))
}
const isSecret = (note?: string | null) => note === '魔法奥秘' || note === '额外魔法奥秘'
const replaceableSpells = computed(() => {
  if (!canReplaceSpell.value) return []
  return originalSpells.value.filter(spell => spell.level > 0 &&
    (!spell.note || spell.note === unrestrictedSpellNote || isSecret(spell.note)) &&
    spell.level <= spellPlan.value.maxLevel &&
    (isSecret(spell.note) || spellCatalog.value.some(item => item.name === spell.name && item.level === spell.level)) &&
    replacementPool.value.some(candidate => unrestrictedReplacement(spell) || thirdCasterSchools.value.includes(candidate.school))).sort(compareSpells)
})
const replacementSource = computed(() => replaceableSpells.value.find(item => item.name === replacementFrom.value))
const canUseAnyReplacementSchool = computed(() => Boolean(replacementSource.value && unrestrictedReplacement(replacementSource.value)))
const replacementRows = computed(() => replacementSource.value
  ? replacementPool.value.filter(spell => canUseAnyReplacementSchool.value || thirdCasterSchools.value.includes(spell.school))
  : [])
watch(replaceableSpells, options => {
  if (replacementFrom.value && !options.some(row => row.name === replacementFrom.value)) {
    replacementFrom.value = ''
    replacementTo.value = ''
  }
})
function pickReplacementFrom(name: string): void {
  replacementFrom.value = replacementFrom.value === name ? '' : name
  replacementTo.value = ''
}
function pickReplacementTo(name: string): void {
  if (replacementRows.value.some(row => row.name === name)) {
    replacementTo.value = replacementTo.value === name ? '' : name
  }
}
const spellReplacementReady = computed(() => !replacementFrom.value ||
  replacementRows.value.some(spell => spell.name === replacementTo.value))
function progression(level: number) {
  const klass = classOption.value
  const stat = klass?.preparedStat || (draft.value.classCode === 'paladin' ? 'CHA' : 'WIS')
  return spellProgression(draft.value.classCode ?? '', draft.value.subclassName, level, klass?.cantripsKnown ?? 0, modifierOf(stat))
}
const bonusPicks = ref<string[]>([])
const spellAward = computed(() => {
  if (!isUpgrade.value) return null
  const level = upgradeTargetLevel.value
  if (draft.value.classCode === 'bard' && ([10, 14, 18].includes(level) || (level === 6 && draft.value.subclassCode === 'lore'))) {
    return { name: level === 6 ? '额外魔法奥秘' : '魔法奥秘', count: 2, level: 0 }
  }
  if (draft.value.classCode === 'warlock' && [11, 13, 15, 17].includes(level)) {
    return { name: '玄奥秘法', count: 1, level: (level + 1) / 2 }
  }
  return null
})
const subclassSpellTables: Record<string, Record<string, string[]>> = subclassSpells
const unlockedLevel = computed(() => isUpgrade.value ? upgradeTargetLevel.value : 1)
const automaticSpells = computed(() => {
  const klass = draft.value.classCode
  if (klass === 'wizard') {
    const school = draft.value.subclassCode
    const grant = school === 'necromancy' && unlockedLevel.value >= 6 ? { name: '活化死尸', level: 3 }
      : school === 'transmutation' && unlockedLevel.value >= 10 ? { name: '变形术', level: 4 } : null
    return grant && !originalSpellNames.value.has(grant.name) ? [{ ...grant, note: null }] : []
  }
  return grantedSpells(draft.value.className, draft.value.subclassName, unlockedLevel.value,
    draft.value.featureChoices.circleLand)
})
const automaticNames = computed(() => new Set(automaticSpells.value.map(item => item.name)))
const circleTerrains = ['极地', '海岸', '荒漠', '森林', '草原', '山地', '沼泽', '幽暗地域']
const needsCircleTerrain = computed(() => draft.value.subclassCode === 'circle-land' && unlockedLevel.value >= 3 &&
  !upgradeCard.value?.sheet.featureChoices?.circleLand)
const spellPlan = computed(() => progression(isUpgrade.value ? upgradeTargetLevel.value : 1))
const cantripLimit = computed(() => {
  if (!isUpgrade.value) return classOption.value?.cantripsKnown ?? 0
  if (draft.value.classCode === 'cleric') {
    // 旧光明领域卡可能把光亮术算在普通戏法里，升级时补回空出的名额。
    const regular = originalSpells.value.filter(spell => !spell.level && !spell.note && !automaticNames.value.has(spell.name))
    return Math.max(0, spellPlan.value.cantrips - regular.length)
  }
  const extra = draft.value.subclassCode === 'circle-land' && upgradeTargetLevel.value === 2 ? 1 : 0
  return spellPlan.value.cantrips - progression(upgradeTargetLevel.value - 1).cantrips + extra
})
const preparesFromList = computed(() => ['cleric', 'druid'].includes(draft.value.classCode ?? '') ||
  (draft.value.classCode === 'paladin' && unlockedLevel.value >= 2))
function restorePreparedPicks(): void {
  draft.value.selectedSpells = originalSpells.value
    .filter(spell => isPreparedPick(spell) && !automaticNames.value.has(spell.name))
    .map(spell => spell.name)
}
const spellLimit = computed(() => {
  if (preparesFromList.value) return spellPlan.value.spells
  const klass = classOption.value
  if (!isUpgrade.value) return klass?.spellsKnown || (klass?.preparedStat ? Math.max(1, modifierOf(klass.preparedStat) + 1) : 0)
  const growth = spellPlan.value.spells - progression(upgradeTargetLevel.value - 1).spells
  return spellAward.value?.name === '魔法奥秘' ? growth - spellAward.value.count : growth
})
const wizardLimit = computed(() => draft.value.classCode === 'wizard' && !isUpgrade.value
  ? Math.min(spellLimit.value, preparationLimit(1, modifierOf('INT'))) : 0)
function toggleWizardPrepared(name: string): void {
  const list = draft.value.wizardPrepared
  if (list.includes(name)) draft.value.wizardPrepared = list.filter(item => item !== name)
  else if (list.length < wizardLimit.value) list.push(name)
  else toast('请先取消一个已准备的法术')
}
const preparedNote = computed(() => {
  if (draft.value.classCode === 'wizard') {
    if (!isUpgrade.value) return `选择 6 个一环法术，从书中准备 ${wizardLimit.value} 个。另选 3 个戏法，戏法不占准备名额。`
    const bonus = automaticSpells.value.length ? `${draft.value.subclassName}额外获得「${automaticSpells.value[0].name}」。` : ''
    return `${bonus}免费抄入 2 个法术，长休后可从法术书重新准备。当前准备上限为 ${preparationLimit(unlockedLevel.value, modifierOf('INT'))} 个。`
  }
  if (preparesFromList.value) return preparationHint(spellLimit.value, draft.value.className)
  if (draft.value.classCode === 'bard') return '已知法术无需每日准备。升级时至多替换一个非戏法，新法术须来自吟游诗人法表。'
  const stat = classOption.value?.preparedStat
  if (!stat) return ''
  const level = isUpgrade.value ? upgradeTargetLevel.value : 1
  return `可准备 ${Math.max(1, modifierOf(stat) + level)} 个法术（${stat}调整值 + 职业等级，至少 1 个）。`
})
const availableSpells = computed(() => spellCatalog.value.filter(spell =>
  ((preparesFromList.value && spell.level > 0) || !originalSpellNames.value.has(spell.name)) && !automaticNames.value.has(spell.name) && !bonusPicks.value.includes(spell.name) && spell.name !== replacementTo.value && spell.level <= spellPlan.value.maxLevel))
const cantripRows = computed(() => availableSpells.value.filter(spell =>
  !spell.level && !currentCareerPicks('natureCantrip').includes(spell.name))
  .map(spell => ({ ...spell, chosen: draft.value.selectedCantrips.includes(spell.name) })))
const spellRows1 = computed(() => availableSpells.value.filter(spell => spell.level > 0)
  .map(spell => ({ ...spell, chosen: draft.value.selectedSpells.includes(spell.name) })))
const awardRows = computed(() => {
  const award = spellAward.value
  if (!award) return []
  const list = award.level ? spellCatalog.value : bonusCatalog.value
  return list.filter(spell =>
    (award.level ? spell.level === award.level : spell.level <= spellPlan.value.maxLevel) &&
    !originalSpellNames.value.has(spell.name) && !draft.value.selectedSpells.includes(spell.name) &&
    !draft.value.selectedCantrips.includes(spell.name) && spell.name !== replacementTo.value)
})
function pickAward(name: string): void {
  if (bonusPicks.value.includes(name)) bonusPicks.value = bonusPicks.value.filter(item => item !== name)
  else if (bonusPicks.value.length < (spellAward.value?.count ?? 0)) bonusPicks.value.push(name)
}
const thirdCasterHint = computed(() => {
  if (!thirdCaster.value || !isUpgrade.value) return ''
  const schools = draft.value.subclassCode === 'eldritch-knight' ? '防护、塑能' : '惑控、幻术'
  const level = upgradeTargetLevel.value
  if (level === 3) return (draft.value.subclassCode === 'arcane-trickster' ? '戏法须包含法师之手。' : '') + `三个一环法术中至少两项来自${schools}学派。`
  return spellLimit.value && ![8, 14, 20].includes(level) ? `本级新增法术须来自${schools}学派。` : ''
})
function validThirdCasterPicks(): boolean {
  if (!thirdCaster.value || !isUpgrade.value) return true
  const level = upgradeTargetLevel.value
  const trickster = draft.value.subclassCode === 'arcane-trickster'
  if (trickster && level === 3 && !draft.value.selectedCantrips.includes('法师之手')) return false
  const schools = thirdCasterSchools.value
  const unrestricted = [3, 8, 14, 20].includes(level) ? 1 : 0
  return spellRows1.value.filter(row => row.chosen && !schools.includes(row.school)).length <= unrestricted
}
const spellsReady = computed(() =>
  (!wizardLimit.value || (new Set(draft.value.wizardPrepared).size === wizardLimit.value &&
    draft.value.wizardPrepared.every(name => draft.value.selectedSpells.includes(name)))) &&
  spellReplacementReady.value && validThirdCasterPicks() && bonusPicks.value.length === (spellAward.value?.count ?? 0) &&
  bonusPicks.value.every(name => awardRows.value.some(row => row.name === name)) &&
  draft.value.selectedCantrips.length === cantripLimit.value &&
  draft.value.selectedSpells.length === spellLimit.value &&
  draft.value.selectedCantrips.every(name => cantripRows.value.some(row => row.name === name)) &&
  draft.value.selectedSpells.every(name => spellRows1.value.some(row => row.name === name)))
const spellHintText = computed(() => [preparedNote.value, thirdCasterHint.value].filter(Boolean).join(' '))

const druidLanguages = computed(() => draft.value.classCode === 'druid' ? ['德鲁伊语'] : [])
const druidTools = computed(() => draft.value.classCode === 'druid' ? ['草药工具'] : [])
const grantedLanguages = computed(() => [...(raceOption.value?.languages ?? []), ...druidLanguages.value])
const languagePickCount = computed(
  () => (backgroundOption.value?.languageCount ?? 0) + (raceOption.value?.languageChoiceCount ?? 0),
)
const languageRows = computed(() =>
  languageCatalog.value.map((language) => ({
    ...language,
    granted: grantedLanguages.value.includes(language.name),
    chosen: draft.value.selectedLanguages.includes(language.name),
  })),
)

const choiceLevel = computed(() => isUpgrade.value ? upgradeTargetLevel.value : 1)
const activeCareerRules = computed(() => careerChoices.filter(rule => rule.classId === draft.value.classCode &&
  (!rule.subclass || rule.subclass === draft.value.subclassCode) && rule.picks[choiceLevel.value]))
const spellUrl = () => '/api/generator/spells?systemCode=' + encodeURIComponent(draft.value.systemCode || 'dnd5e')
const classSpells = useCatalog<SpellOption[]>(() =>
  spellClass.value ? spellUrl() + '&classId=' + encodeURIComponent(spellClass.value) : '', [])
const bonusSpells = useCatalog<SpellOption[]>(() =>
  spellClass.value === 'warlock' || spellAward.value?.level === 0 ? spellUrl() : '', [])
const druidSpells = useCatalog<SpellOption[]>(() =>
  activeCareerRules.value.some(rule => rule.source === 'druidCantrip') ? spellUrl() + '&classId=druid' : '', [])
const druidCantrips = computed(() => druidSpells.data.value.filter(item => item.level === 0))
const bonusCatalog = computed(() => {
  const spells = new Map<string, SpellOption>()
  for (const row of bonusSpells.data.value) {
    const other = spells.get(row.name)
    // 魔法奥秘可从任意职业选择，基础法表优先于其他职业的可选扩展。
    if (!other || (other.source && !row.source)) spells.set(row.name, row)
    else if (!other.description && row.description) spells.set(row.name, { ...other, description: row.description })
  }
  return [...spells.values()]
})
const spellCatalog = computed(() => {
  const base = classSpells.data.value
  if (thirdCaster.value) return base.filter(spell => !spell.source)
  if (spellClass.value !== 'warlock') return base
  const names = new Set(Object.values(subclassSpellTables[draft.value.subclassName] ?? {}).flat())
  const known = new Set(base.map(spell => spell.name))
  return [...base, ...bonusCatalog.value.filter(spell => names.has(spell.name) && !known.has(spell.name))]
})
const spellCatalogCode = computed(() => classSpells.loaded.value ? spellClass.value : null)
const grantCatalog = useCatalog<SpellOption[]>(() => preparesFromList.value && automaticSpells.value.length
  ? spellUrl() + automaticSpells.value.map(spell => '&name=' + encodeURIComponent(spell.name)).join('') : '', [])
const grantRows = computed(() => automaticSpells.value.flatMap(spell => {
  const row = grantCatalog.data.value.find(item => item.name === spell.name)
  return row ? [{ ...row, name: oathDisplayName(row.name) }] : []
}))
const spellSources = [classSpells, bonusSpells, druidSpells, grantCatalog]
const spellsError = computed(() => spellSources.some(source => source.error.value))
const spellsLoading = computed(() => spellSources.some(source => source.loading.value))

async function loadSpells() {
  await Promise.all(spellSources.map(source => source.load()))
}
const careerPicks = (id: string) => Object.entries(draft.value.featureChoices)
  .filter(([key]) => key.startsWith(id + ':')).flatMap(([, value]) => splitCareerPicks(value))
const previousCareerPicks = (id: string) => Object.entries(upgradeCard.value?.sheet.featureChoices ?? {})
  .filter(([key]) => key.startsWith(id + ':')).flatMap(([, value]) => splitCareerPicks(value))
const currentCareerPicks = (id: string) => splitCareerPicks(draft.value.featureChoices[`${id}:${choiceLevel.value}`])
const allExpertise = computed(() => [...careerPicks('bardExpertise'), ...careerPicks('rogueExpertise'), ...careerPicks('knowledgeSkills')])
const oldExpertise = computed(() => [...previousCareerPicks('bardExpertise'), ...previousCareerPicks('rogueExpertise'), ...previousCareerPicks('knowledgeSkills')])
const noEnemyLanguage = '没有可学的新语言'
const gainedLanguages = computed(() => [...currentCareerPicks('knowledgeLanguages'),
  ...currentCareerPicks('enemyLanguage').filter(name => name !== noEnemyLanguage)])
const bonusCareerSkills = computed(() => new Set([
  ...currentCareerPicks('loreSkills'), ...currentCareerPicks('natureSkill'), ...currentCareerPicks('knowledgeSkills'),
  ...(currentCareerPicks('invocations').includes('诱导话术') || careerSwapTo.value === '诱导话术' ? ['欺瞒', '说服'] : []),
]))
const careerGrants = computed(() => {
  const spells = [
    ...currentCareerPicks('tomeCantrips').map(name => ({ name, level: 0, note: '书之魔契' })),
    ...currentCareerPicks('illusionCantrip').map(name => ({ name, level: 0, note: '幻术学派' })),
    ...currentCareerPicks('natureCantrip').map(name => ({ name, level: 0, note: '自然侍僧' })),
    ...(learningBook.value ? currentCareerPicks('bookRituals') : []).map(name => ({ name, level: 1, note: '远古奥秘之书' })),
  ]
  if (choiceLevel.value === 3 && draft.value.featureChoices['pactBoon:3'] === '链之魔契') {
    spells.push({ name: '寻找魔宠', level: 1, note: '链之魔契' })
  }
  return spells
})

interface FeatureGroup {
  type: string
  label: string
  count: number
  options: ChoiceOption[]
  selected: string[]
}

function choiceOption(name: string, description = ''): ChoiceOption {
  return { name, description }
}

function careerOptionAllowed(option: ChoiceOption): boolean {
  const pact = draft.value.featureChoices['pactBoon:3']
  const knowsBlast = originalSpells.value.some(spell => spell.name === '魔能爆') || draft.value.selectedCantrips.includes('魔能爆')
  return (!option.minLevel || choiceLevel.value >= option.minLevel) &&
    (!option.pact || option.pact === pact) && (!option.needsBlast || knowsBlast)
}

const careerSwapFrom = ref('')
const careerSwapTo = ref('')
const learningBook = computed(() => currentCareerPicks('invocations').includes('远古奥秘之书') || careerSwapTo.value === '远古奥秘之书')
watch(learningBook, learning => {
  if (!learning) delete draft.value.featureChoices[`bookRituals:${choiceLevel.value}`]
})
const careerSwapRule = computed(() => {
  if (!isUpgrade.value) return undefined
  const level = choiceLevel.value
  return careerChoices.find(rule => rule.classId === draft.value.classCode &&
    (!rule.subclass || rule.subclass === draft.value.subclassCode) &&
    ((rule.id === 'invocations' && level > 2) ||
      (['maneuvers', 'elementalDisciplines'].includes(rule.id) && level > 3 && rule.picks[level])))
})
const careerSwapOptions = computed(() => {
  const rule = careerSwapRule.value
  if (!rule) return []
  const known = new Set(careerPicks(rule.id))
  return (rule.options ?? []).filter(option => !known.has(option.name) && careerOptionAllowed(option))
})
const careerSwapSources = computed(() => {
  const rule = careerSwapRule.value
  if (!rule || !careerSwapOptions.value.length) return []
  return previousCareerPicks(rule.id)
})
watch(careerSwapSources, names => {
  if (careerSwapFrom.value && !names.includes(careerSwapFrom.value)) {
    careerSwapFrom.value = ''
    careerSwapTo.value = ''
  }
})
function pickCareerSwapFrom(name: string): void {
  careerSwapFrom.value = careerSwapFrom.value === name ? '' : name
  careerSwapTo.value = ''
}
function pickCareerSwapTo(name: string): void {
  if (careerSwapOptions.value.some(option => option.name === name)) {
    careerSwapTo.value = careerSwapTo.value === name ? '' : name
  }
}

const careerGroups = computed<FeatureGroup[]>(() => {
  const groups: FeatureGroup[] = []
  const card = upgradeCard.value
  const level = choiceLevel.value
  const skills = new Set(card ? card.sheet.skills.map(skill => skill.name)
    : [...grantedSkills.value, ...draft.value.selectedSkills])
  const oldLanguages = card?.sheet.languages ?? [...grantedLanguages.value, ...draft.value.selectedLanguages]
  const pact = draft.value.featureChoices['pactBoon:3']
  const spellRows = (rows: SpellOption[]) => [...rows].sort(compareSpells).map(row => choiceOption(row.name, row.description))
  for (const rule of activeCareerRules.value) {
    let options = rule.options ?? []
    const type = `${rule.id}:${level}`
    const alreadySelected = previousCareerPicks(rule.id)
    const selected = currentCareerPicks(rule.id)
    if (rule.source?.endsWith('Cantrip') || rule.source?.startsWith('wizard')) selected.sort(compareNames)
    if (rule.source === 'expertise') {
      const names = [...skills, ...currentCareerPicks('loreSkills')]
      if (rule.classId === 'rogue') names.push('盗贼工具')
      options = [...new Set(names)].filter(name => !oldExpertise.value.includes(name)).map(name => choiceOption(name))
    }
    if (rule.source === 'skills') options = skillCatalog.value.filter(row => !skills.has(row.name)).map(row => choiceOption(row.name))
    if (rule.source === 'instruments') {
      const known = (backgroundOption.value?.tools ?? '').split(/[、,，]/).map(name => name.trim())
      options = instruments.filter(name => !known.includes(name)).map(name => choiceOption(name))
    }
    if (rule.source === 'tools') options = featTools.slice(0, 17).filter(name => !card?.sheet.proficiencies?.tools.includes(name)).map(name => choiceOption(name))
    if (rule.source === 'languages') options = languageCatalog.value.filter(row => !oldLanguages.includes(row.name)).map(row => choiceOption(row.name))
    if (rule.id === 'enemyLanguage') {
      options = options.map(option => choiceOption(option.name, '选择一种这次所选宿敌会说的语言。'))
      options.push(choiceOption(noEnemyLanguage, '宿敌不会说话，或你已会说它使用的语言。'))
    }
    if (rule.source === 'druidCantrip') options = spellRows(druidCantrips.value.filter(s => !draft.value.selectedCantrips.includes(s.name)))
    if (rule.source === 'illusionCantrip') {
      options = !originalSpellNames.value.has('次级幻象')
        ? [choiceOption('次级幻象', '习得幻术学派的额外戏法。')]
        : spellRows(cantripRows.value)
    }
    if (rule.source === 'tomeCantrip') {
      if (pact !== '书之魔契') continue
      options = spellRows(bonusCatalog.value.filter(row => row.level === 0 && !originalSpellNames.value.has(row.name) && !draft.value.selectedCantrips.includes(row.name)))
    }
    if (rule.source?.startsWith('wizard')) {
      const ring = Number(rule.source.slice(-1))
      const books = new Set([...originalSpellNames.value, ...draft.value.selectedSpells])
      options = spellRows(spellCatalog.value.filter(row => row.level === ring && books.has(row.name)))
    }
    if (rule.id === 'natureSkill' || rule.id === 'knowledgeSkills') options = options.filter(option => !skills.has(option.name))
    options = options.filter(option => (!alreadySelected.includes(option.name) || option.name === noEnemyLanguage) && careerOptionAllowed(option) &&
      !(careerSwapRule.value?.id === rule.id && option.name === careerSwapTo.value))
    const count = Math.min(rule.picks[level], options.length)
    if (count) groups.push({ type, label: rule.label, count, options, selected })
  }
  if (learningBook.value) {
    const rituals = bonusCatalog.value.filter(row => row.level === 1 && row.ritual && !originalSpellNames.value.has(row.name))
    if (rituals.length >= 2) groups.push({
      type: `bookRituals:${level}`, label: '远古奥秘之书：一环仪式法术', count: 2,
      options: spellRows(rituals), selected: currentCareerPicks('bookRituals').sort(compareNames),
    })
  }
  return groups
})

const featureGroups = computed<FeatureGroup[]>(() => {
  const groups = new Map<string, FeatureOption[]>()
  for (const option of featureCatalog.value) {
    const level = isUpgrade.value ? upgradeTargetLevel.value : 1
    let type = option.optionType
    if (type === 'fightingStyle') {
      const entryLevel = draft.value.classCode === 'fighter' ? 1 : 2
      if (level !== entryLevel) {
        if (level !== 10 || draft.value.subclassCode !== 'champion') continue
        if (option.name === upgradeCard.value?.sheet.featureChoices?.fightingStyle ||
            (option.name === '守护' && upgradeCard.value?.sheet.featureChoices?.fightingStyle === '保护')) continue
        type = 'additionalFightingStyle'
      }
    } else if (isUpgrade.value) {
      const levels = type === 'favoredEnemy' ? [6, 14] : type === 'naturalExplorer' ? [6, 10] : []
      if (!levels.includes(level)) continue
      const prior = upgradeCard.value?.sheet.featureChoices ?? {}
      if (Object.entries(prior).some(([key, name]) => key.startsWith(type) && name === option.name)) continue
      type += level
    }
    const list = groups.get(type) ?? []
    list.push(option)
    groups.set(type, list)
  }

  if (needsCircleTerrain.value) {
    groups.set('circleLand', circleTerrains.map(name => ({
      name, classId: 'druid', optionType: 'circleLand',
      description: Object.entries(subclassSpellTables[name]).sort(([a], [b]) => Number(b) - Number(a)).map(([level, spells]) =>
        level + ' 级 · ' + [...spells].sort(compareNames).join('、')).join('\n'),
    })))
  }
  return [...groups.entries()].map<FeatureGroup>(([type, options]) => ({
    type,
    label: FEATURE_LABELS[type] ?? type,
    count: 1,
    options,
    selected: splitCareerPicks(draft.value.featureChoices[type]),
  })).concat(careerGroups.value)
})
const featuresReady = computed(() =>
  (!careerSwapFrom.value || careerSwapOptions.value.some(row => row.name === careerSwapTo.value)) &&
  featureGroups.value.every(group => group.selected.length === group.count &&
    group.selected.every(name => group.options.some(option => option.name === name))) &&
  (!activeCareerRules.value.some(rule => rule.source === 'druidCantrip') || druidCantrips.value.length > 0) &&
  (draft.value.featureChoices['pactBoon:3'] !== '书之魔契' || choiceLevel.value !== 3 || bonusCatalog.value.length > 0),
)

const showsUpgradeChoices = computed(() =>
  featureCatalogClass.value !== draft.value.classCode || careerSwapSources.value.length > 0 ||
  (activeCareerRules.value.some(rule => rule.source === 'druidCantrip') && !druidCantrips.value.length) ||
  (activeCareerRules.value.some(rule => rule.source?.startsWith('wizard') || rule.source === 'illusionCantrip') &&
    spellCatalogCode.value !== spellClass.value) ||
  featureGroups.value.length > 0 || cantripLimit.value > 0 || spellLimit.value > 0 ||
  Boolean(spellAward.value) || replaceableSpells.value.length > 0 ||
  (canReplaceSpell.value && (spellCatalogCode.value !== spellClass.value || spellsError.value)),
)

const equipmentReady = computed(() => {
  if (!equipmentCatalog.value) {
    // 还在加载（或加载失败）时先别放行，避免跳到下一步
    return false
  }

  // 没配起始套装的职业直接放行
  return !equipmentKits.value.length || Boolean(selectedWeapon.value)
})

const attributeFinal = computed(() => {
  const map: Record<string, number> = {}
  for (const row of attributeRows.value) {
    map[row.key] = row.final
  }

  return map
})

function modifierOf(key: string): number {
  return Math.floor(((attributeFinal.value[ABILITY_LABELS[key] ?? key] ?? 10) - 10) / 2)
}

const proficientSkillNames = computed(
  () => new Set([...grantedSkills.value, ...draft.value.selectedSkills, ...bonusCareerSkills.value]),
)

const ABILITY_LABELS: Record<string, string> = {
  力量: 'STR',
  敏捷: 'DEX',
  体质: 'CON',
  智力: 'INT',
  感知: 'WIS',
  魅力: 'CHA',
}

/** 车卡里能算出来的战斗数值；装备一改就跟着变 */
const unarmoredBonus = computed(() => {
  if (draft.value.classCode === 'barbarian') return Math.max(0, modifierOf('CON'))
  return draft.value.subclassName === '龙族血脉' ? 3 : 0
})
const combatSummary = computed(() => {
  const dex = modifierOf('DEX')
  const con = modifierOf('CON')
  const wis = modifierOf('WIS')
  const sides = Number((classOption.value?.hitDie ?? 'd8').replace(/\D/g, '')) || 8
  const armor = armorOption.value
  const shield = selectedKit.value?.shield ? 2 : 0
  let armorClass = 10 + dex

  if (armor) {
    // 重甲不计敏捷调整值，也不会因为敏捷为负而扣 AC
    const heavy = armor.type === '重甲'
    const cap = heavy ? 0 : armor.dexCap
    const dexPart = heavy ? 0 : cap === null || cap === undefined ? dex : Math.min(dex, cap)
    armorClass = armor.baseAc + dexPart + shield
  } else if (draft.value.classCode === 'monk' && !shield) {
    armorClass = 10 + dex + Math.max(0, wis)
  } else {
    armorClass = 10 + dex + shield + unarmoredBonus.value
  }

  if (armor && draft.value.featureChoices.fightingStyle === '防御') armorClass += 1

  const weapon = selectedWeapon.value
  const weaponRule = weapon && equipmentWeapon({ name: weapon.name, quantity: 1, note: weapon.damage + ' ' + weapon.damageType }, [weapon])
  const proficient = weapon && weaponRule && weaponProficient({
    className: draft.value.className, raceName: draft.value.raceName, subraceName: draft.value.subraceName,
  }, weaponRule, weapon.name, weaponTraining.value)
  const ability = weaponRule ? preferredWeaponAbility(weaponRule, modifierOf('STR'), dex) : 'STR'
  const weaponMod = modifierOf(ability)
  const damageModifiers = weaponRule && weaponDamageModifiers(weaponRule, weaponUses(weaponRule)[0], 'single',
    ability, weaponMod, draft.value.featureChoices)

  const savingThrows: Record<string, number> = {}
  for (const name of (classOption.value?.savingThrows ?? '').split(',').map((item) => item.trim())) {
    const key = ABILITY_LABELS[name]
    if (key) {
      savingThrows[name] = modifierOf(key) + 2
    }
  }

  const strength = armor && (armor.strengthReq || equipmentArmor(armor.name)?.strengthReq)
  const speedPenalty = strength && draft.value.raceCode !== 'dwarf' && attributeFinal.value.STR < strength ? 10 : 0
  return {
    speedPenalty,
    hitPoints: Math.max(1, sides + con) + hpTraitBonus.value,
    armorClass,
    initiative: dex,
    speed: (draft.value.subraceCode === 'wood-elf' ? 35 : (raceOption.value?.speed ?? 30)) - speedPenalty,
    proficiencyBonus: 2,
    passivePerception: 10 + wis + (proficientSkillNames.value.has('察觉') ? (allExpertise.value.includes('察觉') ? 4 : 2) : 0),
    savingThrows,
    attackBonus: weapon ? (proficient ? 2 : 0) + weaponMod + (weapon.ranged && draft.value.featureChoices.fightingStyle === '箭术' ? 2 : 0) : 0,
    damage: weaponDamage(weaponRule?.damage, damageModifiers?.total, false)?.expression,
    weaponName: weapon?.name ?? '',
  }
})

const sheetSkills = computed(() =>
  skillRows.value
    .filter((skill) => skill.granted || skill.chosen || bonusCareerSkills.value.has(skill.name))
    .map((skill) => ({
      name: skill.name,
      value: modifierOf(ABILITY_LABELS[skill.ability] ?? 'STR') + (allExpertise.value.includes(skill.name) ? 4 : 2),
      note: [skill.ability + '熟练', backgroundOption.value?.skills?.includes(skill.name) ? '背景'
        : raceOption.value?.skills?.includes(skill.name) ? '种族' : ''].filter(Boolean).join(' · '),
    })),
)

const sheetLanguages = computed(() => [...new Set([...grantedLanguages.value, ...draft.value.selectedLanguages, ...gainedLanguages.value])])

async function ensureSkillsData(): Promise<void> {
  await Promise.all([ensureBackgroundData(), loadFeatureCatalog(), loadSpells()])
}

function pickBackground(item: BackgroundDetail): void {
  if (draft.value.backgroundCode === item.id) {
    return
  }

  draft.value.backgroundCode = item.id
  draft.value.backgroundName = item.id === CUSTOM_BACKGROUND_CODE
    ? draft.value.customBackground.name || '自定义背景'
    : item.name
  draft.value.selectedSkills = []
  draft.value.selectedLanguages = []
  persistDraft()
}

function openBackgroundDetail(item: BackgroundDetail): void {
  backgroundDetailItem.value = item
  backgroundDetailVisible.value = true
}

function closeBackgroundDetail(): void {
  backgroundDetailVisible.value = false
}

function setCustomBackgroundText(
  key: 'name' | 'description' | 'tools' | 'equipment' | 'featureName' | 'featureText',
  value: string,
): void {
  draft.value.customBackground = { ...draft.value.customBackground, [key]: value }
  if (key === 'name') {
    draft.value.backgroundName = value || '自定义背景'
  }

  persistDraft()
}

function setCustomLanguageCount(value: string): void {
  const count = Number(value)
  draft.value.customBackground = {
    ...draft.value.customBackground,
    languageCount: Number.isFinite(count) ? Math.min(5, Math.max(0, Math.floor(count))) : 0,
  }
  persistDraft()
}

function toggleCustomSkill(name: string): void {
  const skills = [...draft.value.customBackground.skills]
  const index = skills.indexOf(name)
  if (index >= 0) {
    skills.splice(index, 1)
  } else {
    skills.push(name)
  }

  draft.value.customBackground = { ...draft.value.customBackground, skills }
  persistDraft()
}

function pickSkill(name: string): void {
  // 升级不重选技能，技能沿用原卡
  if (isUpgrade.value) {
    return
  }

  const row = skillRows.value.find((item) => item.name === name)
  if (!row || row.granted || !row.selectable) {
    return
  }

  const selected = [...draft.value.selectedSkills]
  const index = selected.indexOf(name)
  if (index >= 0) {
    selected.splice(index, 1)
  } else if (draft.value.classCode !== 'bard' && !classOption.value?.skillOptions.includes(name) &&
    selected.filter(skill => !classOption.value?.skillOptions.includes(skill)).length >= (raceOption.value?.skillChoiceCount ?? 0)) {
    toast('种族自选名额已用完，请选择职业列表中的技能')
    return
  } else if (selected.length < skillPickCount.value) {
    selected.push(name)
  } else {
    toast(`最多选 ${skillPickCount.value} 项技能`)
    return
  }

  draft.value.selectedSkills = selected
}

function pickSpell(name: string, level: number): void {
  if (level === 0) {
    const selected = [...draft.value.selectedCantrips]
    const index = selected.indexOf(name)
    if (index >= 0) {
      selected.splice(index, 1)
    } else if (selected.length < cantripLimit.value) {
      selected.push(name)
    } else {
      toast(`戏法最多选 ${cantripLimit.value} 个`)
      return
    }

    draft.value.selectedCantrips = selected
    return
  }

  const selected = [...draft.value.selectedSpells]
  const index = selected.indexOf(name)
  if (index >= 0) {
    selected.splice(index, 1)
  } else if (selected.length < spellLimit.value) {
    selected.push(name)
  } else {
    toast(`最多选 ${spellLimit.value} 个法术`)
    return
  }

  draft.value.selectedSpells = selected
  if (wizardLimit.value) draft.value.wizardPrepared = draft.value.wizardPrepared.filter(item => selected.includes(item))
}

function pickLanguage(name: string): void {
  const row = languageRows.value.find((item) => item.name === name)
  if (!row || row.granted) {
    return
  }

  if (languagePickCount.value <= 0) {
    return
  }

  const selected = [...draft.value.selectedLanguages]
  const index = selected.indexOf(name)
  if (index >= 0) {
    selected.splice(index, 1)
  } else if (selected.length < languagePickCount.value) {
    selected.push(name)
  } else {
    toast(`最多再选 ${languagePickCount.value} 门语言`)
    return
  }

  draft.value.selectedLanguages = selected
}

function pickFeature(type: string, name: string): void {
  const group = featureGroups.value.find(item => item.type === type)
  if (!group?.options.some(option => option.name === name)) return

  const { selected, count } = group
  const next = count === 1 ? [name] : selected.includes(name)
    ? selected.filter(item => item !== name) : selected.length < count ? [...selected, name] : selected
  const choices = { ...draft.value.featureChoices }
  if (next.length) choices[type] = next.join('|')
  else delete choices[type]
  if (type.startsWith('favoredEnemy') && !selected.includes(name)) delete choices[`enemyLanguage:${choiceLevel.value}`]
  if (type === 'pactBoon:3' && name !== '书之魔契') delete choices['tomeCantrips:3']
  if (type.startsWith('loreSkills:')) {
    const retained = currentCareerPicks('bardExpertise').filter(skill =>
      next.includes(skill) || upgradeCard.value?.sheet.skills.some(item => item.name === skill))
    choices[`bardExpertise:${choiceLevel.value}`] = retained.join('|')
  }
  draft.value.featureChoices = choices
  if (type === 'circleLand') {
    void grantCatalog.load()
    draft.value.selectedSpells = draft.value.selectedSpells.filter(spell => !automaticNames.value.has(spell))
  }
}

function pickKit(kitId: string): void {
  if (draft.value.equipmentKitId === kitId) {
    return
  }

  draft.value.equipmentKitId = kitId
  // 换套装后武器跟着换回这套的默认武器
  draft.value.equipmentWeaponId = null
}

function pickWeapon(id: string): void {
  draft.value.equipmentWeaponId = id
}

function setDraftText(
  key: 'characterName' | 'gender' | 'height' | 'weight' | 'appearance' | 'trait' | 'ideal' | 'bond' | 'flaw',
  value: string,
): void {
  draft.value[key] = value
}

function setDraftAge(value: string): void {
  const age = Number(value)
  draft.value.age = value.trim() && Number.isFinite(age) ? Math.floor(age) : null
}

async function randomCharacterName(): Promise<void> {
  try {
    const names = await request<string[]>({
      url: `/api/generator/names?systemCode=${isRevised.value ? 'dnd5e' : draft.value.systemCode}&count=1`,
      auth: false,
    })
    if (names[0]) {
      if (isRevised.value && draft.value.hero) draft.value.hero.name = names[0]
      else draft.value.characterName = names[0]
    } else toast('暂无可用姓名')
  } catch {
    toast('名字生成失败')
  }
}

function abilityText(option: RaceOption): string {
  return draft.value.houseRuleAbilityScores ? HOUSE_RULE_BONUS : option.abilityBonus
}

/** 开启可选规则后，卡面上的固定「属性值加成」那一条不再适用，收起来。 */
function visibleTraits(option: RaceOption): string[] {
  if (!draft.value.houseRuleAbilityScores) {
    return option.traits
  }

  return option.traits.filter((trait) => !trait.startsWith('[属性值加成]'))
}

function toggleHouseRule(): void {
  draft.value.houseRuleAbilityScores = !draft.value.houseRuleAbilityScores
  persistDraft()
}

function markIconFailed(code: string): void {
  failedIcons.value[code] = true
}

function pickSystem(system: GameSystem): void {
  if (!system.available) {
    return
  }

  if (draft.value.systemCode !== system.code) {
    draft.value.hero = system.code === 'dnd5r' ? newHero() : undefined
    draft.value.investigator = system.code === 'coc7' ? newInvestigator() : undefined
    draft.value.systemCode = system.code
    draft.value.classCode = null
    draft.value.className = ''
    draft.value.subclassCode = null
    draft.value.subclassName = ''
    draft.value.raceCode = null
    draft.value.raceName = ''
    draft.value.subraceCode = null
    draft.value.subraceName = ''
    draft.value.alignmentCode = null
    draft.value.alignmentName = ''
    draft.value.backgroundCode = null
    draft.value.backgroundName = ''
    draft.value.attributeValues = {}
    draft.value.attributeChoices = {}
    draft.value.selectedSkills = []
    draft.value.selectedLanguages = []
    draft.value.featureChoices = {}
    draft.value.equipmentKitId = null
    draft.value.equipmentWeaponId = null
    draft.value.classStates = {}
    draft.value.customBackground = emptyDraft().customBackground
    draft.value.houseRuleAbilityScores = false
    alignmentSheetVisible.value = false
    failedCovers.value = {}
    failedSubclassCovers.value = {}
    failedAlignmentIcons.value = {}
    draft.value.selectedCantrips = []
    draft.value.selectedSpells = []
    draft.value.wizardPrepared = []
    void loadFlow()
    if (!isRevised.value && !isCoc.value) void loadClasses()
  }
}

function restoreCreationStep(id?: string, kind?: string) {
  if (!isRevised.value) return restoreStep(id, kind)
  restoreStep(heroDraftPage(revisedPages.value, id), kind)
  const missing = revisedPages.value.findIndex(page => page.error)
  if (missing >= 0 && missing < step.value - 1) draft.value.step = missing + 1
}

async function retryFlow() {
  const { stepId, stepKind } = draft.value
  await loadFlow()
  if (flowError.value) return
  if (draft.value.classCode) await restoreCatalogs()
  restoreCreationStep(stepId, stepKind)
}

async function startFlow(): Promise<void> {
  if (!draft.value.systemCode) {
    toast('先选规则书')
    return
  }

  if (flowLoading.value) {
    return
  }

  if (!steps.value.length) await loadFlow()
  if (flowError.value) return
  if (steps.value.length === 0) {
    toast('这个规则书还没配置车卡流程')
    return
  }

  if (!isRevised.value && !isCoc.value && !classes.value.length && !classesLoading.value) {
    void loadClasses()
  }

  started.value = true
  draft.value.step = 1
  persistDraft()
  scrollTop()
}

function pickClass(option: ClassOption): void {
  if (draft.value.classCode === option.code) {
    return
  }

  // 先把当前职业的所有选择存起来，切回来时还能恢复
  syncClassState()

  const saved = draft.value.classStates[option.code]
  draft.value.classCode = option.code
  draft.value.className = option.name
  draft.value.subclassCode = saved?.subclassCode ?? null
  draft.value.subclassName = saved?.subclassName ?? ''
  draft.value.selectedCantrips = []
  draft.value.selectedSpells = []
  draft.value.wizardPrepared = []
  draft.value.selectedSkills = []
  draft.value.featureChoices = {}
  draft.value.equipmentKitId = null
  draft.value.equipmentWeaponId = null
}

function pickSubclass(option: SubclassOption): void {
  if (draft.value.subclassCode !== option.code) {
    draft.value.selectedSpells = []
    draft.value.wizardPrepared = []
    draft.value.selectedCantrips = []
    bonusPicks.value = []
    replacementFrom.value = ''
    replacementTo.value = ''
    careerSwapFrom.value = ''
    careerSwapTo.value = ''
    const previousSubclass = draft.value.subclassCode
    for (const rule of careerChoices) {
      if (rule.subclass && rule.subclass === previousSubclass) {
        delete draft.value.featureChoices[`${rule.id}:${choiceLevel.value}`]
      }
    }
    delete draft.value.featureChoices.circleLand
  }
  draft.value.subclassCode = option.code
  draft.value.subclassName = option.name
  if (isUpgrade.value && preparesFromList.value) restorePreparedPicks()
  syncClassState()
  if (isUpgrade.value) void loadSpells()
}

/** 切换开发者模式：1 级不需要子职的职业也能进「选择子职」步骤看效果。微信小程序里没有这个开关。 */
function toggleDevMode(): void {
  if (!allowDevMode) return
  const current = currentStep.value
  devMode.value = !devMode.value
  // #ifndef MP-WEIXIN
  try {
    uni.setStorageSync(DEV_MODE_KEY, devMode.value ? '1' : '0')
  } catch {
    // 存不进去就算了，只影响这次会话
  }
  // #endif
  restoreStep(current?.id, current?.kind)
  persistDraft()
  scrollTop()
}

/** 读回上次的开发者模式开关（微信小程序里这个开关不存在，也就不读）。 */
function loadDevMode(): void {
  if (!allowDevMode) return
  // #ifndef MP-WEIXIN
  try {
    devMode.value = uni.getStorageSync(DEV_MODE_KEY) === '1'
  } catch {
    devMode.value = false
  }
  // #endif
}

function openDetail(option: ClassOption): void {
  detailClass.value = option
  detailVisible.value = true
}

async function finish(): Promise<void> {
  if (finishing.value || submitted.value) return
  if (!isRevised.value && !isCoc.value && !draft.value.classCode) {
    toast('先选一个职业')
    return
  }

  if (!getToken()) {
    persistDraft()
    if (!saveFailed.value) uni.navigateTo({ url: '/pages/login/login?resume=create' })
    return
  }
  if (isUpgrade.value && upgradeCard.value) {
    await finishUpgrade()
    return
  }

  finishing.value = true
  try {
    if (isRevised.value && revised.value) {
      const missing = revisedPages.value.findIndex(page => page.error)
      if (missing >= 0) {
        toast(revisedPages.value[missing].error)
        return
      }
      const { age, gender, height, weight, appearance, ideal, bond, flaw } = draft.value
      const { sheet, ...character } = revised.value.payload
      const created = await request<CharacterDetail>({
        url: '/api/characters', method: 'POST',
        data: {
          ...character, age,
          sheet: { ...sheet, gender, height, weight, appearance, personality: { ...sheet.personality, ideal, bond, flaw } },
        },
      })
      submitted.value = true
      completeDraft()
      uni.redirectTo({ url: '/pages/detail/detail?id=' + created.id })
      return
    }
    if (isCoc.value && draft.value.investigator) {
      const c = draft.value.investigator
      const { left, free } = investigatorSheet(c)
      if (left + free > 0 && !(await confirmUnused(left, free))) {
        finishing.value = false
        jumpToStep(2)
        return
      }
      const created = await request<CharacterDetail>({ url: '/api/characters', method: 'POST', data: payload(c) })
      submitted.value = true
      completeDraft()
      uni.redirectTo({ url: '/pages/detail/detail?id=' + created.id })
      return
    }
    let name = draft.value.characterName.trim()
    if (!name) {
      try {
        const names = await request<string[]>({
          url: `/api/generator/names?systemCode=${draft.value.systemCode}&count=1`,
          auth: false,
        })
        name = names[0] ?? ''
      } catch {
        // 名字生成失败就用占位名
      }
    }

    const equipmentItems: Array<{ name: string; quantity: number; note?: string }> = []
    const kit = selectedKit.value
    if (armorOption.value) {
      equipmentItems.push({ name: armorOption.value.name, quantity: 1, note: armorOption.value.type })
    }

    if (kit?.shield) {
      equipmentItems.push({ name: '盾', quantity: 1, note: draft.value.classCode === 'druid' ? '木盾 · AC +2' : 'AC +2' })
    }

    const wizard = draft.value.classCode === 'wizard'
    const bard = draft.value.classCode === 'bard'
    if (bard) {
      const instrument = instruments.includes(draft.value.bardInstrument) ? draft.value.bardInstrument : '鲁特琴'
      equipmentItems.push({ name: '匕首', quantity: 1, note: '备用' }, { name: instrument, quantity: 1 })
    }
    const druid = draft.value.classCode === 'druid'
    if (druid) {
      equipmentItems.push({ name: '德鲁伊法器', quantity: 1 })
      if (!kit?.shield) equipmentItems.push({ name: draft.value.druidExtra, quantity: 1, note: '备用' })
    }
    const cleric = draft.value.classCode === 'cleric'
    if (cleric) {
      const extra = draft.value.clericExtra
      const crossbow = !simpleWeaponNames.includes(extra)
      equipmentItems.push({ name: '圣徽', quantity: 1 }, { name: crossbow ? '轻弩' : extra, quantity: 1, note: '备用' })
      if (crossbow) equipmentItems.push({ name: '弩矢', quantity: 20 })
    }
    for (const weapon of weaponOptions.value) {
      const main = weapon.id === selectedWeapon.value?.id
      if ((wizard || cleric || druid || bard) && !main) continue
      equipmentItems.push({
        name: weapon.name,
        quantity: 1,
        note: `${main ? '主手' : '备用'} · ${weapon.damage} ${weapon.damageType}`,
      })
    }

    if (wizard) {
      equipmentItems.push(...['法术书', draft.value.wizardFocus, draft.value.wizardPack].map(name => ({ name, quantity: 1 })))
    } else if (kit?.pack) {
      equipmentItems.push({ name: kit.pack, quantity: 1 })
    }

    const backgroundEquipment = (backgroundOption.value?.equipment ?? '')
      .split(/[、,，]/)
      .map((item) => item.trim())
      .filter((item) => item && item !== '无')
    for (const item of backgroundEquipment) {
      equipmentItems.push({ name: item, quantity: 1, note: '背景装备' })
    }

    const created = await request<{ id: string }>({
      url: '/api/characters',
      method: 'POST',
      data: {
        systemCode: draft.value.systemCode,
        name: name || '未命名冒险者',
        age: draft.value.age,
        className: draft.value.className,
        subclassName: draft.value.subclassName || null,
        raceName: draft.value.raceName || null,
        subraceName: draft.value.subraceName || null,
        alignmentName: draft.value.alignmentName || null,
        sheet: {
          attributes: attributeRows.value
            .filter((row) => row.base > 0)
            .map((row) => ({
              key: row.key,
              label: row.label,
              value: row.final,
              formula: row.formula,
            })),
          skills: sheetSkills.value,
          items: [],
          background: draft.value.backgroundName || null,
          backgroundName: draft.value.backgroundName || null,
          backgroundFeatureName: backgroundOption.value?.featureName || null,
          backgroundFeatureText: backgroundOption.value?.featureText || null,
          gender: draft.value.gender || null,
          height: draft.value.height || null,
          weight: draft.value.weight || null,
          appearance: draft.value.appearance || null,
          languages: sheetLanguages.value,
          proficiencies: {
            armor: [...(classOption.value?.armorProficiencies ?? []), ...domainArmor.value],
            weapons: weaponTraining.value,
            tools: [...new Set([
              ...(backgroundOption.value?.tools ?? '').split(/[、,，]/).map(item => item.trim())
                .filter(item => item && item !== '无'),
              ...druidTools.value, ...currentCareerPicks('bardInstruments'),
              ...(draft.value.classCode === 'rogue' ? ['盗贼工具'] : []),
            ])],
          },
          equipment: equipmentItems,
          combat: {
            hitPoints: combatSummary.value.hitPoints,
            armorClass: combatSummary.value.armorClass,
            initiative: combatSummary.value.initiative,
            speed: combatSummary.value.speed,
            proficiencyBonus: combatSummary.value.proficiencyBonus,
            passivePerception: combatSummary.value.passivePerception,
            savingThrows: combatSummary.value.savingThrows,
          },
          personality: {
            trait: draft.value.trait || null,
            ideal: draft.value.ideal || null,
            bond: draft.value.bond || null,
            flaw: draft.value.flaw || null,
          },
          featureChoices: draft.value.featureChoices,
          spells: [
            ...automaticSpells.value,
            ...careerGrants.value,
            ...draft.value.selectedCantrips.map((name) => ({ name, level: 0, note: null })),
            ...draft.value.selectedSpells.map(name => ({
              name, level: 1, note: wizardLimit.value && draft.value.wizardPrepared.includes(name) ? preparedMarker : null,
            })),
          ],
        },
      },
    })

    submitted.value = true
    completeDraft()
    uni.redirectTo({ url: `/pages/detail/detail?id=${created.id}` })
  } catch {
    // 提交失败时保留本地草稿
  } finally {
    finishing.value = false
  }
}

function confirmUnused(left: number, free: number): Promise<boolean> {
  return new Promise(resolve => uni.showModal({
    title: '还有未分配的技能点', content: '本职剩余 ' + left + ' 点，兴趣剩余 ' + free + ' 点。完成车卡后这些点数将失效。',
    cancelText: '继续分配', confirmText: '确认保存',
    success: result => resolve(result.confirm),
    fail: () => resolve(false),
  }))
}

const upgradedFeatureChoices = computed(() => {
  const featureChoices = { ...draft.value.featureChoices }
  const swap = careerSwapRule.value
  if (swap && careerSwapFrom.value && careerSwapTo.value) {
    if (careerSwapFrom.value === '远古奥秘之书') {
      for (const key of Object.keys(featureChoices)) {
        if (key.startsWith('bookRituals:')) delete featureChoices[key]
      }
    }
    const slot = Object.keys(featureChoices).find(key =>
      key.startsWith(swap.id + ':') && splitCareerPicks(featureChoices[key]).includes(careerSwapFrom.value))
    if (slot) {
      featureChoices[slot] = splitCareerPicks(featureChoices[slot])
        .map(name => name === careerSwapFrom.value ? careerSwapTo.value : name).join('|')
    }
  }
  if (selectedFeat.value) featureChoices[`feat:${upgradeTargetLevel.value}`] = JSON.stringify(featSelection.value)
  return featureChoices
})

const upgradeResourceGains = computed(() => {
  const card = upgradeCard.value
  if (!card) return []
  const after = {
    ...card,
    level: upgradeTargetLevel.value,
    subclassName: draft.value.subclassName || card.subclassName,
    sheet: {
      ...card.sheet,
      attributes: attributeRows.value.filter(row => row.base > 0)
        .map(row => ({ key: row.key, label: row.label, value: row.final })),
      featureChoices: upgradedFeatureChoices.value,
      spells: [...(card.sheet.spells ?? []), ...bonusPicks.value.map(name => ({
        name, level: awardRows.value.find(spell => spell.name === name)?.level ?? 0, note: spellAward.value?.name,
      }))],
    },
  }
  return resourceGains(card, after)
})

const upgradeFeatureTitles = computed(() => (classLevels.value?.features ?? [])
  .filter(feature => feature.level === upgradeTargetLevel.value && feature.title !== '法术位提升' &&
    !upgradeResourceGains.value.some(gain => gain.label === feature.title))
  .map(feature => feature.title))

const upgradeChoiceLabels = computed(() => [
  ...(upgradeGainsSubclass.value ? [draft.value.subclassName || '选择子职'] : []),
  ...featureGroups.value.map(group => `${group.label}（选 ${group.count} 项）`),
  ...(spellAward.value ? [`${spellAward.value.name}（选 ${spellAward.value.count} 项）`] : []),
  ...(spellLimit.value > 0 ? [`${preparesFromList.value ? "准备法术" : "法术"}（选 ${spellLimit.value} 项）`] : []),
  ...(cantripLimit.value > 0 ? [`戏法（选 ${cantripLimit.value} 项）`] : []),
])

// 预览与提交共用同一份计算，切换专长或装备不会把旧值带进最终卡面。
function buildUpgrade(card: CharacterDetail) {
    const level = Math.min(20, card.level + 1)
    const proficiency = 2 + Math.floor((level - 1) / 4)
    const rows = attributeRows.value.filter((row) => row.base > 0)

    const byKey: Record<string, number> = {}
    for (const row of rows) {
      byKey[row.key] = row.final
    }
    const mod = (key: string): number => Math.floor(((byKey[key] ?? 10) - 10) / 2)

    const oldByKey: Record<string, number> = {}
    for (const attribute of card.sheet.attributes ?? []) {
      oldByKey[attribute.key] = attribute.value
    }
    const oldMod = (key: string): number => Math.floor(((oldByKey[key] ?? 10) - 10) / 2)

    const baseCombat = card.sheet.combat ?? {
      hitPoints: 0,
      armorClass: 10,
      initiative: 0,
      speed: 30,
      proficiencyBonus: 2,
      passivePerception: 10,
      savingThrows: {},
    }

    const feat = selectedFeat.value
    const featChoices = featSelection.value.choices
    const lostInfluence = careerSwapFrom.value === '诱导话术' && Boolean(careerSwapTo.value)
    const skills = (card.sheet.skills ?? []).filter(skill =>
      !(lostInfluence && skill.note?.endsWith(' · 诱导话术')))
      .map((skill) => {
      const key = ABILITY_LABELS[(skill.note ?? '').split(' · ')[0].replace('熟练', '').trim()]
      return key ? { ...skill, value: skill.value + mod(key) - oldMod(key) + proficiency - baseCombat.proficiencyBonus } : skill
    })

    for (const skill of skills) {
      if (allExpertise.value.includes(skill.name)) {
        skill.value += oldExpertise.value.includes(skill.name) ? proficiency - baseCombat.proficiencyBonus : proficiency
      }
    }
    const featSkills = feat?.id === 'skilled' ? featChoices.skills ?? [] : []
    for (const name of new Set([...featSkills, ...bonusCareerSkills.value])) {
      if (skills.some(skill => skill.name === name)) continue
      const skill = skillCatalog.value.find(item => item.name === name)
      if (skill) {
        const fromInfluence = ['欺瞒', '说服'].includes(name) && !featSkills.includes(name) &&
          (currentCareerPicks('invocations').includes('诱导话术') || careerSwapTo.value === '诱导话术')
        skills.push({ name, value: mod(ABILITY_LABELS[skill.ability]) + proficiency * (allExpertise.value.includes(name) ? 2 : 1),
          note: `${skill.ability}熟练${fromInfluence ? ' · 诱导话术' : ''}` })
      }
    }

    const savingThrows: Record<string, number> = {}
    for (const name of Object.keys(baseCombat.savingThrows ?? {})) {
      const key = ABILITY_LABELS[name]
      savingThrows[name] = baseCombat.savingThrows[name] + (key ? mod(key) - oldMod(key) + proficiency - baseCombat.proficiencyBonus : 0)
    }

    if (card.className === '武僧' && level >= 14) {
      for (const [key, name] of Object.entries(abilityNames)) savingThrows[name] ??= mod(key) + proficiency
    }
    if (card.className === '游荡者' && level >= 15) savingThrows.感知 ??= mod('WIS') + proficiency

    if (feat?.id === 'resilient') {
      const key = featChoices.ability[0]
      const name = abilityNames[key]
      savingThrows[name] ??= mod(key) + proficiency
    }

    const equipment = card.sheet.equipment ?? []

    // 法术保留卡上全部（含 2 环以上），把这次在「选择法术」里新选的补进来
    const automatic = new Map(automaticSpells.value.map(spell => [spell.name, spell] as const))
    const replacement = replacementRows.value.find(spell => spell.name === replacementTo.value)
    const lostBook = careerSwapFrom.value === '远古奥秘之书' && Boolean(careerSwapTo.value)
    const spells = originalSpells.value.filter(spell =>
      !(preparesFromList.value && isPreparedPick(spell)) && !(lostBook && spell.note === '远古奥秘之书')).map(spell => {
      if (replacement && !isFeatSpell(spell.note) && !isCareerSpell(spell.note) && spell.name === replacementFrom.value) {
        return { name: replacement.name, level: replacement.level,
          note: thirdCaster.value && canUseAnyReplacementSchool.value ? unrestrictedSpellNote : null }
      }
      return isFeatSpell(spell.note) ? spell : automatic.get(spell.name) ?? spell
    })
    for (const grant of automatic.values()) {
      if (!spells.some(spell => spell.name === grant.name && !isFeatSpell(spell.note))) spells.push(grant)
    }
    const known = new Set(spells.filter(spell => !isFeatSpell(spell.note) && !isCareerSpell(spell.note)).map(spell => spell.name))
    const additions: [number, string[]][] = [
      [0, draft.value.selectedCantrips],
      [1, draft.value.selectedSpells],
    ]
    // 3、8、14、20 级各留一项不限学派，以便以后仍按该名额的规则替换。
    const newSpells = spellRows1.value.filter(spell => spell.chosen)
    const unrestricted = thirdCaster.value && [3, 8, 14, 20].includes(level)
      ? (newSpells.find(spell => !thirdCasterSchools.value.includes(spell.school)) ?? newSpells[0])?.name
      : undefined
    for (const [spellLevel, names] of additions) {
      for (const name of names) {
        if (!known.has(name)) {
          spells.push({ name, level: spellLevel ? (spellCatalog.value.find(spell => spell.name === name)?.level ?? spellLevel) : 0, note: name === unrestricted ? unrestrictedSpellNote : null })
          known.add(name)
        }
      }
    }

    for (const name of bonusPicks.value) {
      const spell = awardRows.value.find(row => row.name === name)
      if (spell) spells.push({ name, level: spell.level, note: spellAward.value?.name ?? null })
    }
    if (feat && featChoices.caster) {
      const note = `专长 · ${feat.name} · ${featCasters[featChoices.caster[0]]}`
      for (const name of featChoices.cantrips ?? []) spells.push({ name, level: 0, note })
      for (const name of featChoices.spells ?? []) spells.push({ name, level: 1, note })
    }
    for (const spell of careerGrants.value) {
      if (!spells.some(existing => existing.name === spell.name)) spells.push(spell)
    }
    const proficiencies = card.sheet.proficiencies
    const merge = (items: string[] = [], extra: string[] = []) => [...new Set([...items, ...extra])]
    const oldPerception = card.sheet.skills.some(skill => skill.name === '察觉')
    const newPerception = skills.some(skill => skill.name === '察觉')
    const bard = draft.value.classCode === 'bard'
    const valor = bard && draft.value.subclassCode === 'valor'
    const jack = bard && level >= 2 ? Math.floor(proficiency / 2) : 0
    const oldJack = bard && card.level >= 2 ? Math.floor(baseCombat.proficiencyBonus / 2) : 0
    const sheet = {
      ...card.sheet,
      featureChoices: {
        ...upgradedFeatureChoices.value,
        ['hp:' + level]: (hpMode.value === 'fixed' ? '固定值 ' : '掷骰 ') + hpDieGain.value,
      },
      languages: merge(card.sheet.languages, [
        ...druidLanguages.value, ...gainedLanguages.value, ...(feat?.id === 'linguist' ? featChoices.languages : []),
      ]),
      proficiencies: {
        armor: merge(proficiencies?.armor, [...(valor ? ['中甲', '盾'] : domainArmor.value), ...(feat?.armor ?? [])]),
        weapons: merge(merge(proficiencies?.weapons, valor ? ['军用武器'] : domainWeapons.value), feat?.id === 'weapon-master' ? featChoices.weapons
          : feat?.id === 'tavern-brawler' ? ['临时武器'] : []),
        tools: merge(proficiencies?.tools, [...druidTools.value, ...featSkills.filter(name => featTools.includes(name)), ...currentCareerPicks('studentOfWar')]),
      },
      attributes: card.sheet.attributes.map(attribute => {
        const row = rows.find(item => item.key === attribute.key)
        if (!row || row.final === attribute.value) return attribute

        const previous = attributeSourceLines(attribute.formula)
        const current = attributeSourceLines(row.formula)
        const formula = previous.length ? [...previous, ...current.slice(1)].join(' + ') : row.formula
        return { ...attribute, value: row.final, formula }
      }),
      skills,
      spells,
      gender: draft.value.gender || null,
      height: draft.value.height || null,
      weight: draft.value.weight || null,
      appearance: draft.value.appearance || null,
      personality: {
        trait: draft.value.trait || null,
        ideal: draft.value.ideal || null,
        bond: draft.value.bond || null,
        flaw: draft.value.flaw || null,
      },
      combat: {
        ...baseCombat,
        hitPoints: baseCombat.hitPoints + hpGain.value,
        speed: baseCombat.speed + (feat?.id === 'mobile' ? 10 : 0),
        initiative: baseCombat.initiative + jack - oldJack + mod('DEX') - oldMod('DEX') + (feat?.id === 'alert' ? 5 : 0),
        proficiencyBonus: proficiency,
        passivePerception: baseCombat.passivePerception + mod('WIS') - oldMod('WIS') +
          (newPerception ? proficiency * (allExpertise.value.includes('察觉') ? 2 : 1) : jack) -
          (oldPerception ? baseCombat.proficiencyBonus * (oldExpertise.value.includes('察觉') ? 2 : 1) : oldJack) +
          (feat?.id === 'observant' ? 5 : 0),
        savingThrows,
      },
    }

    const before = classicDefense(card, equipment)
    const after = classicDefense({ ...card, level, sheet, subclassName: draft.value.subclassName || card.subclassName }, equipment)
    sheet.combat.armorClass += after.ac - before.ac
    sheet.combat.speed += after.speed - before.speed
    return { level, sheet }
}
const upgradePreview = computed(() => upgradeCard.value && isLastStep.value && !isRevised.value && completed.value.every(Boolean)
  ? buildUpgrade(upgradeCard.value) : null)
const keywordLabel = (name: string) => findKeyword(name) && !name.includes('[') ? '[' + name + ']' : name
const stepHelp = computed(() => {
  if (isRevised.value || isCoc.value || canNext.value || finishing.value || !started.value) return ''
  switch (currentStep.value?.kind) {
    case 'attributes':
      if (isUpgrade.value) return hpPending.value ? '请填写本级生命骰点数。' : '请完成本级属性提升或专长选择。'
      if (attributeRows.value.some(a => !a.base || a.limitError)) return '请核对六项基础属性和上限。'
      return '请完成种族属性加值选择。'
    case 'skills': {
      const pending: string[] = []
      function count(label: string, used: number, limit: number) {
        if (used !== limit) pending.push(label + (used < limit ? '还需选 ' : '多选了 ') + Math.abs(limit - used) + ' 项')
      }
      if (!isUpgrade.value) count('技能', draft.value.selectedSkills.length, skillPickCount.value)
      for (const g of featureGroups.value) count(g.label, g.selected.length, g.count)
      count('戏法', draft.value.selectedCantrips.length, cantripLimit.value)
      count('法术', draft.value.selectedSpells.length, spellLimit.value)
      if (wizardLimit.value) count('准备法术', draft.value.wizardPrepared.length, wizardLimit.value)
      if (spellAward.value) count(spellAward.value.name, bonusPicks.value.length, spellAward.value.count)
      if (!spellReplacementReady.value) pending.push('请选择换入法术或取消替换')
      return pending.join(' · ')
    }
    case 'background':
      if (!draft.value.backgroundName) return '请选择背景。'
      if (!draft.value.alignmentCode && alignments.value.length) return '请选择阵营。'
      return '请核对背景、姓名和年龄。'
    default: return ''
  }
})
const reviewRows = computed(() => {
  const rows: { label: string; text: string; index: number }[] = []
  function add(kind: string, label: string, text?: string) {
    const index = visibleSteps.value.findIndex((item) => item.kind === kind)
    if (text && index >= 0) rows.push({ label, text, index })
  }
  const d = draft.value
  if (isRevised.value && revised.value && d.hero) {
    const s = revised.value.sheet
    add('revisedClass', '职业', d.hero.job)
    add('revisedSpecies', '物种', d.hero.species)
    add('revisedOrigin', '背景与专长', [d.hero.origin, s.backgroundFeatureName, s.featureChoices.人类起源专长].filter(Boolean).join(' · '))
    add('revisedScores', '最终属性', s.attributes.map(a => a.label + ' ' + a.value).join(' · '))
    add('revisedDetails', '技能', s.skills.map(x => x.name).join('、'))
    add('revisedDetails', '精通武器', s.featureChoices.武器精通)
    add('revisedDetails', '法术', [...(s.spells ?? [])].sort(compareSpells).map(x => x.name).join('、'))
  } else if (isUpgrade.value && upgradeCard.value && upgradePreview.value) {
    const old = upgradeCard.value.sheet
    const next = upgradePreview.value.sheet
    const stats = [['生命上限', 'hitPoints'], ['护甲等级', 'armorClass'], ['先攻', 'initiative'],
      ['熟练加值', 'proficiencyBonus'], ['速度', 'speed'], ['被动察觉', 'passivePerception']] as const
    add('attributes', '数值变化', stats.filter(([,k]) => old.combat[k] !== next.combat[k])
      .map(([label,k]) => label + ' ' + old.combat[k] + ' → ' + next.combat[k]).join(' · '))
    add('attributes', '属性', asiSummary.value)
    if (selectedFeat.value) add('attributes', '专长', featTitle(featSelection.value))
    add('subclass', '子职', d.subclassName)
    add('skills', '本级选择', featureGroups.value.flatMap(g => g.selected).map(keywordLabel).join('、'))
    add('skills', '替换', replacementFrom.value && replacementFrom.value + ' → ' + replacementTo.value)
    add('skills', '新增法术', next.spells.filter(x => !old.spells?.some(o => o.name === x.name)).sort(compareSpells).map(x => keywordLabel(x.name)).join('、'))
  } else if (!isUpgrade.value && !isCoc.value) {
    add('class', '职业', d.className)
    add('subclass', '子职', d.subclassName)
    add('race', '种族', [d.raceName, d.subraceName].filter(Boolean).join(' · '))
    add('background', '身份', [d.characterName.trim() || '未命名冒险者', d.backgroundName, d.alignmentName].filter(Boolean).join(' · '))
    add('attributes', '最终属性', attributeRows.value.map(a => a.label + ' ' + a.final).join(' · '))
    add('skills', '技能', sheetSkills.value.map(x => keywordLabel(x.name)).join('、'))
    add('skills', '法术', sortedSpellNames([...d.selectedCantrips, ...d.selectedSpells], spellCatalog.value).map(keywordLabel).join('、'))
  }
  return rows
})
async function finishUpgrade(): Promise<void> {
  const card = upgradeCard.value
  if (!card || !upgradePreview.value) return
  const { level, sheet } = upgradePreview.value
  finishing.value = true
  try {
    await request<CharacterDetail>({
      url: `/api/characters/${card.id}`,
      method: 'PUT',
      data: {
        level,
        expectedUpdatedAt: card.updatedAt,
        name: draft.value.characterName.trim() || card.name,
        age: draft.value.age,
        // 升级刚好到子职等级时可能刚选好子职，一并写回；其它情况保持原卡
        subclassName: draft.value.subclassName || card.subclassName,
        sheet,
      },
    })

    submitted.value = true
    uni.showToast({ title: `升到 Lv.${level}`, icon: 'none' })
    const pages = getCurrentPages()
    const previous = pages[pages.length - 2]
    if (previous?.route === 'pages/detail/detail') uni.navigateBack()
    else uni.redirectTo({ url: `/pages/detail/detail?id=${card.id}` })
  } catch {
    // 失败就留在流程里，用户可以再点「保存升级」
  } finally {
    finishing.value = false
  }
}

function toast(title: string): void {
  uni.showToast({ title, icon: 'none' })
}

function scrollTop(): void {
  uni.pageScrollTo({ scrollTop: 0, duration: 200 })
}
// 步骤面板拆到 components/create/steps/，通过 provide 拿状态与处理函数
provide('createWizard', {
  // AttributesStepPanel
  asiMode, asiPlus1, asiPlus2, asiSummary, attributeError,
  attributeRolling, attributeRows, limitStartingScores, attributeSnapshot, chosenRaceChoices,
  currentHitPoints, currentStep, draft, hasFilledAttributes, hitDieSides,
  housePlus1, housePlus2, hpBreakdown, hpDieInput, hpFixedGain,
  hpGain, hpMode, hpPending, isAsiLevel, featSelection,
  availableFeats, selectedFeat, featChoiceGroups, featCatalogLoading, featCatalogError,
  pickFeat, pickFeatOption, loadFeatSpells, isUpgrade, nextHitPoints,
  openAttributeSheet, openStatSheet, pickAsi, pickHouseBonus, raceChoice,
  raceChoiceLabel, raceOption, rollAttributeValues, rollHitDie, setAsiMode,
  setAttributeValue, setHpDieInput, setHpMode, toggleRaceChoice, upgradeTargetLevel,
  // BackgroundStepPanel
  CUSTOM_BACKGROUND_CODE, DEFAULT_ACCENT, alignments, alignmentsError, alignmentsLoading,
  backgroundCatalog, backgroundOption, failedAlignmentIcons, grantedLanguages, languageCatalog,
  languagePickCount, languageRows, loadAlignments, markAlignmentIconFailed, openAlignmentSheet,
  openBackgroundDetail, pickBackground, pickLanguage, pickedAlignment, randomCharacterName,
  setCustomBackgroundText, setCustomLanguageCount, setDraftAge, setDraftText, skillRows,
  toggleCustomSkill,
  // ClassStepPanel
  classes, classesError, classesLoading, coverFor, failedCovers,
  loadClasses, openDetail, pickClass,
  // EquipmentStepPanel
  armorOption, combatSummary, equipmentCatalog, equipmentError, ensureEquipmentData,
  instruments, druidExtras, clericArmors, clericExtras, equipmentKits, kitSummary, pickKit, pickWeapon, selectedKit,
  selectedWeapon, signed, upgradeCard, weaponOptions,
  // RaceStepPanel
  abilityText, loadRaces, pickRace, races, racesError,
  racesLoading, toggleHouseRule, visibleTraits,
  // SkillsStepPanel
  spellAward, awardRows, bonusPicks, pickAward, canReplaceSpell,
  replaceableSpells, spellCatalog, bonusCatalog, replacementRows, replacementFrom, replacementTo, pickReplacementFrom,
  pickReplacementTo, ensureSkillsData, featureCatalogClass, cantripLimit, cantripRows,
  featureGroups, loadSpells, pickFeature, pickSkill, pickSpell,
  skillCatalog, skillHintText, skillPickCount, careerSwapRule, careerSwapSources,
  careerSwapOptions, careerSwapFrom, careerSwapTo, pickCareerSwapFrom, pickCareerSwapTo,
  wizardLimit, toggleWizardPrepared, grantRows, spellHintText, spellLimit, spellRows1, spellsError, spellsLoading,
  // SubclassStepPanel
  devMode, failedSubclassCovers, loadSubclasses, pickSubclass, subclassCover,
  subclassLevel, subclassRequired, subclasses, subclassesError, subclassesLoading,
  // SubraceStepPanel
  loadSubraces, pickSubrace, subraces, subracesError, subracesLoading,
})
</script>
