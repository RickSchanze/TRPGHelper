<template>
  <view class="page">
    <AppHeader current="detail" />

    <view v-if="!card" class="loading muted">加载中…</view>

    <template v-else>
      <view class="head">
        <view class="head-main">
          <view class="name">{{ card.name }}</view>
          <view class="muted meta">
            {{ card.className }}{{ card.subclassName ? ` · ${card.subclassName}` : '' }} · 当前 Lv.{{ card.level }}
          </view>
        </view>
        <text class="level">Lv.{{ card.level }} → Lv.{{ targetLevel }}</text>
      </view>

      <!-- 步骤条 -->
      <scroll-view scroll-x class="steps" :show-scrollbar="false">
        <view
          v-for="(item, index) in steps"
          :key="item.key"
          class="step"
          :class="{ 'step-active': index === stepIndex, 'step-done': index < stepIndex }"
          @tap="jump(index)"
        >
          <text class="step-index">{{ index + 1 }}</text>
          <text class="step-title">{{ item.title }}</text>
        </view>
      </scroll-view>

      <!-- 1. 概览 -->
      <view v-if="stepKey === 'overview'" class="section">
        <view class="section-title">这次升级会拿到什么</view>
        <view class="row">
          <text class="muted">生命上限</text>
          <text>{{ combat.hitPoints }} → {{ combat.hitPoints + hpGain }}（+{{ hpGain }}）</text>
        </view>
        <view class="row">
          <text class="muted">熟练加值</text>
          <text>{{ signed(combat.proficiencyBonus) }} → {{ signed(proficiency) }}</text>
        </view>
        <view class="row">
          <text class="muted">生命骰</text>
          <text>{{ hitDie }}｜取平均值 {{ averageHp }} + 体质 {{ signed(conMod) }}</text>
        </view>
        <view v-if="conRetro !== 0" class="row">
          <text class="muted">体质回溯</text>
          <text>{{ signed(conRetro) }} HP（体质提升会补前面几级）</text>
        </view>
        <view class="row">
          <text class="muted">本等级新特性</text>
          <text>{{ newFeatures.length }} 条</text>
        </view>
        <view class="row">
          <text class="muted">需要你决定</text>
          <text>{{ decisions.length ? decisions.join('、') : '没有，直接确认即可' }}</text>
        </view>

        <view class="sub-title">升级前后对照</view>
        <view v-if="!statDiff.length" class="hint muted">按当前选择没有数值变化。</view>
        <view v-for="item in statDiff" :key="item.label" class="row">
          <text class="muted">{{ item.label }}</text>
          <text>{{ item.from }} → {{ item.to }}</text>
        </view>

        <view class="hint muted">
          升级只补「这一级带来的东西」：种族、背景、起始装备、已选技能都不会变，需要改卡请重新车。
        </view>
      </view>

      <!-- 2. 子职 -->
      <view v-if="stepKey === 'subclass'" class="section">
        <view class="section-title">选择子职</view>
        <view class="hint muted">
          5E 规定 {{ classOption?.name }} 在 {{ subclassLevel }} 级选定子职，这次升级正好到级，选了以后不能换。
        </view>
        <view class="subclasses">
          <view
            v-for="option in subclassOptions"
            :key="option.code"
            class="subclass"
            :class="{ 'subclass-active': chosenSubclass?.code === option.code }"
            @tap="pickSubclass(option)"
          >
            <image v-if="option.imageUrl" class="subclass-art" :src="option.imageUrl" mode="aspectFill" />
            <view v-else class="subclass-art subclass-art-plain" :style="{ background: option.accent || '#e6dcc9' }" />
            <view class="subclass-body">
              <view class="subclass-name">{{ option.name }}</view>
              <view class="subclass-desc muted">
                <KeywordText :text="option.description" />
              </view>
              <view v-if="option.features.length" class="subclass-features muted">
                <view v-for="line in option.features" :key="line" class="subclass-feature">
                  <KeywordText :text="line" />
                </view>
              </view>
            </view>
          </view>
        </view>
      </view>

      <!-- 3. 属性提升 -->
      <view v-if="stepKey === 'ability'" class="section">
        <view class="section-title">属性提升（共 {{ abilityPoints }} 点）</view>
        <view class="hint muted">
          一项 +2，或两项各 +1；不能把单项推到 20 以上。还没分配完不能继续。
        </view>
        <view v-for="attribute in abilityRows" :key="attribute.key" class="ability-row">
          <view class="ability-main">
            <text class="ability-label">{{ attribute.label }}</text>
            <text class="muted ability-value">
              {{ attribute.value }} → {{ attribute.next }}{{ attribute.raised ? `（+${attribute.raised}）` : '' }}
            </text>
            <text class="muted ability-mod">调整值 {{ signed(attribute.mod) }} → {{ signed(attribute.nextMod) }}</text>
          </view>
          <view class="ability-buttons">
            <view class="mini" :class="{ 'mini-disabled': !attribute.canPlus }" @tap="raise(attribute, 1)">+1</view>
            <view class="mini" :class="{ 'mini-disabled': !attribute.canPlusTwo }" @tap="raise(attribute, 2)">+2</view>
            <view class="mini mini-reset" :class="{ 'mini-disabled': !attribute.raised }" @tap="reset(attribute)">清零</view>
          </view>
        </view>
        <view class="row">
          <text class="muted">已分配</text>
          <text>{{ usedPoints }} / {{ abilityPoints }}{{ chosenAbilitiesText ? `（${chosenAbilitiesText}）` : '' }}</text>
        </view>
      </view>

      <!-- 4. 新特性 -->
      <view v-if="stepKey === 'features'" class="section">
        <view class="section-title">{{ targetLevel }} 级特性</view>
        <view v-if="!newFeatures.length" class="hint muted">
          数据里没有收录这一级的特性（职业表可能还没写到这一级），先按规则书处理。
        </view>
        <view v-for="feature in newFeatures" :key="feature.title" class="feature">
          <view class="feature-title">{{ feature.title }}</view>
          <view class="feature-text muted">
            <KeywordText :text="feature.description" />
          </view>
        </view>
      </view>

      <!-- 5. 法术 -->
      <view v-if="stepKey === 'spells'" class="section">
        <view class="section-title">法术</view>
        <view class="hint muted">
          当前卡上已有 {{ currentSpellCount }} 条法术。这里可以从本职业 1 环池里补选——2 环以上法术池还没进库，
          高环法术请在桌面上按职业表记录，之后会补进升级流程。
        </view>

        <view v-if="currentSpellGroups.length" class="spell-block">
          <view class="spell-title">卡上已有</view>
          <view v-for="group in currentSpellGroups" :key="group.label" class="row">
            <text class="muted">{{ group.label }}</text>
            <text>{{ group.names.join('、') }}</text>
          </view>
        </view>

        <view v-for="group in poolGroups" :key="group.label" class="spell-block">
          <view class="spell-title">{{ group.label }}</view>
          <view class="chips">
            <view
              v-for="spell in group.items"
              :key="spell.name"
              class="chip"
              :class="{ 'chip-active': pickedSpells.includes(spell.name), 'chip-disabled': ownedSpells.includes(spell.name) }"
              @tap="toggleSpell(spell)"
            >
              {{ spell.name }}
            </view>
          </view>
        </view>

        <view v-if="pickedSpells.length" class="row">
          <text class="muted">本次新学</text>
          <text>{{ pickedSpells.join('、') }}</text>
        </view>
      </view>

      <!-- 6. 确认 -->
      <view v-if="stepKey === 'confirm'" class="section">
        <view class="section-title">确认升级</view>
        <view class="row">
          <text class="muted">等级</text>
          <text>{{ card.level }} → {{ targetLevel }}</text>
        </view>
        <view v-for="item in statDiff" :key="item.label" class="row">
          <text class="muted">{{ item.label }}</text>
          <text>{{ item.from }} → {{ item.to }}</text>
        </view>
        <view v-if="chosenAbilitiesText" class="row">
          <text class="muted">属性提升</text>
          <text>{{ chosenAbilitiesText }}</text>
        </view>
        <view v-if="chosenSubclass" class="row">
          <text class="muted">新子职</text>
          <text>{{ chosenSubclass.name }}</text>
        </view>
        <view v-if="pickedSpells.length" class="row">
          <text class="muted">新学法</text>
          <text>{{ pickedSpells.join('、') }}</text>
        </view>
        <view class="row">
          <text class="muted">新特性</text>
          <text>{{ newFeatures.map((item) => item.title).join('、') || '无' }}</text>
        </view>
        <view class="hint muted">保存后卡面会按上面的结果重算，并记一条「升级」日志。</view>
      </view>

      <!-- 底部导航 -->
      <view class="wizard-actions">
        <view class="action" :class="{ 'action-disabled': stepIndex === 0 }" @tap="prev">上一步</view>
        <view v-if="!isLastStep" class="action action-primary" @tap="next">下一步</view>
        <view v-else class="action action-primary" :class="{ 'action-disabled': saving }" @tap="confirm">
          {{ saving ? '保存中…' : `确认升到 Lv.${targetLevel}` }}
        </view>
      </view>
    </template>

    <KeywordModal />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { request } from '../../api/http'
