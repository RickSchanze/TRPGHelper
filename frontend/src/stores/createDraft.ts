import { newHero, type Hero } from '../dnd5r/rules'
import { newInvestigator, type Investigator } from '../coc7/rules'
/*** 车新卡的本机草稿：车完之前只存在本地，最后一步才提交给服务器。 */
export interface ClassSelectionState {
  subclassCode: string | null
  subclassName: string
}

export interface CustomBackground {
  name: string
  description: string
  skills: string[]
  tools: string
  languageCount: number
  equipment: string
  featureName: string
  featureText: string
}

export interface CreateDraft {
  hero?: Hero
  investigator?: Investigator
  version: 18
  /** 当前步骤序号，从 1 开始；步骤数量由后端的车卡流程配置决定。 */
  step: number
  stepId?: string
  stepKind?: string
  atRulebook?: boolean
  systemCode: string | null
  classCode: string | null
  className: string
  subclassCode: string | null
  subclassName: string
  /** 种族不跟随职业，单独存一份 */
  raceCode: string | null
  raceName: string
  /** 亚种跟随种族，切换种族时清空 */
  subraceCode: string | null
  subraceName: string
  /** 背景与阵营在「决定背景」里选；backgroundCode = custom 时用 customBackground */
  backgroundCode: string | null
  backgroundName: string
  customBackground: CustomBackground
  alignmentCode: string | null
  alignmentName: string
  /** 决定属性 */
  attributeValues: Record<string, number>
  attributeChoices: Record<string, string[]>
  /** 技能选择（职业技能 + 半精灵的两项）；背景/种族固定的不存这里 */
  selectedSkills: string[]
  /** 戏法（法术 level 0） */
  selectedCantrips: string[]
  /** 1 环法术 */
  selectedSpells: string[]
  wizardPrepared: string[]
  /** 额外语言（种族母语与背景语言之外的部分） */
  selectedLanguages: string[]
  /** 1 级职业特性选择：optionType -> 选项名 */
  featureChoices: Record<string, string>
  /** 起始装备里选的武器 */
  /** 起始装备里选的套装（kits[].kitId），空则用第一套 */
  wizardFocus: string
  clericArmor: string
  clericPack: string
  bardPack: string
  bardInstrument: string
  druidExtra: string
  clericExtra: string
  wizardPack: string
  equipmentKitId: string | null
  equipmentWeaponId: string | null
  /** 描述角色 */
  characterName: string
  gender: string
  age: number | null
  height: string
  weight: string
  appearance: string
  trait: string
  ideal: string
  bond: string
  flaw: string
  /** 可选规则：种族属性加值改为任意两项 +2 / +1 */
  houseRuleAbilityScores: boolean
  /** 每个职业各自保留的子职选择，来回切职业时不丢 */
  classStates: Record<string, ClassSelectionState>
  /** 升级模式：正在升级的卡 id；空表示在车新卡 */
  upgradeCardId: string | null
  /** 升级前的等级，提交时按 +1 保存 */
  upgradeFromLevel: number
  updatedAt: string
}

const guestDraftKey = 'trpg_create_draft'

export function draftKey(): string {
  const owner = uni.getStorageSync('trpg_draft_owner')
  return owner ? guestDraftKey + ':' + owner : guestDraftKey
}

export function hasDraftConflict(userId: string): boolean {
  return draftKey() === guestDraftKey && Boolean(loadDraft()?.systemCode && uni.getStorageSync(guestDraftKey + ':' + userId))
}

export function selectDraftOwner(userId: string, replace = false): void {
  const previousKey = draftKey()
  uni.setStorageSync('trpg_draft_owner', userId)
  if (previousKey === guestDraftKey) {
    const guestDraft = uni.getStorageSync(guestDraftKey)
    if (guestDraft && (replace || !uni.getStorageSync(draftKey()))) {
      uni.setStorageSync(draftKey(), guestDraft)
    }
    if (guestDraft && uni.getStorageSync(draftKey()) === guestDraft) uni.removeStorageSync(guestDraftKey)
  }
}
const DRAFT_VERSION = 18

