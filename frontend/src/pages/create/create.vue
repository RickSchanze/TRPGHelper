<template>
  <view class="page wizard-page create-wizard" :class="{ 'wizard-page-docked': flowActive }">
    <AppHeader current="create" />

    <view class="hero">
      <view class="hero-en">{{ isUpgrade ? 'LEVEL UP' : 'WHO ARE YOU' }}</view>
      <view class="hero-zh">{{ isUpgrade ? '升级' : '你是谁' }}</view>
    </view>

    <!-- 升级模式：同一套车卡流程，数据从原卡来，最后存回原卡 -->
    <view v-if="isUpgrade && upgradeCard" class="upgrade-banner">
      <view class="upgrade-banner-head">
        <text class="upgrade-badge">升级模式</text>
        <text class="upgrade-level">Lv.{{ upgradeCard.level }} → Lv.{{ upgradeCard.level + 1 }}</text>
      </view>
    </view>

    <!-- 前置条件：选择规则书。它不算车卡流程里的步骤。 -->
    <view v-if="!started" class="panel">
      <view class="panel-title">选择规则书</view>
      <view class="muted rulebook-hint">规则书决定属性模板和素材范围，选完才进入车卡流程，它本身不算一步。</view>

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
          {{ flowLoading ? '正在加载流程…' : '开始车卡' }}
        </button>
      </view>
    </view>

    <!-- 车卡流程：步骤数量和顺序来自管理台配置 -->
    <template v-else>
      <view v-if="flowLoading" class="panel">
        <text class="muted">正在加载车卡流程…</text>
      </view>

      <view v-else-if="flowError" class="panel load-error" @tap="loadFlow">
        <text class="muted">流程加载失败，点这里重试</text>
      </view>

      <view v-else-if="!steps.length" class="panel">
        <view class="panel-title">这个规则书还没配置车卡流程</view>
        <text class="muted">去管理台的「车卡流程」里加一步（比如「选择职业」），再回来刷新。</text>
      </view>

      <template v-else>
        <!-- 开发者模式开关：H5 / App 才有，微信小程序里整块不编译 -->
        <!-- #ifndef MP-WEIXIN -->
        <view class="dev-mode-row">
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

        <view
          class="stepper-viewport"
          @touchstart="onStepperTouchStart"
          @touchmove="onStepperTouchMove"
          @touchend="onStepperTouchEnd"
          @touchcancel="onStepperTouchEnd"
        >
          <view
            class="stepper"
            :style="{
              transform: `translateX(-${stepperOffset}px)`,
              transition: stepperDragging ? 'none' : 'transform 0.25s ease',
            }"
          >
            <view
              v-for="(item, index) in visibleSteps"
              :key="item.id"
              class="step"
              :class="{
                'step-active': step === index + 1,
                'step-done': isStepDone(index),
                'step-clickable': isStepDone(index) || step > index + 1,
              }"
              @tap="jumpToStep(index)"
            >
              <view class="step-dot">{{ isStepDone(index) && step !== index + 1 ? '✓' : index + 1 }}</view>
              <KeywordText class="step-label" :text="item.title" />
            </view>
          </view>
        </view>

        <!-- 各步骤面板：拆在 components/create/steps/，条件与原来一致 -->
        <ClassStepPanel v-if="isClassStep" />
        <SubclassStepPanel v-else-if="isSubclassStep" />
        <RaceStepPanel v-else-if="isRaceStep" />
        <SubraceStepPanel v-else-if="isSubraceStep" />
        <BackgroundStepPanel v-else-if="isBackgroundStep" />
        <AttributesStepPanel v-else-if="isAttributesStep" />
        <SkillsStepPanel v-else-if="isSkillsStep" />
        <EquipmentStepPanel v-else-if="isEquipmentStep" />

        <!-- 其它类型的步骤：面板还没做，先按配置占位 -->
        <view v-else class="panel placeholder-panel">
          <view class="panel-title">
            <KeywordText :text="currentStep?.title" />
          </view>
          <text class="muted">这一步的面板还在开发中，先往下走。</text>
          <text class="placeholder-kind muted">步骤类型：{{ currentStep?.kind }}</text>
        </view>
      </template>
    </template>

    <!-- 右侧索引：滑动时展开，停下后缩成一条细线，不挡着读卡片 -->
    <view
      v-if="railOptions.length > 1"
      class="class-rail"
      :class="{ 'rail-idle': !railOpen }"
      @tap="wakeRail"
    >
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

    <!-- 流程操作固定在右下角：种族 / 亚种这类长列表不用滚到底，每一步都有 -->
    <view v-if="flowActive" class="wizard-dock">
      <button
        class="btn btn-plain"
        hover-class="btn-pressed"
        hover-stay-time="80"
        :disabled="finishing"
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
    <view v-if="alignmentSheetVisible" class="align-mask" @tap="closeAlignmentSheet">
      <view class="align-sheet" @tap.stop>
        <view class="align-sheet-head">
          <view class="align-sheet-title">阵营</view>
          <text class="align-sheet-close" @tap="closeAlignmentSheet">×</text>
        </view>
        <view class="muted align-sheet-hint">
          守序 ↔ 混乱是做事的方式，善良 ↔ 邪恶是动机；点右上角的「i」看每格的解释。
        </view>

        <view class="align-grid">
          <view
            v-for="item in alignments"
            :key="item.code"
            class="align-cell"
            :class="{ 'align-cell-selected': draft.alignmentCode === item.code }"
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
            <view v-if="draft.alignmentCode === item.code" class="align-check">✓</view>
          </view>
        </view>
      </view>
    </view>

    <!-- 背景详情：点「详情」看技能 / 工具 / 语言 / 装备 / 特性 -->
    <view v-if="backgroundDetailVisible && backgroundDetailItem" class="attr-mask" @tap="closeBackgroundDetail">
      <view class="attr-sheet" @tap.stop>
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
          <view class="bg-detail-long-text">{{ backgroundDetailItem.detail }}</view>
        </view>
        <view class="bg-grant">
          <view class="bg-grant-row">
            <KeywordText class="muted" :text="'[技能熟练]'" />
            <text>{{ backgroundDetailItem.skills.join('、') || '无' }}</text>
          </view>
          <view class="bg-grant-row">
            <text class="muted">工具</text>
            <text>{{ backgroundDetailItem.tools || '无' }}</text>
          </view>
          <view class="bg-grant-row">
            <text class="muted">额外语言</text>
            <text>{{ backgroundDetailItem.languageCount }} 门</text>
          </view>
          <view class="bg-grant-row">
            <text class="muted">装备</text>
            <text>{{ backgroundDetailItem.equipment || '无' }}</text>
          </view>
          <view class="bg-grant-row">
            <text class="muted">背景特性</text>
            <text>
              {{ backgroundDetailItem.featureName
                ? `${backgroundDetailItem.featureName}：${backgroundDetailItem.featureText}`
                : '无' }}
            </text>
          </view>
        </view>
        <button class="btn attr-sheet-done" hover-class="btn-pressed" hover-stay-time="80" @tap="closeBackgroundDetail">
          完成
        </button>
      </view>
    </view>

    <!-- 属性来源：点属性的卡弹出来，一项项说清楚这个数怎么来的 -->
    <view v-if="attributeSheetVisible && attributeSheetRow" class="attr-mask" @tap="closeAttributeSheet">
      <view class="attr-sheet" @tap.stop>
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
          <view v-for="(source, index) in attributeSheetRow.sources" :key="index" class="attr-source">
            <view class="attr-source-main">
              <text class="attr-source-label">{{ source.label }}</text>
              <text class="attr-source-value" :class="{ 'attr-source-plus': source.label !== '初始' }">
                {{ source.label === '初始' ? source.value : signed(source.value) }}
              </text>
            </view>
            <view class="attr-source-note muted">{{ source.note }}</view>
          </view>
          <view v-if="!attributeSheetRow.sources.length" class="muted">还没有数值。</view>
        </view>

        <button class="btn attr-sheet-done" hover-class="btn-pressed" hover-stay-time="80" @tap="closeAttributeSheet">
          完成
        </button>
      </view>
    </view>

    <!-- 衍生数值来源：生命值 / AC / 先攻 / 被动察觉，点一下看怎么算出来的 -->
    <view v-if="statSheetVisible && statSheetRow" class="attr-mask" @tap="closeStatSheet">
      <view class="attr-sheet" @tap.stop>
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

    <KeywordModal />

    <ClassDetailModal
      :visible="detailVisible"
      :option="detailClass"
      :system-code="draft.systemCode"
      @close="detailVisible = false"
    />
  </view>
</template>