import type {
  CharacterDetail,
  CharacterSheet,
  ClassLevels,
  ClassOption,
  SheetAttribute,
  SpellOption,
  SubclassOption,
} from '../../api/types'
import AppHeader from '../../components/AppHeader/AppHeader.vue'
import KeywordText from '../../components/KeywordText/KeywordText.vue'
import KeywordModal from '../../components/KeywordModal/KeywordModal.vue'

/** 各职业在第几级获得子职（和 create.vue 里的 SUBCLASS_LEVEL 保持一致）。 */
const SUBCLASS_LEVEL: Record<string, number> = {
  cleric: 1,
  sorcerer: 1,
  warlock: 1,
  druid: 2,
  wizard: 2,
}

/** 5E 的属性提升等级。 */
const ABILITY_LEVELS = [4, 8, 12, 16, 19]

/** 重甲不吃敏捷加值，换 DEX 时不能动 AC。 */
const HEAVY_ARMOR = ['链甲', '板甲', '环甲', '半身板甲', '全身板甲']

const ABILITY_KEYS: Record<string, string> = {
  力量: 'STR',
  敏捷: 'DEX',
  体质: 'CON',
  智力: 'INT',
  感知: 'WIS',
  魅力: 'CHA',
}

const card = ref<CharacterDetail | null>(null)
const cardId = ref('')
const classOption = ref<ClassOption | null>(null)
const subclassOptions = ref<SubclassOption[]>([])
const chosenSubclass = ref<SubclassOption | null>(null)
const levelFeatures = ref<{ level: number; title: string; description: string }[]>([])
/** key -> 加点数（1 或 2） */
const abilityRaises = ref<Record<string, number>>({})
const spellPool = ref<SpellOption[]>([])
const pickedSpells = ref<string[]>([])
const stepIndex = ref(0)
const saving = ref(false)