export function emptyDraft(): CreateDraft {
  return {
    version: DRAFT_VERSION,
    step: 1,
    systemCode: null,
    classCode: null,
    className: '',
    subclassCode: null,
    subclassName: '',
    raceCode: null,
    raceName: '',
    subraceCode: null,
    subraceName: '',
    backgroundCode: null,
    backgroundName: '',
    customBackground: {
      name: '',
      description: '',
      skills: [],
      tools: '',
      languageCount: 0,
      equipment: '',
      featureName: '',
      featureText: '',
    },
    alignmentCode: null,
    alignmentName: '',
    attributeValues: {},
    attributeChoices: {},
    selectedSkills: [],
    selectedCantrips: [],
    selectedSpells: [],
    wizardPrepared: [],
    selectedLanguages: [],
    featureChoices: {},
    wizardFocus: '奥术法器',
    clericArmor: 'scale',
    clericPack: '祭司包',
    bardPack: '艺人包',
    bardInstrument: '鲁特琴',
    druidExtra: '木盾',
    clericExtra: '轻弩与20支弩矢',
    wizardPack: '学者包',
    equipmentKitId: null,
    equipmentWeaponId: null,
    characterName: '',
    gender: '',
    age: null,
    height: '',
    weight: '',
    appearance: '',
    trait: '',
    ideal: '',
    bond: '',
    flaw: '',
    houseRuleAbilityScores: false,
    classStates: {},
    upgradeCardId: null,
    upgradeFromLevel: 0,
    updatedAt: new Date().toISOString(),
  }
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function asCode(value: unknown): string | null {
  return typeof value === 'string' && value ? value : null
}

function readClassStates(raw: unknown): Record<string, ClassSelectionState> {
  const states: Record<string, ClassSelectionState> = {}
  if (!raw || typeof raw !== 'object') {
    return states
  }

  for (const [code, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') {
      continue
    }

    const item = value as Partial<ClassSelectionState>
    states[code] = {
      subclassCode: asCode(item.subclassCode),
      subclassName: asString(item.subclassName),
    }
  }

  return states
}

function readStringMap(raw: unknown): Record<string, string> {
  const map: Record<string, string> = {}
  if (!raw || typeof raw !== 'object') {
    return map
  }

  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === 'string' && value) {
      map[key] = value
    }
  }

  return map
}

function readStringArray(raw: unknown): string[] {
  return Array.isArray(raw)
    ? raw.filter((item): item is string => typeof item === 'string' && item.length > 0)
    : []
}

function readNumberMap(raw: unknown): Record<string, number> {
  const map: Record<string, number> = {}
  if (!raw || typeof raw !== 'object') {
    return map
  }

  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const number = Number(value)
    if (Number.isFinite(number)) {
      map[key] = Math.floor(number)
    }
  }

  return map
}

function readStringListMap(raw: unknown): Record<string, string[]> {
  const map: Record<string, string[]> = {}
  if (!raw || typeof raw !== 'object') {
    return map
  }

  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(value)) {
      continue
    }

    map[key] = value.filter((item): item is string => typeof item === 'string' && item.length > 0)
  }

  return map
}

function readCustomBackground(raw: unknown): CustomBackground {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Partial<CustomBackground>
  return {
    name: asString(value.name),
    description: asString(value.description),
    skills: readStringArray(value.skills),
    tools: asString(value.tools),
    languageCount: Number.isFinite(Number(value.languageCount)) ? Math.max(0, Math.floor(Number(value.languageCount))) : 0,
    equipment: asString(value.equipment),
    featureName: asString(value.featureName),
    featureText: asString(value.featureText),
  }
}