<script setup lang="ts">
import { computed, nextTick, provide, ref, watch } from 'vue'
import { onHide, onLoad, onPageScroll, onUnload } from '@dcloudio/uni-app'
import { request } from '../../api/http'
import type {
  AbilityScoresResponse,
  AlignmentOption,
  BackgroundDetail,
  CharacterDetail,
  ClassOption,
  ClassLevels,
  CreationFlow,
  CreationStep,
  EquipmentKit,
  EquipmentResponse,
  FeatureOption,
  GameSystem,
  LanguageOption,
  RaceOption,
  SkillOption,
  SpellOption,
  SubclassOption,
  SubraceOption,
  WeaponOption,
} from '../../api/types'
import { clearDraft, emptyDraft, loadDraft, saveDraft, type CreateDraft } from '../../stores/createDraft'
import { ensureKeywords, findKeyword, openKeyword } from '../../stores/keywords'
import AppHeader from '../../components/AppHeader/AppHeader.vue'
import KeywordText from '../../components/KeywordText/KeywordText.vue'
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
/** 升级模式：从哪张卡升上来（空 = 车新卡）；流程和排版与车卡完全同一套 */
const upgradeId = ref('')
const upgradeCard = ref<CharacterDetail | null>(null)
const isUpgrade = computed(() => Boolean(upgradeId.value))
const systems = ref<GameSystem[]>([])
const steps = ref<CreationStep[]>([])
const classes = ref<ClassOption[]>([])
const subclasses = ref<SubclassOption[]>([])
const races = ref<RaceOption[]>([])
const subraces = ref<SubraceOption[]>([])
/** 阵营（九宫格）：不跟随职业 / 种族，单独一份 */
const alignments = ref<AlignmentOption[]>([])
const alignmentsLoaded = ref(false)
const alignmentSheetVisible = ref(false)
/** 决定属性：生成中标记、属性来源弹窗 */
const attributeRolling = ref(false)
const attributeError = ref(false)
const attributeSheetVisible = ref(false)
const attributeSheetKey = ref<string | null>(null)
/** 衍生数值（生命值 / AC / 先攻 / 被动察觉）的来源弹窗 */
const statSheetVisible = ref(false)
const statSheetKey = ref<string | null>(null)
/** 子职 / 亚种列表是按哪个职业 / 种族加载的，用来判断「没有内容」是不是真的 */
const subclassCatalogCode = ref<string | null>(null)
const subraceCatalogCode = ref<string | null>(null)
const flowLoading = ref(false)
const flowError = ref(false)
const classesLoading = ref(false)
const classesError = ref(false)
const subclassesLoading = ref(false)
const subclassesError = ref(false)
const racesLoading = ref(false)
const racesError = ref(false)
const subracesLoading = ref(false)
const subracesError = ref(false)
const alignmentsLoading = ref(false)
const alignmentsError = ref(false)
const ready = ref(false)
const started = ref(false)
const finishing = ref(false)
const failedIcons = ref<Record<string, boolean>>({})
const failedCovers = ref<Record<string, boolean>>({})
const failedSubclassCovers = ref<Record<string, boolean>>({})
const failedAlignmentIcons = ref<Record<string, boolean>>({})
const activeRailIndex = ref(0)
const railTops = ref<number[]>([])
const jumping = ref(false)
/** 右侧索引是否展开：滑动时展开，停下滑动后缩成一条细线，不挡着读卡片 */
const railOpen = ref(false)
const RAIL_IDLE_MS = 1000
let railIdleTimer: ReturnType<typeof setTimeout> | null = null
let railWakeMutedUntil = 0
const detailVisible = ref(false)
const detailClass = ref<ClassOption | null>(null)

/** 顶部步骤条：最多露出 3 个，横向拖动查看前后的步骤 */
const stepperWidth = ref(0)
const stepperOffset = ref(0)
const stepperDragging = ref(false)
const stepperStepWidth = computed(() => (stepperWidth.value > 0 ? stepperWidth.value / 3 : 0))
const stepperMaxStart = computed(() => Math.max(0, visibleSteps.value.length - 3))
let stepperStartX = 0
let stepperBaseOffset = 0
let stepperMoved = false
let stepperTapLock = false
let stepperMeasureRetries = 0

let jumpTimer: ReturnType<typeof setTimeout> | null = null
let scrollTimer: ReturnType<typeof setTimeout> | null = null

const step = computed(() => draft.value.step)
const currentStep = computed<CreationStep | null>(() => visibleSteps.value[draft.value.step - 1] ?? null)
const isClassStep = computed(() => currentStep.value?.kind === 'class')
const isSubclassStep = computed(() => currentStep.value?.kind === 'subclass')
/**
 * 各职业获得子职的等级（2014《玩家手册》）：牧师、术士、邪术师 1 级；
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
const UPGRADE_LOCKED_KINDS = new Set(['class', 'race', 'subrace', 'background'])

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
const DEV_MODE_KEY = 'trpghelper.create.devMode'
const devMode = ref(false)
const subclassStepHidden = computed(() => {
  if (isUpgrade.value) {
    // 升级：已有子职就跳过；没有子职时只有这次升级正好拿到子职才出现
    return !upgradeGainsSubclass.value && !devMode.value
  }

  return !subclassRequired.value && !devMode.value
})

/**
 * 实际展示的步骤：默认把「1 级不需要子职」的「选择子职」整步去掉，
 * 这样 draft.step 始终是可见步骤的序号；开发者模式打开时它才回到流程里。
 * 升级模式再把已经定下来的步骤（职业 / 种族 / 亚种 / 背景）整步去掉，只留下会变的部分。
 */