const targetLevel = computed(() => Math.min(20, (card.value?.level ?? 1) + 1))

/** 老卡可能没有 combat 数据，给一份兜底。 */
const combat = computed(
  () =>
    card.value?.sheet.combat ?? {
      hitPoints: 0,
      armorClass: 10,
      initiative: 0,
      speed: 30,
      proficiencyBonus: 2,
      passivePerception: 10,
      savingThrows: {} as Record<string, number>,
    },
)

const hitDieSides = computed(() => {
  const raw = classOption.value?.hitDie ?? 'd8'
  const sides = Number(raw.replace(/\D/g, ''))
  return Number.isFinite(sides) && sides > 0 ? sides : 8
})

const hitDie = computed(() => `d${hitDieSides.value}`)
const averageHp = computed(() => Math.floor(hitDieSides.value / 2) + 1)
const subclassLevel = computed(() => SUBCLASS_LEVEL[classOption.value?.code ?? ''] ?? 3)

const abilityMap = computed(() => {
  const map: Record<string, SheetAttribute> = {}
  for (const attribute of card.value?.sheet.attributes ?? []) {
    map[attribute.key] = attribute
  }
  return map
})

function modifierOf(value: number): number {
  return Math.floor((value - 10) / 2)
}

const usedPoints = computed(() => Object.values(abilityRaises.value).reduce((sum, item) => sum + item, 0))
const abilityPoints = computed(() => (ABILITY_LEVELS.includes(targetLevel.value) ? 2 : 0))