function normalize(raw: unknown): CreateDraft | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const draft = raw as Partial<CreateDraft> & { version?: number; attributeBase?: unknown }
  const version = Number(draft.version)
  // 5 以后的老草稿都能升上来，缺的字段补默认值
  if (![5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, DRAFT_VERSION].includes(version)) {
    return null
  }

  const step = Number(draft.step)
  const classCode = asCode(draft.classCode)
  const classStates = readClassStates(draft.classStates)

  if (classCode && !classStates[classCode]) {
    classStates[classCode] = {
      subclassCode: asCode(draft.subclassCode),
      subclassName: asString(draft.subclassName),
    }
  }

  return {
    version: DRAFT_VERSION,
    stepId: asString(draft.stepId),
    stepKind: asString(draft.stepKind),
    atRulebook: draft.atRulebook === true,
    step: Number.isFinite(step) && step >= 1 ? Math.floor(step) : 1,
    systemCode: asCode(draft.systemCode),
    hero: draft.systemCode === 'dnd5r' ? { ...newHero(), ...draft.hero } : undefined,
    investigator: draft.systemCode === 'coc7' ? { ...newInvestigator(), ...draft.investigator } : undefined,
    classCode,
    className: asString(draft.className),
    subclassCode: asCode(draft.subclassCode),
    subclassName: asString(draft.subclassName),
    raceCode: asCode(draft.raceCode),
    raceName: asString(draft.raceName),
    subraceCode: asCode(draft.subraceCode),
    subraceName: asString(draft.subraceName),
    backgroundCode: asCode(draft.backgroundCode),
    backgroundName: asString(draft.backgroundName),
    customBackground: readCustomBackground(draft.customBackground),
    alignmentCode: asCode(draft.alignmentCode),
    alignmentName: asString(draft.alignmentName),
    attributeValues: readNumberMap(draft.attributeValues ?? draft.attributeBase),
    attributeChoices: readStringListMap(draft.attributeChoices),
    selectedSkills: readStringArray(draft.selectedSkills),
    selectedCantrips: readStringArray(draft.selectedCantrips),
    selectedSpells: readStringArray(draft.selectedSpells),
    wizardPrepared: readStringArray(draft.wizardPrepared),
    selectedLanguages: readStringArray(draft.selectedLanguages),
    featureChoices: readStringMap(draft.featureChoices),
    wizardFocus: draft.wizardFocus === '材料包' ? '材料包' : '奥术法器',
    clericArmor: draft.clericArmor === 'leather' || draft.clericArmor === 'chain' ? draft.clericArmor : 'scale',
    clericPack: draft.clericPack === '探索者包' ? '探索者包' : '祭司包',
    bardPack: draft.bardPack === '外交官包' ? '外交官包' : '艺人包',
    bardInstrument: typeof draft.bardInstrument === 'string' ? draft.bardInstrument : '鲁特琴',
    druidExtra: typeof draft.druidExtra === 'string' ? draft.druidExtra : '木盾',
    clericExtra: typeof draft.clericExtra === 'string' ? draft.clericExtra : '轻弩与20支弩矢',
    wizardPack: draft.wizardPack === '探索者包' ? '探索者包' : '学者包',
    equipmentKitId: asCode(draft.equipmentKitId),
    equipmentWeaponId: asCode(draft.equipmentWeaponId),
    characterName: asString(draft.characterName),
    gender: asString(draft.gender),
    age: Number.isFinite(Number(draft.age)) && draft.age !== null && draft.age !== undefined
      ? Math.floor(Number(draft.age))
      : null,
    height: asString(draft.height),
    weight: asString(draft.weight),
    appearance: asString(draft.appearance),
    trait: asString(draft.trait),
    ideal: asString(draft.ideal),
    bond: asString(draft.bond),
    flaw: asString(draft.flaw),
    houseRuleAbilityScores: draft.houseRuleAbilityScores === true,
    classStates,
    upgradeCardId: asCode(draft.upgradeCardId),
    upgradeFromLevel: Number.isFinite(Number(draft.upgradeFromLevel)) ? Math.max(0, Math.floor(Number(draft.upgradeFromLevel))) : 0,
    updatedAt: typeof draft.updatedAt === 'string' ? draft.updatedAt : new Date().toISOString(),
  }
}

export function loadDraft(): CreateDraft | null {
  try {
    const raw = uni.getStorageSync(draftKey())
    if (!raw) {
      return null
    }

    return normalize(typeof raw === 'string' ? JSON.parse(raw) : raw)
  } catch {
    return null
  }
}

export function saveDraft(draft: CreateDraft): boolean {
  try {
    uni.setStorageSync(
      draftKey(),
      JSON.stringify({
        ...draft,
        updatedAt: new Date().toISOString(),
      }),
    )
    return true
  } catch {
    return false
  }
}

export function clearDraft(): void {
  try {
    uni.removeStorageSync(draftKey())
  } catch {
    // ignore
  }
}

/** 从卡库或页眉进入车卡，已有进度时由玩家决定是否继续。 */
export function openCreateWizard(): void {
  const open = () => uni.navigateTo({ url: '/pages/create/create' })
  if (!loadDraft()?.systemCode) {
    open()
    return
  }

  uni.showActionSheet({
    itemList: ['继续草稿', '放弃草稿并重新车卡'],
    success: ({ tapIndex }) => {
      if (tapIndex === 1) clearDraft()
      open()
    },
  })
}