const visibleSteps = computed(() =>
  steps.value.filter((item) => {
    if (item.kind === 'subclass' && subclassStepHidden.value) {
      return false
    }

    if (isUpgrade.value && UPGRADE_LOCKED_KINDS.has(item.kind)) {
      return false
    }

    return true
  }),
)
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
const asiMode = ref<'plus2' | 'plus1x2'>('plus2')
const asiPlus2 = ref<string | null>(null)
const asiPlus1 = ref<string[]>([])
const asiBonuses = computed<Record<string, number>>(() => {
  const map: Record<string, number> = {}
  if (!isAsiLevel.value) {
    return map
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
  if (!isAsiLevel.value) {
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

function setAsiMode(mode: 'plus2' | 'plus1x2'): void {
  if (asiMode.value === mode) {
    return
  }

  asiMode.value = mode
  asiPlus2.value = null
  asiPlus1.value = []
}

/** 点属性 chip 选择 / 取消这次升级的 +2 或 +1；已经到 20 的不能再选 */
function pickAsi(key: string): void {
  if (!isAsiLevel.value) {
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

/** 六项属性：初始数值 + 种族 / 亚种 / 自选加值，每一项都带着来源 */
const attributeRows = computed<AttributeRow[]>(() =>
  attributeTemplates.value.map((template) => {
    const base = draft.value.attributeValues[template.key] ?? 0
    const sources: AttributeSource[] = []

    if (base > 0) {
      sources.push({ label: '初始', note: '车卡时填写', value: base })
    }

    if (draft.value.houseRuleAbilityScores) {
      const raceName = raceOption.value?.name ?? '种族'

      if (housePlus2.value === template.key) {
        sources.push({
          label: `种族「${raceName}」`,
          note: '任意两项 +2 / +1',
          value: 2,
          short: '种族 +2',
        })
      }

      if (housePlus1.value === template.key) {
        sources.push({
          label: `种族「${raceName}」`,
          note: '任意两项 +2 / +1',
          value: 1,
          short: '种族 +1',
        })
      }
    } else {
      const race = raceOption.value
      if (race) {
        for (const bonus of race.abilityBonuses ?? []) {
          if (bonus.key === template.key) {
            sources.push({
              label: `种族「${race.name}」`,
              note: `${bonus.label} +${bonus.value}`,
              value: bonus.value,
              short: `${race.name} +${bonus.value}`,
            })
          }
        }

        if (raceChoice.value && chosenRaceChoices.value.includes(template.key)) {
          sources.push({
            label: `种族「${race.name}」`,
            note: raceChoice.value.label,
            value: raceChoice.value.value,
            short: `自选 +${raceChoice.value.value}`,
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
              short: `${subrace.name} +${bonus.value}`,
            })
          }
        }
      }
    }

    // 升级时只有职业表的属性值提升等级能加值，且不能超过 20
    if (isAsiLevel.value) {
      const wanted = asiBonuses.value[template.key] ?? 0
      if (wanted > 0) {
        const withoutAsi = sources.reduce((sum, source) => sum + source.value, 0)
        const applied = Math.min(wanted, Math.max(0, 20 - withoutAsi))
        if (applied > 0) {
          sources.push({
            label: `属性提升（第 ${upgradeTargetLevel.value} 级）`,
            note: '升级时选择，上限 20',
            value: applied,
            short: `第 ${upgradeTargetLevel.value} 级属性提升`,
          })
        }
      }
    }

    const final = sources.reduce((sum, source) => sum + source.value, 0)

    return {
      key: template.key,
      label: template.label,
      base,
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
      value: String(Math.max(1, sides + con)),
      sources: [
        { label: '职业生命骰', note: `${className} ${hitDie}，1 级直接取满`, value: sides, plus: false },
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
  } else if (draft.value.classCode === 'monk') {
    armorClass = 10 + dex + wis
    acSources.push(
      { label: '基础 AC', note: '不穿护甲时的起始值', value: 10, plus: false },
      { label: '敏捷调整值', note: dexNote, value: dex, plus: true },
      { label: '感知调整值', note: '武僧「无甲防御」把感知也计入 AC', value: wis, plus: true },
    )
  } else {
    acSources.push(
      { label: '基础 AC', note: '不穿护甲时的起始值', value: 10, plus: false },
      { label: '敏捷调整值', note: dexNote, value: dex, plus: true },
    )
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
  items.push({
    key: 'passivePerception',
    label: '被动察觉',
    value: String(10 + wis + (perceptionProficient ? 2 : 0)),
    sources: [
      { label: '基础值', note: '被动检定从 10 起算', value: 10, plus: false },
      { label: '感知调整值', note: `感知 ${wisRow?.final ?? 10} → 调整值 ${signed(wis)}`, value: wis, plus: true },
      ...(perceptionProficient
        ? [{ label: '察觉熟练', note: '背景 / 种族给的熟练，加值 +2', value: 2, plus: true }]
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
const hpGain = computed(() => {
  if (!isUpgrade.value || hpPending.value) {
    return 0
  }

  const die = hpDieGain.value
  const levelGain = Math.max(1, die + newConModifier.value)
  // 属性提升把体质调整值抬高时，之前每一级也补回差值（PHB：等于当前等级）
  const retroactive = (newConModifier.value - oldConModifier.value) * (upgradeCard.value?.level ?? 0)
  return levelGain + retroactive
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
  const retroactive = hpGain.value - Math.max(1, die + newConModifier.value)
  if (retroactive !== 0) {
    parts.push(`体质提升回溯 ${signed(retroactive)}`)
  }

  return parts.join(' + ')
})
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
const railSelectedCode = computed(() => {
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
  isClassStep.value ? '.class-card' : isRaceStep.value ? '.race-card' : '.subrace-card',
)
const isLastStep = computed(
  () => visibleSteps.value.length > 0 && draft.value.step >= visibleSteps.value.length,
)
/** 车卡流程里才显示右下角那组「上一步 / 下一步」 */
const flowActive = computed(() => started.value && visibleSteps.value.length > 0)
const nextLabel = computed(() => {
  if (!isLastStep.value) {
    return '下一步'
  }

  if (isUpgrade.value) {
    return finishing.value ? '保存中…' : '保存升级'
  }

  return finishing.value ? '提交中…' : '完成'
})
const canNext = computed(() => {
  if (!currentStep.value) {
    return false
  }

  // 升级模式：原卡上已经有的信息不再要求重选，只有这次升级真正要做的那一步才卡「下一步」
  if (isUpgrade.value) {
    if (isSubclassStep.value) {
      if (subclassesLoading.value && !draft.value.subclassCode) {
        return false
      }

      return !subclasses.value.length || Boolean(draft.value.subclassCode)
    }

    // 属性提升等级必须按 5E 选好（一项 +2 或两项各 +1）；生命值也要先掷骰或选固定
    if (isAttributesStep.value) {
      return asiReady.value && hpReady.value
    }

    return true
  }

  if (isClassStep.value) {
    return Boolean(draft.value.classCode)
  }

  if (isSubclassStep.value) {
    // 列表还在路上时先别放行，免得把「还没加载」当成「没有内容、可以跳过」
    if (subclassesLoading.value && !draft.value.subclassCode) {
      return false
    }

    // 该职业还没配置子职时允许跳过
    if (!subclasses.value.length) {
      return true
    }

    // 1 级就有子职的职业（牧师 / 术士 / 邪术师）必须选；其余职业这一步只是预选
    return !subclassRequired.value || Boolean(draft.value.subclassCode)
  }

  if (isRaceStep.value) {
    if (racesLoading.value && !draft.value.raceCode) {
      return false
    }

    // 没配种族时允许跳过
    return races.value.length === 0 || Boolean(draft.value.raceCode)
  }

  if (isSubraceStep.value) {
    if (subracesLoading.value && !draft.value.subraceCode) {
      return false
    }

    // 该种族没有亚种（或还没配）时允许跳过
    return subraces.value.length === 0 || Boolean(draft.value.subraceCode)
  }

  if (isBackgroundStep.value) {
    if (alignmentsLoading.value) {
      return false
    }

    const alignmentReady = alignments.value.length === 0 || Boolean(draft.value.alignmentCode)
    const backgroundReady =
      Boolean(draft.value.backgroundCode) &&
      (draft.value.backgroundCode !== CUSTOM_BACKGROUND_CODE || draft.value.customBackground.name.trim().length > 0)
    return alignmentReady && backgroundReady
  }

  if (isAttributesStep.value) {
    return attributesReady()
  }

  if (isSkillsStep.value) {
    return skillsReady.value && featuresReady.value && spellsReady.value
  }

  if (isEquipmentStep.value) {
    return equipmentReady.value
  }

  return true
})

/** 步骤打勾只看是否真的选过，不看它排在第几个 */
function isStepDone(index: number): boolean {
  const item = visibleSteps.value[index]
  if (!item) {
    return false
  }

  switch (item.kind) {
    case 'class':
      return Boolean(draft.value.classCode)
    case 'subclass':
      // 1 级就要选子职的职业必须选；其余职业这一步只是预选，跳过也算完成
      if (subclassRequired.value) {
        return Boolean(draft.value.subclassCode)
      }
      // 该职业没有子职内容时也算完成
      return (
        Boolean(draft.value.subclassCode) ||
        (!subclassesLoading.value && subclassCatalogCode.value === draft.value.classCode) ||
        !subclasses.value.length
      )
    case 'race':
      return Boolean(draft.value.raceCode)
    case 'subrace':
      // 该种族没有亚种内容时，选好种族就算完成
      return (
        Boolean(draft.value.subraceCode) ||
        (Boolean(draft.value.raceCode) &&
          !subracesLoading.value &&
          subraceCatalogCode.value === draft.value.raceCode &&
          subraces.value.length === 0)
      )
    case 'background':
      return (
        (Boolean(draft.value.alignmentCode) || (alignmentsLoaded.value && alignments.value.length === 0)) &&
        Boolean(draft.value.backgroundCode) &&
        (draft.value.backgroundCode !== CUSTOM_BACKGROUND_CODE || draft.value.customBackground.name.trim().length > 0)
      )
    case 'attributes':
      return attributesReady()
    case 'skills':
      return skillsReady.value && featuresReady.value && spellsReady.value
    case 'equipment':
      return equipmentReady.value
    default:
      return false
  }
}

let saveTimer: ReturnType<typeof setTimeout> | null = null

function scheduleSave(): void {
  if (!ready.value) {
    return
  }

  if (saveTimer) {
    clearTimeout(saveTimer)
  }

  saveTimer = setTimeout(() => {
    persistDraft()
  }, 250)
}

watch(draft, scheduleSave, { deep: true })

watch(
  () => draft.value.step,
  (value) => {
    const item = visibleSteps.value[value - 1]
    // 换步骤后旧的卡片位置全部作废
    railTops.value = []
    activeRailIndex.value = 0
    // 九宫格只在当前步骤里开，切步骤就收起来
    alignmentSheetVisible.value = false
    attributeSheetVisible.value = false
    statSheetVisible.value = false
    // 步骤条跟着当前步骤走，保证它落在一屏三个里
    syncStepperToStep()

    if (item?.kind === 'subclass') {
      void loadSubclasses()
    }

    if (item?.kind === 'class') {
      // 从子职步骤退回时卡片会重新挂载，重新量一次顶部位置
      void nextTick(() => setTimeout(measureRail, 60))
    }

    if (item?.kind === 'race') {
      void loadRaces()
    }

    if (item?.kind === 'subrace') {
      void loadSubraces()
    }

    if (item?.kind === 'background') {
      void loadAlignments()
    }

    if (item?.kind === 'attributes') {
      void ensureAttributeContext()
      // 属性页底部的 AC 要算上职业起始护甲，先把装备包加载好
      void ensureEquipmentData()
    }

    if (item?.kind === 'background') {
      void ensureBackgroundData()
    }

    if (item?.kind === 'skills') {
      void ensureSkillsData()
      void ensureSpellsData()
    }

    if (item?.kind === 'equipment') {
      void ensureEquipmentData()
    }
  },
)

// 步骤条只有进入流程后才渲染，等它出现再量一次宽度（切开发者模式会改变步骤数量，也要重量）
watch(
  [started, () => steps.value.length, () => visibleSteps.value.length],
  () => {
    void nextTick(() => measureStepper())
  },
)

onHide(() => {
  if (ready.value) {
    persistDraft()
  }
})
onUnload(() => {
  if (ready.value) {
    persistDraft()
  }

  if (railIdleTimer) {
    clearTimeout(railIdleTimer)
    railIdleTimer = null
  }

  // #ifdef H5
  window.removeEventListener('resize', measureStepper)
  document.removeEventListener('mousedown', onStepperMouseDown)
  // #endif
})

onLoad((options?: Record<string, string>) => {
  upgradeId.value = options?.upgrade ?? ''
  void init()
  // #ifdef H5
  window.addEventListener('resize', measureStepper)
  document.addEventListener('mousedown', onStepperMouseDown)
  // #endif
})

onPageScroll((event) => {
  // 一滚就展开右侧索引，停下再慢慢收回去。
  // 切换步骤时页面自己会滚到顶部，那种程序化滚动不算「玩家在滑动」，别把它闪出来
  if (Date.now() >= railWakeMutedUntil) {
    wakeRail()
  }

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

/** 一滑动就把右侧索引张开，闲置一会儿再让它收回去 */
function wakeRail(): void {
  railOpen.value = true
  if (railIdleTimer) {
    clearTimeout(railIdleTimer)
  }
  railIdleTimer = setTimeout(() => {
    railIdleTimer = null
    railOpen.value = false
  }, RAIL_IDLE_MS)
}

/** 程序化滚动（切步骤 / 点索引跳转）期间不唤醒索引，避免闪一下 */
function muteRailWake(ms: number): void {
  railWakeMutedUntil = Date.now() + ms
}

function measureRail(): void {
  const selector = railSelector.value
  if (!railOptions.value.length) {
    railTops.value = []
    return
  }

  const query = uni.createSelectorQuery()
  query.selectAll(selector).boundingClientRect()
  query.selectViewport().scrollOffset()
  query.exec((result) => {
    const rects = (result?.[0] ?? []) as Array<{ top: number }>
    const scrollTop = (result?.[1]?.scrollTop ?? 0) as number
    railTops.value = rects.map((rect) => rect.top + scrollTop)
  })
}

/* ---------------- 顶部步骤条：3 个一屏 + 左右拖动 ---------------- */

function measureStepper(): void {
  const query = uni.createSelectorQuery()
  query.select('.stepper-viewport').boundingClientRect()
  query.exec((result) => {
    const rect = (result?.[0] ?? null) as { width?: number } | null
    const width = rect?.width ?? 0

    if (width > 0) {
      stepperWidth.value = width
      stepperMeasureRetries = 0
      syncStepperToStep()
      return
    }

    // 刚切到流程页时元素可能还没排版，重试几次
    if (stepperMeasureRetries < 6) {
      stepperMeasureRetries += 1
      setTimeout(measureStepper, 120)
    }
  })
}

/** 当前步骤尽量落在可见的三个里（中间位置优先） */
function syncStepperToStep(): void {
  const width = stepperStepWidth.value
  if (!width) {
    return
  }

  const start = Math.min(Math.max(draft.value.step - 2, 0), stepperMaxStart.value)
  stepperOffset.value = start * width
}

function pointerX(event: { touches?: Array<{ clientX?: number }>; changedTouches?: Array<{ clientX?: number }>; clientX?: number }): number {
  const touch = event?.touches?.[0] ?? event?.changedTouches?.[0]
  return touch?.clientX ?? event?.clientX ?? 0
}

function stepperDragStart(x: number): void {
  if (!stepperStepWidth.value) {
    measureStepper()
  }

  stepperDragging.value = true
  stepperMoved = false
  stepperStartX = x
  stepperBaseOffset = stepperOffset.value
}

function stepperDragMove(x: number): void {
  const width = stepperStepWidth.value
  if (!stepperDragging.value || !width) {
    return
  }

  const delta = x - stepperStartX
  if (Math.abs(delta) > 6) {
    stepperMoved = true
  }

  stepperOffset.value = Math.min(
    Math.max(stepperBaseOffset - delta, 0),
    stepperMaxStart.value * width,
  )
}

function stepperDragEnd(): void {
  if (!stepperDragging.value) {
    return
  }

  stepperDragging.value = false
  const width = stepperStepWidth.value
  if (!width) {
    return
  }

  const start = Math.min(
    Math.max(Math.round(stepperOffset.value / width), 0),
    stepperMaxStart.value,
  )
  stepperOffset.value = start * width

  // 拖动结束后的那次 tap 不要误触步骤跳转
  if (stepperMoved) {
    stepperTapLock = true
    setTimeout(() => {
      stepperTapLock = false
    }, 260)
  }
}

function onStepperTouchStart(event: { touches?: Array<{ clientX?: number }> }): void {
  stepperDragStart(pointerX(event))
}

function onStepperTouchMove(event: { touches?: Array<{ clientX?: number }> }): void {
  stepperDragMove(pointerX(event))
}

function onStepperTouchEnd(event: { changedTouches?: Array<{ clientX?: number }> }): void {
  stepperDragMove(pointerX(event))
  stepperDragEnd()
}

/** H5 桌面端用鼠标拖动；监听挂在 document 上，避免 uni view 的事件绑定差异 */
function onStepperMouseDown(event: MouseEvent): void {
  if (event.button !== 0) {
    return
  }

  const viewport = document.querySelector('.stepper-viewport')
  const target = event.target
  if (!viewport || !(target instanceof Node) || !viewport.contains(target)) {
    return
  }

  stepperDragStart(event.clientX)
  const move = (ev: MouseEvent) => stepperDragMove(ev.clientX)
  const up = () => {
    window.removeEventListener('mousemove', move)
    window.removeEventListener('mouseup', up)
    stepperDragEnd()
  }

  window.addEventListener('mousemove', move)
  window.addEventListener('mouseup', up)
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
  query.selectViewport().scrollOffset()
  query.exec((result) => {
    const rects = (result?.[0] ?? []) as Array<{ top: number }>
    const scrollTop = (result?.[1]?.scrollTop ?? 0) as number
    const rect = rects[index]
    if (!rect) {
      measureRail()
      return
    }

    const isDesktop = uni.getSystemInfoSync().windowWidth >= 900
    muteRailWake(500)
    uni.pageScrollTo({
      scrollTop: Math.max(0, rect.top + scrollTop - (isDesktop ? 96 : 24)),
      duration: 300,
    })
  })
}

async function init(): Promise<void> {
  loadDevMode()

  // 升级模式：不读本地草稿，直接从原卡把数据填进来，流程与排版照旧
  if (upgradeId.value) {
    await initUpgrade()
    return
  }

  const restored = loadDraft()
  if (restored) {
    draft.value = restored
  }

  await loadSystems()

  if (draft.value.systemCode && draft.value.systemCode !== 'dnd5e') {
    draft.value.systemCode = null
    draft.value.classCode = null
    draft.value.className = ''
  }

  if (draft.value.systemCode) {
    await loadFlow()
    await loadClasses()
    started.value = true

    if (visibleSteps.value.length === 0) {
      draft.value.step = 1
    } else {
      draft.value.step = Math.min(Math.max(1, draft.value.step), visibleSteps.value.length)
    }
  } else {
    draft.value.step = 1
  }

  // 这一步不展示子职（1 级不需要选）时，把可能残留的预选清掉，免得卡面带着一个用不上的子职
  if (subclassStepHidden.value) {
    draft.value.subclassCode = null
    draft.value.subclassName = ''
  }

  ready.value = true
  void nextTick(() => measureStepper())
  void nextTick(() => measureStepper())

  if (currentStep.value?.kind === 'subclass') {
    void loadSubclasses()
  }

  if (currentStep.value?.kind === 'race') {
    void loadRaces()
  }

  if (currentStep.value?.kind === 'subrace') {
    void loadSubraces()
  }

  if (currentStep.value?.kind === 'background') {
    void loadAlignments()
  }

  if (currentStep.value?.kind === 'attributes') {
    void ensureAttributeContext()
  }

  if (currentStep.value?.kind === 'background') {
    void ensureBackgroundData()
  }

  if (currentStep.value?.kind === 'skills') {
    void ensureSkillsData()
    void ensureSpellsData()
  }

  if (currentStep.value?.kind === 'equipment') {
    void ensureEquipmentData()
  }
}

/**
 * 升级模式：读原卡 → 把数据铺进草稿 → 照车卡流程同一套步骤走一遍，最后存回原卡。
 * 排版、步骤、面板全部复用，不做另一套界面。
 */
async function initUpgrade(): Promise<void> {
  await loadSystems()

  const card = await request<CharacterDetail>({ url: `/api/characters/${upgradeId.value}` }).catch(() => null)
  if (!card) {
    toast('读不到这张卡')
    uni.navigateBack()
    return
  }

  if (card.level >= 20) {
    toast('已经 20 级了，不能再升')
    uni.navigateBack()
    return
  }

  upgradeCard.value = card
  draft.value = await buildDraftFromCard(card)

  // 属性值提升的等级按职业表来（战士 6/14、游荡者 10 级也有）
  asiMode.value = 'plus2'
  asiPlus2.value = null
  asiPlus1.value = []
  hpMode.value = 'fixed'
  hpDieInput.value = ''
  await loadClassLevels()

  await loadFlow()
  await loadClasses()

  // 升级时可能直接落在「决定属性」：先把种族 / 亚种加值准备好，
  // 否则属性页会先按「没有加值」算一遍，保存时把种族加值丢掉。
  await ensureAttributeContext()

  started.value = true
  draft.value.step = 1
  ready.value = true
  void nextTick(() => measureStepper())

  if (currentStep.value?.kind === 'subclass') {
    void loadSubclasses()
  }

  if (currentStep.value?.kind === 'race') {
    void loadRaces()
  }

  if (currentStep.value?.kind === 'background') {
    void loadAlignments()
    void ensureBackgroundData()
  }

  if (currentStep.value?.kind === 'attributes') {
    void ensureAttributeContext()
  }

  if (currentStep.value?.kind === 'skills') {
    void ensureSkillsData()
    void ensureSpellsData()
  }

  if (currentStep.value?.kind === 'equipment') {
    void ensureEquipmentData()
  }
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

  const [classes, races, alignments, backgrounds] = await Promise.all([
    request<ClassOption[]>({ url: `/api/generator/classes?systemCode=${systemCode}`, auth: false }).catch(() => []),
    request<RaceOption[]>({ url: `/api/generator/races?systemCode=${systemCode}`, auth: false }).catch(() => []),
    request<AlignmentOption[]>({ url: `/api/generator/alignments?systemCode=${systemCode}`, auth: false }).catch(() => []),
    request<BackgroundDetail[]>({ url: `/api/generator/backgrounds?systemCode=${systemCode}`, auth: false }).catch(() => []),
  ])

  const klass = classes.find((item) => item.name === card.className) ?? null
  next.classCode = klass?.code ?? null
  next.className = card.className ?? ''

  const subclassList = klass
    ? await request<SubclassOption[]>({
        url: `/api/generator/subclasses?systemCode=${systemCode}&classId=${klass.code}`,
        auth: false,
      }).catch(() => [])
    : []
  const subclass = subclassList.find((item) => item.name === card.subclassName) ?? null
  next.subclassCode = subclass?.code ?? null
  next.subclassName = card.subclassName ?? ''
  if (klass && subclass) {
    next.classStates[klass.code] = { subclassCode: subclass.code, subclassName: subclass.name }
  }

  const race = races.find((item) => item.name === card.raceName) ?? null
  next.raceCode = race?.code ?? null
  next.raceName = card.raceName ?? ''

  const subraceList = race
    ? await request<SubraceOption[]>({
        url: `/api/generator/subraces?systemCode=${systemCode}&raceId=${race.code}`,
        auth: false,
      }).catch(() => [])
    : []
  const subrace = subraceList.find((item) => item.name === card.subraceName) ?? null
  next.subraceCode = subrace?.code ?? null
  next.subraceName = card.subraceName ?? ''

  const background = backgrounds.find((item) => item.name === card.sheet.backgroundName) ?? null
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

  const alignment = alignments.find((item) => item.name === card.alignmentName) ?? null
  next.alignmentCode = alignment?.code ?? null
  next.alignmentName = card.alignmentName ?? ''

  // 卡面属性是「初始 + 种族 + 亚种 + 自选」的最终值，这里反推初始值
  const bonusOf = new Map<string, number>()
  for (const bonus of race?.abilityBonuses ?? []) {
    bonusOf.set(bonus.key, (bonusOf.get(bonus.key) ?? 0) + bonus.value)
  }
  for (const bonus of subrace?.abilityBonuses ?? []) {
    bonusOf.set(bonus.key, (bonusOf.get(bonus.key) ?? 0) + bonus.value)
  }

  const choice = race?.abilityChoices?.[0] ?? null
  if (choice) {
    // 自选加值落在哪几项上没有记录，随便挑几项扣掉即可：加回来时数值不变
    const templates = attributeTemplates.value.length ? attributeTemplates.value : DEFAULT_ATTRIBUTE_TEMPLATES
    const keys = templates
      .map((template) => template.key)
      .filter((key) => !bonusOf.has(key))
      .slice(0, Math.max(0, choice.count))
    next.attributeChoices['race'] = [...keys]
    for (const key of keys) {
      bonusOf.set(key, (bonusOf.get(key) ?? 0) + choice.value)
    }
  }

  const values: Record<string, number> = {}
  for (const attribute of card.sheet.attributes ?? []) {
    values[attribute.key] = Math.max(3, attribute.value - (bonusOf.get(attribute.key) ?? 0))
  }
  next.attributeValues = values

  next.selectedSkills = (card.sheet.skills ?? []).map((skill) => skill.name)
  next.featureChoices = { ...(card.sheet.featureChoices ?? {}) }
  const spells = card.sheet.spells ?? []
  next.selectedCantrips = spells.filter((spell) => spell.level === 0).map((spell) => spell.name)
  next.selectedSpells = spells.filter((spell) => spell.level === 1).map((spell) => spell.name)

  return next
}

async function loadSystems(): Promise<void> {
  try {
    systems.value = await request<GameSystem[]>({ url: '/api/systems', auth: false })
  } catch {
    // 错误提示已统一处理
  }
}

async function loadFlow(): Promise<void> {
  if (!draft.value.systemCode) {
    steps.value = []
    return
  }

  flowLoading.value = true
  flowError.value = false

  try {
    const flow = await request<CreationFlow>({
      url: `/api/creation-flow?systemCode=${draft.value.systemCode}`,
      auth: false,
    })
    steps.value = flow.steps ?? []
    await nextTick()
    measureStepper()
  } catch {
    flowError.value = true
    steps.value = []
  } finally {
    flowLoading.value = false
  }
}

async function loadClasses(): Promise<void> {
  classesLoading.value = true
  classesError.value = false

  try {
    const code = draft.value.systemCode ?? 'dnd5e'
    classes.value = await request<ClassOption[]>({
      url: `/api/generator/classes?systemCode=${code}`,
      auth: false,
    })

    await nextTick()
    setTimeout(measureRail, 250)
  } catch {
    classesError.value = true
  } finally {
    classesLoading.value = false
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
  if (!draft.value.classCode) {
    subclasses.value = []
    subclassCatalogCode.value = null
    return
  }

  if (subclassesLoading.value) {
    return
  }

  subclassesLoading.value = true
  subclassesError.value = false

  try {
    const code = draft.value.systemCode ?? 'dnd5e'
    const loadedFor = draft.value.classCode
    const list = await request<SubclassOption[]>({
      url: `/api/generator/subclasses?systemCode=${code}&classId=${encodeURIComponent(loadedFor)}`,
      auth: false,
    })
    subclasses.value = list
    subclassCatalogCode.value = loadedFor

    // 恢复的选择如果已经不在内容里，就清掉，避免下一步卡住
    if (
      draft.value.subclassCode &&
      !subclasses.value.some((item) => item.code === draft.value.subclassCode)
    ) {
      draft.value.subclassCode = null
      draft.value.subclassName = ''
    }

    syncClassState()
  } catch {
    subclassesError.value = true
    subclasses.value = []
    subclassCatalogCode.value = null
  } finally {
    subclassesLoading.value = false
  }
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
  if (racesLoading.value) {
    return
  }

  racesLoading.value = true
  racesError.value = false

  try {
    const code = draft.value.systemCode ?? 'dnd5e'
    races.value = await request<RaceOption[]>({
      url: `/api/generator/races?systemCode=${code}`,
      auth: false,
    })

    // 恢复的选择如果已经不在内容里，就清掉，避免下一步卡住
    if (draft.value.raceCode && !races.value.some((item) => item.code === draft.value.raceCode)) {
      draft.value.raceCode = null
      draft.value.raceName = ''
    }

    await nextTick()
    setTimeout(measureRail, 250)
  } catch {
    racesError.value = true
    races.value = []
  } finally {
    racesLoading.value = false
  }
}

function pickRace(option: RaceOption): void {
  if (draft.value.raceCode !== option.code) {
    // 换种族后，之前选的亚种和自选属性加值都不再适用
    draft.value.subraceCode = null
    draft.value.subraceName = ''
    draft.value.attributeChoices = { ...draft.value.attributeChoices, race: [] }
    subraces.value = []
    subraceCatalogCode.value = null
  }

  draft.value.raceCode = option.code
  draft.value.raceName = option.name
}

async function loadSubraces(): Promise<void> {
  if (!draft.value.raceCode) {
    subraces.value = []
    subraceCatalogCode.value = null
    return
  }

  if (subracesLoading.value) {
    return
  }

  subracesLoading.value = true
  subracesError.value = false

  try {
    const code = draft.value.systemCode ?? 'dnd5e'
    const loadedFor = draft.value.raceCode
    const list = await request<SubraceOption[]>({
      url: `/api/generator/subraces?systemCode=${code}&raceId=${encodeURIComponent(loadedFor)}`,
      auth: false,
    })
    subraces.value = list
    subraceCatalogCode.value = loadedFor

    // 恢复的选择如果已经不在内容里，就清掉，避免下一步卡住
    if (
      draft.value.subraceCode &&
      !subraces.value.some((item) => item.code === draft.value.subraceCode)
    ) {
      draft.value.subraceCode = null
      draft.value.subraceName = ''
    }

    await nextTick()
    setTimeout(measureRail, 250)
  } catch {
    subracesError.value = true
    subraces.value = []
    subraceCatalogCode.value = null
  } finally {
    subracesLoading.value = false
  }
}

function pickSubrace(option: SubraceOption): void {
  draft.value.subraceCode = option.code
  draft.value.subraceName = option.name
}

/* ---------------- 决定背景：阵营九宫格 ---------------- */

async function loadAlignments(): Promise<void> {
  if (alignmentsLoading.value) {
    return
  }

  alignmentsLoading.value = true
  alignmentsError.value = false

  try {
    const code = draft.value.systemCode ?? 'dnd5e'
    alignments.value = await request<AlignmentOption[]>({
      url: `/api/generator/alignments?systemCode=${code}`,
      auth: false,
    })
    alignmentsLoaded.value = true

    // 恢复的选择如果已经不在内容里，就清掉，避免下一步卡住
    if (
      draft.value.alignmentCode &&
      !alignments.value.some((item) => item.code === draft.value.alignmentCode)
    ) {
      draft.value.alignmentCode = null
      draft.value.alignmentName = ''
    }
  } catch {
    alignmentsError.value = true
    alignments.value = []
    alignmentsLoaded.value = false
  } finally {
    alignmentsLoading.value = false
  }
}

function openAlignmentSheet(): void {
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
  draft.value.alignmentCode = option.code
  draft.value.alignmentName = option.name
  alignmentSheetVisible.value = false
  persistDraft()
}

function hasAlignmentKeyword(name: string): boolean {
  return Boolean(findKeyword(name))
}

function openAlignmentKeyword(option: AlignmentOption): void {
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
  if (!rows.length || rows.some((row) => row.base <= 0)) {
    return false
  }

  if (draft.value.houseRuleAbilityScores) {
    return Boolean(housePlus2.value && housePlus1.value && housePlus2.value !== housePlus1.value)
  }

  if (raceChoice.value) {
    return chosenRaceChoices.value.length === raceChoice.value.count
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

  if (draft.value.raceCode && !subraces.value.length) {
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
function toggleRaceChoice(key: string): void {
  if (!raceChoice.value) {
    return
  }

  const chosen = [...chosenRaceChoices.value]
  const index = chosen.indexOf(key)
  if (index >= 0) {
    chosen.splice(index, 1)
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
  favoredEnemy: '宿敌',
  naturalExplorer: '自然探索者',
}

const skillCatalog = ref<SkillOption[]>([])
/** 法术目录：整份拉下来，按 level 分组（0 是戏法） */
const spellCatalog = ref<SpellOption[]>([])
const spellsLoading = ref(false)
const spellsError = ref(false)
/** 法术目录是按哪个职业加载的，换职业要重拉 */
const spellCatalogCode = ref<string | null>(null)
const languageCatalog = ref<LanguageOption[]>([])
const backgroundCatalog = ref<BackgroundDetail[]>([])
const featureCatalog = ref<FeatureOption[]>([])
const equipmentCatalog = ref<EquipmentResponse | null>(null)
const backgroundDetailVisible = ref(false)
const backgroundDetailItem = ref<BackgroundDetail | null>(null)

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

const equipmentKits = computed<EquipmentKit[]>(() => equipmentCatalog.value?.kits ?? [])
/** 选中的起始套装：草稿里记的 kitId 找不到就用第一套 */
const selectedKit = computed<EquipmentKit | null>(() => {
  const kits = equipmentKits.value
  if (!kits.length) {
    return null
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

  return kit.weaponIds
    .map((id) => equipmentCatalog.value?.weapons.find((weapon) => weapon.id === id))
    .filter((weapon): weapon is WeaponOption => Boolean(weapon))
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
  if ((raceOption.value?.skillChoiceCount ?? 0) > 0) {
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
const skillsReady = computed(() => draft.value.selectedSkills.length >= skillPickCount.value)

/** 1 级可学戏法数量；0 表示这个职业 1 级还不会施法 */
const cantripLimit = computed(() => classOption.value?.cantripsKnown ?? 0)
/**
 * 1 级要选几个 1 环法术：
 * - 已知制（吟游诗人 / 术士 / 邪术师）按表里的已知数量；
 * - 法师先把 6 个抄进法术书（spellsKnown 就是 6），准备数量另算；
 * - 准备制（牧师 / 德鲁伊）按「属性调整值 + 1」个准备。
 */
const spellLimit = computed(() => {
  const klass = classOption.value
  if (!klass || cantripLimit.value === 0) {
    return 0
  }

  const known = klass.spellsKnown ?? 0
  if (known > 0) {
    return known
  }

  const stat = (klass.preparedStat ?? '').trim()
  return stat ? Math.max(1, modifierOf(stat) + 1) : 0
})
/** 法师额外提示：法术书里能带多少、每长休能准备多少 */
const preparedNote = computed(() => {
  const klass = classOption.value
  const stat = (klass.preparedStat ?? '').trim()
  if (!klass || !stat) {
    return ''
  }

  const known = klass.spellsKnown ?? 0
  const prepared = Math.max(1, modifierOf(stat) + 1)
  return known > 0
    ? `法术书按 6 条抄，每长休可以准备 ${prepared} 个（${stat}调整值 + 1）。`
    : `按${stat}调整值 + 1 个准备，共 ${prepared} 个。`
})
const cantripRows = computed(() =>
  spellCatalog.value
    .filter((spell) => spell.level === 0)
    .map((spell) => ({ ...spell, chosen: draft.value.selectedCantrips.includes(spell.name) })),
)
const spellRows1 = computed(() =>
  spellCatalog.value
    .filter((spell) => spell.level === 1)
    .map((spell) => ({ ...spell, chosen: draft.value.selectedSpells.includes(spell.name) })),
)
const spellsReady = computed(
  () =>
    draft.value.selectedCantrips.length >= cantripLimit.value &&
    draft.value.selectedSpells.length >= spellLimit.value,
)
const spellHintText = computed(() => {
  const known = classOption.value?.spellsKnown ?? 0
  const tail = known > 0 && classOption.value?.preparedStat ? '（法术书）' : ''
  return `下面是可选池：戏法挑 ${cantripLimit.value} 个、1 环挑 ${spellLimit.value} 个${tail}`
})

const grantedLanguages = computed(() => raceOption.value?.languages ?? [])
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

const featureGroups = computed(() => {
  const groups = new Map<string, FeatureOption[]>()
  for (const option of featureCatalog.value) {
    const list = groups.get(option.optionType) ?? []
    list.push(option)
    groups.set(option.optionType, list)
  }

  return [...groups.entries()].map(([type, options]) => ({
    type,
    label: FEATURE_LABELS[type] ?? type,
    options,
  }))
})
const featuresReady = computed(() =>
  featureGroups.value.every((group) => Boolean(draft.value.featureChoices[group.type])),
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
  return Math.floor(((attributeFinal.value[key] ?? 10) - 10) / 2)
}

const proficientSkillNames = computed(
  () => new Set([...grantedSkills.value, ...draft.value.selectedSkills]),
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
  } else if (draft.value.classCode === 'monk') {
    armorClass = 10 + dex + wis
  } else {
    armorClass = 10 + dex + shield
  }

  const weapon = selectedWeapon.value
  const weaponMod = weapon ? modifierOf(weapon.ability === '力量' ? 'STR' : 'DEX') : 0

  const savingThrows: Record<string, number> = {}
  for (const name of (classOption.value?.savingThrows ?? '').split(',').map((item) => item.trim())) {
    const key = ABILITY_LABELS[name]
    if (key) {
      savingThrows[name] = modifierOf(key) + 2
    }
  }

  return {
    hitPoints: Math.max(1, sides + con),
    armorClass,
    initiative: dex,
    speed: raceOption.value?.speed ?? 30,
    proficiencyBonus: 2,
    passivePerception: 10 + wis + (proficientSkillNames.value.has('察觉') ? 2 : 0),
    savingThrows,
    attackBonus: weapon ? 2 + weaponMod : 0,
    damage: weapon ? `${weapon.damage}${weaponMod >= 0 ? '+' : ''}${weaponMod}` : '',
    weaponName: weapon?.name ?? '',
  }
})

const sheetSkills = computed(() =>
  skillRows.value
    .filter((skill) => skill.granted || skill.chosen)
    .map((skill) => ({
      name: skill.name,
      value: modifierOf(ABILITY_LABELS[skill.ability] ?? 'STR') + 2,
      note: `${skill.ability}熟练`,
    })),
)

const sheetLanguages = computed(() => [...grantedLanguages.value, ...draft.value.selectedLanguages])

async function loadSkillCatalog(): Promise<void> {
  if (skillCatalog.value.length) {
    return
  }

  try {
    const code = draft.value.systemCode ?? 'dnd5e'
    skillCatalog.value = await request<SkillOption[]>({
      url: `/api/generator/skills?systemCode=${code}`,
      auth: false,
    })
  } catch {
    toast('技能加载失败')
  }
}

async function loadSpells(): Promise<void> {
  const classCode = draft.value.classCode
  if (!classCode) {
    return
  }

  if (spellCatalogCode.value === classCode && spellCatalog.value.length) {
    return
  }

  spellsLoading.value = true
  spellsError.value = false
  try {
    const code = draft.value.systemCode ?? 'dnd5e'
    const loaded = await request<SpellOption[]>({
      url: `/api/generator/spells?systemCode=${code}&classId=${encodeURIComponent(classCode)}`,
      auth: false,
    })
    // 只保留 1 级能施放的：戏法与 1 环
    spellCatalog.value = loaded.filter((spell) => spell.level === 0 || spell.level === 1)
    spellCatalogCode.value = classCode
  } catch {
    spellsError.value = true
  } finally {
    spellsLoading.value = false
  }
}

async function ensureSpellsData(): Promise<void> {
  await loadSpells()
}

async function loadLanguageCatalog(): Promise<void> {
  if (languageCatalog.value.length) {
    return
  }

  try {
    const code = draft.value.systemCode ?? 'dnd5e'
    languageCatalog.value = await request<LanguageOption[]>({
      url: `/api/generator/languages?systemCode=${code}`,
      auth: false,
    })
  } catch {
    toast('语言加载失败')
  }
}

async function loadBackgroundCatalog(): Promise<void> {
  if (backgroundCatalog.value.length) {
    return
  }

  try {
    const code = draft.value.systemCode ?? 'dnd5e'
    backgroundCatalog.value = await request<BackgroundDetail[]>({
      url: `/api/generator/backgrounds?systemCode=${code}`,
      auth: false,
    })
  } catch {
    toast('背景加载失败')
  }
}

async function loadFeatureCatalog(): Promise<void> {
  if (!draft.value.classCode) {
    featureCatalog.value = []
    return
  }

  try {
    const code = draft.value.systemCode ?? 'dnd5e'
    featureCatalog.value = await request<FeatureOption[]>({
      url: `/api/generator/class-options?systemCode=${code}&classId=${encodeURIComponent(draft.value.classCode)}`,
      auth: false,
    })
  } catch {
    featureCatalog.value = []
  }
}

async function loadEquipmentCatalog(): Promise<void> {
  if (!draft.value.classCode) {
    equipmentCatalog.value = null
    return
  }

  try {
    const code = draft.value.systemCode ?? 'dnd5e'
    equipmentCatalog.value = await request<EquipmentResponse>({
      url: `/api/generator/equipment?systemCode=${code}&classId=${encodeURIComponent(draft.value.classCode)}`,
      auth: false,
    })
  } catch {
    equipmentCatalog.value = null
  }
}

async function ensureBackgroundData(): Promise<void> {
  if (!races.value.length) {
    await loadRaces()
  }

  await loadBackgroundCatalog()
  await loadSkillCatalog()
  await loadLanguageCatalog()
}

async function ensureSkillsData(): Promise<void> {
  await ensureBackgroundData()
  await loadSkillCatalog()
  await loadFeatureCatalog()
}

async function ensureLanguagesData(): Promise<void> {
  await ensureBackgroundData()
  await loadLanguageCatalog()
}

async function ensureFeaturesData(): Promise<void> {
  await loadFeatureCatalog()
}

async function ensureEquipmentData(): Promise<void> {
  await loadEquipmentCatalog()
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
    toast(`1 环法术最多选 ${spellLimit.value} 个`)
    return
  }

  draft.value.selectedSpells = selected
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
  // 升级不重选 1 级职业特性，沿用原卡
  if (isUpgrade.value) {
    return
  }

  draft.value.featureChoices = { ...draft.value.featureChoices, [type]: name }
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
  draft.value.age = Number.isFinite(age) && age > 0 ? Math.floor(age) : null
}

async function randomCharacterName(): Promise<void> {
  try {
    const names = await request<string[]>({
      url: `/api/generator/names?systemCode=${draft.value.systemCode}&count=1`,
      auth: false,
    })
    if (names[0]) {
      draft.value.characterName = names[0]
    }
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
    classes.value = []
    subclasses.value = []
    races.value = []
    subraces.value = []
    alignments.value = []
    alignmentsLoaded.value = false
    alignmentSheetVisible.value = false
    subclassCatalogCode.value = null
    subraceCatalogCode.value = null
    failedCovers.value = {}
    failedSubclassCovers.value = {}
    failedAlignmentIcons.value = {}
    backgroundCatalog.value = []
    featureCatalog.value = []
    equipmentCatalog.value = null
    void loadFlow()
    void loadClasses()
  }
}

async function startFlow(): Promise<void> {
  if (!draft.value.systemCode) {
    toast('先选规则书')
    return
  }

  if (flowLoading.value) {
    return
  }

  await loadFlow()
  if (steps.value.length === 0) {
    toast('这个规则书还没配置车卡流程')
    return
  }

  if (!classes.value.length) {
    void loadClasses()
  }

  started.value = true
  draft.value.step = 1
  persistDraft()
  scrollTop()
  void nextTick(() => measureStepper())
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
  draft.value.selectedSkills = []
  draft.value.featureChoices = {}
  draft.value.equipmentKitId = null
  draft.value.equipmentWeaponId = null
  featureCatalog.value = []
  equipmentCatalog.value = null
  subclasses.value = []
  subclassCatalogCode.value = null
}

function pickSubclass(option: SubclassOption): void {
  draft.value.subclassCode = option.code
  draft.value.subclassName = option.name
  syncClassState()
}

/** 切换开发者模式：1 级不需要子职的职业也能进「选择子职」步骤看效果。微信小程序里没有这个开关。 */
function toggleDevMode(): void {
  const kind = currentStep.value?.kind
  devMode.value = !devMode.value
  // #ifndef MP-WEIXIN
  try {
    uni.setStorageSync(DEV_MODE_KEY, devMode.value ? '1' : '0')
  } catch {
    // 存不进去就算了，只影响这次会话
  }
  // #endif
  void nextTick(() => realignStepToKind(kind))
}

/** 步骤条长度变了（切开发者模式、换职业）之后，按步骤类型把用户留在原来那一步。 */
function realignStepToKind(kind?: string): void {
  const max = Math.max(1, visibleSteps.value.length)
  if (kind) {
    const index = visibleSteps.value.findIndex((item) => item.kind === kind)
    draft.value.step = index >= 0 ? index + 1 : Math.min(draft.value.step, max)
  } else {
    draft.value.step = Math.min(draft.value.step, max)
  }
  persistDraft()
  scrollTop()
}

/** 读回上次的开发者模式开关（微信小程序里这个开关不存在，也就不读）。 */
function loadDevMode(): void {
  // #ifndef MP-WEIXIN
  try {
    devMode.value = uni.getStorageSync(DEV_MODE_KEY) === '1'
  } catch {
    devMode.value = false
  }
  // #endif
}

/** 点 stepper 跳到任意步骤；只有子职依赖职业、亚种依赖种族。 */
function jumpToStep(index: number): void {
  if (stepperTapLock) {
    return
  }

  const target = index + 1
  if (target === draft.value.step) {
    return
  }

  const item = visibleSteps.value[index]
  if (item?.kind === 'subclass' && !draft.value.classCode) {
    toast('请先选择职业')
    return
  }

  if (item?.kind === 'subrace' && !draft.value.raceCode) {
    toast('请先选择种族')
    return
  }

  // 决定背景依赖职业和种族；决定属性依赖决定背景（阵营）
  if (item?.kind === 'background' && (!draft.value.classCode || !draft.value.raceCode)) {
    toast('请先选择职业和种族')
    return
  }

  if (item?.kind === 'attributes' && !draft.value.alignmentCode) {
    toast('请先决定阵营')
    return
  }

  if (item?.kind === 'skills' && !draft.value.backgroundCode) {
    toast('请先选择背景')
    return
  }

  if (item?.kind === 'equipment' && !draft.value.classCode) {
    toast('请先选择职业')
    return
  }

  draft.value.step = target
  persistDraft()
  scrollTop()
}

function openDetail(option: ClassOption): void {
  detailClass.value = option
  detailVisible.value = true
}

function next(): void {
  if (!canNext.value) {
    toast(
      isClassStep.value
        ? '先选一个职业'
        : isSubclassStep.value
          ? '先选一个子职'
          : isRaceStep.value
            ? '先选一个种族'
            : isSubraceStep.value
              ? '先选一个亚种'
              : isBackgroundStep.value
                ? '先从九宫格里选一个阵营'
                : isAttributesStep.value
                  ? isUpgrade.value
                    ? '先选好这次升级的属性值提升'
                    : '先把六项属性定下来'
                  : isSkillsStep.value
                    ? '先把技能、职业特性和法术选好'
                    : '这一步还不能继续',
    )
    return
  }

  if (isLastStep.value) {
    void finish()
    return
  }

  draft.value.step = Math.min(step.value + 1, visibleSteps.value.length)
  persistDraft()
  scrollTop()
}

function prev(): void {
  if (step.value > 1) {
    draft.value.step = step.value - 1
    persistDraft()
    scrollTop()
    return
  }

  // 升级模式没有「选规则书」这一步，第一步再往前就是退出
  if (isUpgrade.value) {
    uni.navigateBack()
    return
  }

  // 第一步再往前 = 回到选规则书（不算步骤），职业选择先留着
  started.value = false
  draft.value.step = 1
  persistDraft()
  scrollTop()
}

async function finish(): Promise<void> {
  if (!draft.value.classCode) {
    toast('先选一个职业')
    return
  }

  if (isUpgrade.value && upgradeCard.value) {
    await finishUpgrade()
    return
  }

  finishing.value = true
  try {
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
      equipmentItems.push({ name: '盾', quantity: 1, note: 'AC +2' })
    }

    // 套装里的武器全部带上，选中的那把标成主手
    for (const weapon of weaponOptions.value) {
      const main = weapon.id === selectedWeapon.value?.id
      equipmentItems.push({
        name: weapon.name,
        quantity: 1,
        note: `${main ? '主手' : '备用'} · ${weapon.damage} ${weapon.damageType}`,
      })
    }

    if (kit?.pack) {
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
            armor: classOption.value?.armorProficiencies ?? [],
            weapons: classOption.value?.weaponProficiencies ?? [],
            tools: (backgroundOption.value?.tools ?? '')
              .split(/[、,，]/)
              .map((item) => item.trim())
              .filter((item) => item && item !== '无'),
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
            ...draft.value.selectedCantrips.map((name) => ({ name, level: 0, note: null })),
            ...draft.value.selectedSpells.map((name) => ({ name, level: 1, note: null })),
          ],
        },
      },
    })

    clearDraft()
    uni.redirectTo({ url: `/pages/detail/detail?id=${created.id}` })
  } catch {
    // 提交失败时保留本地草稿
  } finally {
    finishing.value = false
  }
}

/** 升级模式不写本地草稿，免得把「车新卡」的草稿冲掉。 */
function persistDraft(): void {
  if (isUpgrade.value) {
    return
  }

  saveDraft(draft.value)
}

/** 升级模式的提交：保留原卡数据，只把等级 +1 和这次改动的数值写回去。 */
async function finishUpgrade(): Promise<void> {
  const card = upgradeCard.value
  if (!card) {
    return
  }

  finishing.value = true
  try {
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

    const skills = (card.sheet.skills ?? []).map((skill) => {
      const key = ABILITY_LABELS[(skill.note ?? '').replace('熟练', '').trim()]
      return key ? { ...skill, value: mod(key) + proficiency } : skill
    })

    const savingThrows: Record<string, number> = {}
    for (const name of Object.keys(baseCombat.savingThrows ?? {})) {
      const key = ABILITY_LABELS[name]
      savingThrows[name] = key ? mod(key) + proficiency : baseCombat.savingThrows[name]
    }

    const HEAVY_ARMOR = ['链甲', '板甲', '环甲', '半身板甲', '全身板甲']
    const heavy = (card.sheet.equipment ?? []).some((item) => HEAVY_ARMOR.some((armor) => item.name.includes(armor)))
    const armorClass = heavy ? baseCombat.armorClass : baseCombat.armorClass + (mod('DEX') - oldMod('DEX'))

    // 法术保留卡上全部（含 2 环以上），把这次在「选择法术」里新选的补进来
    const spells = [...(card.sheet.spells ?? [])]
    const known = new Set(spells.map((spell) => spell.name))
    const additions: [number, string[]][] = [
      [0, draft.value.selectedCantrips],
      [1, draft.value.selectedSpells],
    ]
    for (const [spellLevel, names] of additions) {
      for (const name of names) {
        if (!known.has(name)) {
          spells.push({ name, level: spellLevel, note: null })
          known.add(name)
        }
      }
    }

    const sheet = {
      ...card.sheet,
      attributes: rows.map((row) => ({ key: row.key, label: row.label, value: row.final, formula: row.formula })),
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
        armorClass,
        initiative: mod('DEX'),
        proficiencyBonus: proficiency,
        passivePerception: 10 + mod('WIS') + (skills.some((skill) => skill.name === '察觉') ? proficiency : 0),
        savingThrows,
      },
    }

    await request<CharacterDetail>({
      url: `/api/characters/${card.id}`,
      method: 'PUT',
      data: {
        level,
        name: draft.value.characterName.trim() || card.name,
        age: draft.value.age,
        // 升级刚好到子职等级时可能刚选好子职，一并写回；其它情况保持原卡
        subclassName: draft.value.subclassName || card.subclassName,
        sheet,
      },
    })

    uni.showToast({ title: `升到 Lv.${level}`, icon: 'none' })
    setTimeout(() => uni.redirectTo({ url: `/pages/detail/detail?id=${card.id}` }), 600)
  } catch {
    // 失败就留在流程里，用户可以再点「保存升级」
  } finally {
    finishing.value = false
  }
}

function toast(title: string): void {
  uni.showToast({ title, icon: 'none' })
}function scrollTop(): void {
  muteRailWake(500)
  uni.pageScrollTo({ scrollTop: 0, duration: 200 })
}
// 步骤面板拆到 components/create/steps/，通过 provide 拿状态与处理函数
provide('createWizard', {
  DEFAULT_ACCENT,
  DEFAULT_ATTRIBUTE_TEMPLATES,
  draft,
  upgradeId,
  upgradeCard,
  isUpgrade,
  systems,
  steps,
  classes,
  subclasses,
  races,
  subraces,
  alignments,
  alignmentsLoaded,
  alignmentSheetVisible,
  attributeRolling,
  attributeError,
  attributeSheetVisible,
  attributeSheetKey,
  statSheetVisible,
  statSheetKey,
  subclassCatalogCode,
  subraceCatalogCode,
  flowLoading,
  flowError,
  classesLoading,
  classesError,
  subclassesLoading,
  subclassesError,
  racesLoading,
  racesError,
  subracesLoading,
  subracesError,
  alignmentsLoading,
  alignmentsError,
  ready,
  started,
  finishing,
  failedIcons,
  failedCovers,
  failedSubclassCovers,
  failedAlignmentIcons,
  activeRailIndex,
  railTops,
  jumping,
  railOpen,
  RAIL_IDLE_MS,
  railIdleTimer,
  railWakeMutedUntil,
  detailVisible,
  detailClass,
  stepperWidth,
  stepperOffset,
  stepperDragging,
  stepperStepWidth,
  stepperMaxStart,
  stepperStartX,
  stepperBaseOffset,
  stepperMoved,
  stepperTapLock,
  stepperMeasureRetries,
  jumpTimer,
  scrollTimer,
  step,
  currentStep,
  isClassStep,
  isSubclassStep,
  SUBCLASS_LEVEL,
  subclassLevel,
  subclassRequired,
  DEV_MODE_KEY,
  devMode,
  subclassStepHidden,
  visibleSteps,
  isRaceStep,
  isSubraceStep,
  isBackgroundStep,
  isAttributesStep,
  attributeTemplates,
  raceOption,
  subraceOption,
  raceChoice,
  chosenRaceChoices,
  raceChoiceLabel,
  housePlus2,
  housePlus1,
  attributeRows,
  hasFilledAttributes,
  attributeSnapshot,
  attributeSheetRow,
  statSheetRow,
  pickedAlignment,
  railOptions,
  railSelectedCode,
  railSelector,
  isLastStep,
  flowActive,
  nextLabel,
  canNext,
  saveTimer,
  HOUSE_RULE_BONUS,
  FEATURE_LABELS,
  skillCatalog,
  spellCatalog,
  spellsLoading,
  spellsError,
  spellCatalogCode,
  languageCatalog,
  backgroundCatalog,
  featureCatalog,
  equipmentCatalog,
  backgroundDetailVisible,
  backgroundDetailItem,
  isSkillsStep,
  isEquipmentStep,
  classOption,
  CUSTOM_BACKGROUND_CODE,
  backgroundOption,
  equipmentKits,
  selectedKit,
  armorOption,
  weaponOptions,
  selectedWeapon,
  grantedSkills,
  skillPickCount,
  skillHintText,
  allowedSkillNames,
  skillRows,
  skillsReady,
  cantripLimit,
  spellLimit,
  preparedNote,
  cantripRows,
  spellRows1,
  spellsReady,
  spellHintText,
  grantedLanguages,
  languagePickCount,
  languageRows,
  featureGroups,
  featuresReady,
  equipmentReady,
  attributeFinal,
  isAsiLevel,
  upgradeTargetLevel,
  asiMode,
  asiPlus2,
  asiPlus1,
  asiSummary,
  setAsiMode,
  pickAsi,
  hpMode,
  hpDieInput,
  setHpDieInput,
  hitDieSides,
  hpFixedGain,
  hpPending,
  currentHitPoints,
  nextHitPoints,
  hpGain,
  hpBreakdown,
  setHpMode,
  rollHitDie,
  proficientSkillNames,
  ABILITY_LABELS,
  combatSummary,
  sheetSkills,
  sheetLanguages,
  isStepDone,
  scheduleSave,
  wakeRail,
  muteRailWake,
  measureRail,
  measureStepper,
  syncStepperToStep,
  pointerX,
  stepperDragStart,
  stepperDragMove,
  stepperDragEnd,
  onStepperTouchStart,
  onStepperTouchMove,
  onStepperTouchEnd,
  onStepperMouseDown,
  scrollToRail,
  init,
  initUpgrade,
  buildDraftFromCard,
  loadSystems,
  loadFlow,
  loadClasses,
  coverFor,
  subclassCover,
  loadSubclasses,
  syncClassState,
  loadRaces,
  pickRace,
  loadSubraces,
  pickSubrace,
  loadAlignments,
  openAlignmentSheet,
  closeAlignmentSheet,
  pickAlignment,
  hasAlignmentKeyword,
  openAlignmentKeyword,
  markAlignmentIconFailed,
  signed,
  attributesReady,
  rollAttributeValues,
  setAttributeValue,
  ensureAttributeContext,
  openAttributeSheet,
  closeAttributeSheet,
  openStatSheet,
  closeStatSheet,
  toggleRaceChoice,
  pickHouseBonus,
  kitSummary,
  modifierOf,
  loadSkillCatalog,
  loadSpells,
  ensureSpellsData,
  loadLanguageCatalog,
  loadBackgroundCatalog,
  loadFeatureCatalog,
  loadEquipmentCatalog,
  ensureBackgroundData,
  ensureSkillsData,
  ensureLanguagesData,
  ensureFeaturesData,
  ensureEquipmentData,
  pickBackground,
  openBackgroundDetail,
  closeBackgroundDetail,
  setCustomBackgroundText,
  setCustomLanguageCount,
  toggleCustomSkill,
  pickSkill,
  pickSpell,
  pickLanguage,
  pickFeature,
  pickKit,
  pickWeapon,
  setDraftText,
  setDraftAge,
  randomCharacterName,
  abilityText,
  visibleTraits,
  toggleHouseRule,
  markIconFailed,
  pickSystem,
  startFlow,
  pickClass,
  pickSubclass,
  toggleDevMode,
  realignStepToKind,
  loadDevMode,
  jumpToStep,
  openDetail,
  next,
  prev,
  finish,
  persistDraft,
  finishUpgrade,
  toast
})
</script>