const abilityRows = computed(() =>
  (card.value?.sheet.attributes ?? []).map((attribute) => {
    const raised = abilityRaises.value[attribute.key] ?? 0
    const next = Math.min(20, attribute.value + raised)
    return {
      key: attribute.key,
      label: attribute.label,
      value: attribute.value,
      next,
      raised,
      mod: modifierOf(attribute.value),
      nextMod: modifierOf(next),
      canPlus: usedPoints.value < abilityPoints.value && next < 20,
      canPlusTwo: usedPoints.value + 2 <= abilityPoints.value && next + 2 <= 20,
    }
  }),
)

const chosenAbilitiesText = computed(() =>
  Object.entries(abilityRaises.value)
    .filter(([, points]) => points > 0)
    .map(([key, points]) => `${abilityMap.value[key]?.label ?? key} +${points}`)
    .join('、'),
)

const conMod = computed(() => {
  const base = abilityMap.value['CON']?.value ?? 10
  return modifierOf(base + (abilityRaises.value['CON'] ?? 0))
})

const conRetro = computed(() => {
  const baseMod = modifierOf(abilityMap.value['CON']?.value ?? 10)
  return (conMod.value - baseMod) * (card.value?.level ?? 1)
})

const hpGain = computed(() => averageHp.value + conMod.value + conRetro.value)

const proficiency = computed(() => 2 + Math.floor((targetLevel.value - 1) / 4))

const subclassNeeded = computed(() => {
  if (!classOption.value || !card.value) {
    return false
  }

  return targetLevel.value >= subclassLevel.value && !card.value.subclassName
})

/** 本次升级生效的子职：新选的优先，否则是卡上已有的那个。 */
const activeSubclass = computed(() => {
  if (chosenSubclass.value) {
    return chosenSubclass.value
  }

  const name = card.value?.subclassName
  return name ? (subclassOptions.value.find((option) => option.name === name) ?? null) : null
})

const subclassAtTarget = computed(() => {
  const found: { title: string; description: string }[] = []
  for (const line of activeSubclass.value?.features ?? []) {
    const match = /^\s*(\d+)\s*级[：:]\s*(.+)$/.exec(line)
    if (match && Number(match[1]) === targetLevel.value) {
      found.push({ title: `子职 · ${match[1]} 级`, description: match[2] })
    }
  }

  return found
})

const newFeatures = computed(() => {
  const fromClass = levelFeatures.value
    .filter((feature) => feature.level === targetLevel.value)
    .map((feature) => ({ title: feature.title, description: feature.description }))
  return [...fromClass, ...subclassAtTarget.value]
})

const isCaster = computed(() => {
  const option = classOption.value
  if (!option) {
    return false
  }

  return Boolean(option.spellcastingAbility) || (option.cantripsKnown ?? 0) > 0 || (option.spellsKnown ?? 0) > 0
})

const ownedSpells = computed(() => (card.value?.sheet.spells ?? []).map((spell) => spell.name))

const currentSpellCount = computed(() => ownedSpells.value.length)

const currentSpellGroups = computed(() => groupSpells(card.value?.sheet.spells ?? []))

function groupSpells(spells: { name: string; level: number }[]): { label: string; names: string[] }[] {
  const groups = new Map<number, string[]>()
  for (const spell of spells) {
    const list = groups.get(spell.level) ?? []
    list.push(spell.name)
    groups.set(spell.level, list)
  }

  return [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([level, names]) => ({ label: level === 0 ? '戏法' : `${level} 环`, names }))
}

const poolGroups = computed(() => {
  const groups = new Map<number, SpellOption[]>()
  for (const spell of spellPool.value) {
    const list = groups.get(spell.level) ?? []
    list.push(spell)
    groups.set(spell.level, list)
  }

  return [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([level, items]) => ({ label: level === 0 ? '戏法' : `${level} 环`, items }))
})

const decisions = computed(() => {
  const list: string[] = []
  if (subclassNeeded.value) {
    list.push('选子职')
  }
  if (abilityPoints.value > 0) {
    list.push('分配属性提升')
  }
  if (isCaster.value) {
    list.push('补法术（可选）')
  }
  return list
})

/** 按当前选择算出的升级后卡面，用来做「升级前后对照」。 */
const previewSheet = computed<CharacterSheet | null>(() => (card.value ? buildSheet() : null))

const statDiff = computed(() => {
  const base = card.value?.sheet
  const next = previewSheet.value
  if (!base || !next) {
    return []
  }

  const rows: { label: string; from: string; to: string }[] = []
  const push = (label: string, from: number | undefined, to: number | undefined): void => {
    if (from === undefined || to === undefined || from === to) {
      return
    }

    rows.push({ label, from: String(from), to: String(to) })
  }

  push('生命上限', base.combat?.hitPoints, next.combat.hitPoints)
  push('护甲等级', base.combat?.armorClass, next.combat.armorClass)
  push('先攻', base.combat?.initiative, next.combat.initiative)
  push('熟练加值', base.combat?.proficiencyBonus, next.combat.proficiencyBonus)
  push('被动察觉', base.combat?.passivePerception, next.combat.passivePerception)

  for (const [name, value] of Object.entries(base.combat?.savingThrows ?? {})) {
    push(`豁免·${name}`, value, next.combat.savingThrows[name])
  }

  for (const skill of base.skills ?? []) {
    const after = next.skills.find((item) => item.name === skill.name)
    if (after) {
      push(`技能·${skill.name}`, skill.value, after.value)
    }
  }

  for (const attribute of base.attributes ?? []) {
    const after = next.attributes.find((item) => item.key === attribute.key)
    if (after) {
      push(`属性·${attribute.label}`, attribute.value, after.value)
    }
  }

  return rows
})

const steps = computed(() => {
  const list: { key: string; title: string }[] = [{ key: 'overview', title: '概览' }]
  if (subclassNeeded.value) {
    list.push({ key: 'subclass', title: '选择子职' })
  }
  if (abilityPoints.value > 0) {
    list.push({ key: 'ability', title: '属性提升' })
  }
  list.push({ key: 'features', title: '新特性' })
  if (isCaster.value) {
    list.push({ key: 'spells', title: '法术' })
  }
  list.push({ key: 'confirm', title: '确认' })
  return list
})

const currentStep = computed(() => steps.value[Math.min(stepIndex.value, steps.value.length - 1)])
const stepKey = computed(() => currentStep.value?.key ?? 'overview')
const isLastStep = computed(() => stepIndex.value >= steps.value.length - 1)

function signed(value: number): string {
  return value >= 0 ? `+${value}` : String(value)
}

function pickSubclass(option: SubclassOption): void {
  chosenSubclass.value = chosenSubclass.value?.code === option.code ? null : option
}

function raise(attribute: { key: string; canPlus: boolean; canPlusTwo: boolean }, points: number): void {
  if (points === 2 && !attribute.canPlusTwo) {
    return
  }

  if (points === 1 && !attribute.canPlus) {
    return
  }

  const current = abilityRaises.value[attribute.key] ?? 0
  abilityRaises.value = { ...abilityRaises.value, [attribute.key]: Math.min(2, current + points) }
}

function reset(attribute: { key: string; raised: number }): void {
  if (!attribute.raised) {
    return
  }

  const next = { ...abilityRaises.value }
  delete next[attribute.key]
  abilityRaises.value = next
}

function toggleSpell(spell: SpellOption): void {
  if (ownedSpells.value.includes(spell.name)) {
    return
  }

  pickedSpells.value = pickedSpells.value.includes(spell.name)
    ? pickedSpells.value.filter((name) => name !== spell.name)
    : [...pickedSpells.value, spell.name]
}

function jump(index: number): void {
  // 只允许回退到已走过的步骤
  if (index <= stepIndex.value) {
    stepIndex.value = index
  }
}

function prev(): void {
  if (stepIndex.value > 0) {
    stepIndex.value -= 1
  }
}

function next(): void {
  if (stepKey.value === 'subclass' && !chosenSubclass.value) {
    uni.showToast({ title: '先选一个子职', icon: 'none' })
    return
  }

  if (stepKey.value === 'ability' && usedPoints.value < abilityPoints.value) {
    uni.showToast({ title: '属性提升还没分配完', icon: 'none' })
    return
  }

  if (!isLastStep.value) {
    stepIndex.value += 1
  }
}

async function load(): Promise<void> {
  try {
    card.value = await request<CharacterDetail>({ url: `/api/characters/${cardId.value}` })
  } catch {
    return
  }

  if (card.value.level >= 20) {
    uni.showToast({ title: '已经 20 级了', icon: 'none' })
  }

  try {
    const classes = await request<ClassOption[]>({ url: '/api/generator/classes?systemCode=dnd5e' })
    classOption.value = classes.find((item) => item.name === card.value?.className) ?? null
  } catch {
    // ignore
  }

  const code = classOption.value?.code
  if (!code) {
    return
  }

  const [levels, subclasses, spells] = await Promise.all([
    request<ClassLevels>({ url: `/api/classes/${code}/levels` }).catch(() => null),
    request<SubclassOption[]>({ url: `/api/generator/subclasses?systemCode=dnd5e&classId=${code}` }).catch(() => []),
    request<SpellOption[]>({ url: `/api/generator/spells?systemCode=dnd5e&classId=${code}` }).catch(() => []),
  ])

  levelFeatures.value = levels?.features ?? []
  subclassOptions.value = subclasses ?? []
  spellPool.value = spells ?? []
}

/** 按加点后的属性重算技能、豁免、先攻、被动察觉与 AC。 */
function buildSheet(): CharacterSheet {
  const sheet = card.value!.sheet
  const baseCombat = combat.value

  const attributes = sheet.attributes.map((attribute) => ({
    ...attribute,
    value: Math.min(20, attribute.value + (abilityRaises.value[attribute.key] ?? 0)),
  }))

  const byKey: Record<string, number> = {}
  for (const attribute of attributes) {
    byKey[attribute.key] = attribute.value
  }

  const mod = (key: string): number => modifierOf(byKey[key] ?? 10)

  const skills = sheet.skills.map((skill) => {
    const abilityName = (skill.note ?? '').replace('熟练', '').trim()
    const key = ABILITY_KEYS[abilityName]
    return key ? { ...skill, value: mod(key) + proficiency.value } : skill
  })

  const savingThrows: Record<string, number> = {}
  for (const name of Object.keys(baseCombat.savingThrows ?? {})) {
    const key = ABILITY_KEYS[name]
    savingThrows[name] = key ? mod(key) + proficiency.value : baseCombat.savingThrows[name]
  }

  const dexDelta = mod('DEX') - modifierOf(abilityMap.value['DEX']?.value ?? 10)
  const wearsHeavyArmor = (sheet.equipment ?? []).some((item) => HEAVY_ARMOR.some((armor) => item.name.includes(armor)))
  const armorClass = wearsHeavyArmor ? baseCombat.armorClass : baseCombat.armorClass + dexDelta

  const existingSpells = sheet.spells ?? []
  const added = spellPool.value
    .filter((spell) => pickedSpells.value.includes(spell.name))
    .map((spell) => ({ name: spell.name, level: spell.level, note: '升级时学会' }))

  return {
    ...sheet,
    attributes,
    skills,
    spells: [...existingSpells, ...added],
    combat: {
      ...baseCombat,
      hitPoints: baseCombat.hitPoints + hpGain.value,
      armorClass,
      initiative: mod('DEX'),
      proficiencyBonus: proficiency.value,
      passivePerception: 10 + mod('WIS') + (skills.some((skill) => skill.name === '察觉') ? proficiency.value : 0),
      savingThrows,
    },
  }
}

async function confirm(): Promise<void> {
  if (!card.value || saving.value) {
    return
  }

  if (card.value.level >= 20) {
    uni.showToast({ title: '已经 20 级了', icon: 'none' })
    return
  }

  saving.value = true
  try {
    await request<CharacterDetail>({
      url: `/api/characters/${card.value.id}`,
      method: 'PUT',
      data: {
        level: targetLevel.value,
        subclassName: chosenSubclass.value?.name ?? null,
        sheet: buildSheet(),
      },
    })
    uni.showToast({ title: `升到 Lv.${targetLevel.value}`, icon: 'none' })
    setTimeout(() => uni.navigateBack(), 700)
  } catch {
    // 错误提示已统一处理
  } finally {
    saving.value = false
  }
}

onLoad((options) => {
  cardId.value = options?.id ?? ''
  void load()
})
</script>

<style lang="scss" scoped>
.loading {
  padding: 80rpx 0;
  text-align: center;
}

.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 20rpx;
}

.name {
  font-size: 44rpx;
  font-weight: 600;
}

.meta {
  margin-top: 8rpx;
  font-size: 24rpx;
}

.level {
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  background: $trpg-accent;
  color: #fffaf0;
  font-size: 24rpx;
  white-space: nowrap;
}

.steps {
  white-space: nowrap;
  margin-bottom: 24rpx;
}

.step {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  padding: 10rpx 20rpx;
  margin-right: 12rpx;
  border-radius: 999rpx;
  border: 2rpx solid $trpg-line;
  background: #fffdf8;
  color: $trpg-muted;
  font-size: 24rpx;
}

.step-index {
  width: 32rpx;
  height: 32rpx;
  line-height: 32rpx;
  text-align: center;
  border-radius: 50%;
  background: #eee7da;
  color: #6b5f4d;
  font-size: 20rpx;
}

.step-active {
  border-color: $trpg-accent;
  color: $trpg-accent;
}

.step-active .step-index {
  background: $trpg-accent;
  color: #fffaf0;
}

.step-done {
  color: $trpg-accent;
  border-color: #d8c9b2;
}

.section {
  background: #fffdf8;
  border: 2rpx solid $trpg-line;
  border-radius: 20rpx;
  padding: 28rpx;
  margin-bottom: 24rpx;
}

.section-title {
  font-size: 30rpx;
  font-weight: 600;
  margin-bottom: 18rpx;
}

.row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
  padding: 12rpx 0;
  font-size: 26rpx;
}

.hint {
  margin-top: 12rpx;
  font-size: 24rpx;
  line-height: 1.6;
}

.subclasses {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  margin-top: 16rpx;
}

.subclass {
  display: flex;
  gap: 20rpx;
  padding: 20rpx;
  border-radius: 16rpx;
  border: 2rpx solid $trpg-line;
  background: #fffdf8;
}

.subclass-active {
  border-color: $trpg-accent;
  box-shadow: 0 4rpx 18rpx rgba(0, 0, 0, 0.06);
}

.subclass-art {
  width: 160rpx;
  height: 108rpx;
  border-radius: 12rpx;
  flex-shrink: 0;
}

.subclass-art-plain {
  background: #e6dcc9;
}

.subclass-body {
  flex: 1;
}

.subclass-name {
  font-size: 28rpx;
  font-weight: 600;
}

.subclass-desc {
  margin-top: 6rpx;
  font-size: 24rpx;
  line-height: 1.5;
}

.subclass-features {
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.5;
}

.subclass-feature {
  margin-top: 4rpx;
}

.ability-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  padding: 16rpx 0;
  border-top: 2rpx solid $trpg-line;
}

.ability-row:first-of-type {
  border-top: none;
}

.ability-main {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.ability-label {
  font-size: 26rpx;
}

.ability-value,
.ability-mod {
  font-size: 22rpx;
}

.ability-buttons {
  display: flex;
  gap: 10rpx;
}

.mini {
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  border: 2rpx solid $trpg-accent;
  color: $trpg-accent;
  font-size: 24rpx;
  background: #fffdf8;
}

.mini-reset {
  border-color: $trpg-line;
  color: $trpg-muted;
}

.mini-disabled {
  opacity: 0.35;
}

.feature {
  margin-bottom: 18rpx;
}

.feature-title {
  font-size: 26rpx;
  font-weight: 600;
}

.feature-text {
  margin-top: 6rpx;
  font-size: 24rpx;
  line-height: 1.6;
}

.spell-block {
  margin-top: 20rpx;
}

.spell-title {
  font-size: 26rpx;
  font-weight: 600;
  margin-bottom: 10rpx;
}

.sub-title {
  margin: 20rpx 0 6rpx;
  font-size: 26rpx;
  font-weight: 600;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.chip {
  padding: 10rpx 22rpx;
  border-radius: 999rpx;
  border: 2rpx solid $trpg-line;
  color: $trpg-muted;
  font-size: 24rpx;
  background: #fffdf8;
}

.chip-active {
  background: $trpg-accent;
  border-color: $trpg-accent;
  color: #fffaf0;
}

.chip-disabled {
  opacity: 0.4;
}

.wizard-actions {
  display: flex;
  gap: 16rpx;
  margin-bottom: 32rpx;
}

.action {
  flex: 1;
  padding: 18rpx 0;
  text-align: center;
  border-radius: 999rpx;
  border: 2rpx solid $trpg-accent;
  color: $trpg-accent;
  font-size: 26rpx;
  background: #fffdf8;
}

.action-primary {
  background: $trpg-accent;
  color: #fffaf0;
}

.action-disabled {
  opacity: 0.35;
}
</style>
