<template>
  <view v-if="motion.shown" class="cast-mask popup-mask" :class="{ 'popup-leaving': motion.leaving }" @tap="close">
    <view class="cast-panel popup-panel" role="dialog" aria-modal="true" :aria-label="item.name" @tap.stop>
      <view class="cast-heading">
        <view>
          <view class="cast-title">{{ item.name }}</view>
          <view class="cast-meta">{{ [weapon.category, use === 'ranged' || use === 'thrown' ? '远程武器攻击' : '近战武器攻击'].filter(Boolean).join(' · ') }}</view>
        </view>
        <button class="cast-close" aria-label="关闭武器详情" @tap="close">×</button>
      </view>

      <view class="cast-body">
        <view class="cast-overview">
          <view class="cast-effect">
            <template v-if="damage">
              <view class="cast-result-range">{{ damage.min === damage.max ? damage.min : damage.min + '–' + damage.max }}</view>
              <view>{{ weapon.damageType }}伤害{{ outcome.critical ? ' · 重击' : '' }}</view>
              <view class="cast-meta">{{ damage.expression }}</view>
            </template>
            <view v-else-if="weapon.name === '捕网'">束缚 · 无伤害</view>
            <view v-else-if="attack.damage" class="cast-meta">基础伤害 {{ attack.damage }} {{ weapon.damageType }}</view>
          </view>
          <view v-if="attack.reach || attack.range" class="cast-distance">
            <view v-if="attack.reach" class="cast-field">触及</view>
            <view v-if="attack.reach">{{ attack.reach }} 尺</view>
            <template v-else-if="attack.range">
              <view class="cast-field">正常射程</view>
              <view>{{ attack.range[0] }} 尺</view>
              <view class="cast-meta">最远 {{ attack.range[1] }} 尺</view>
            </template>
          </view>
        </view>

        <view v-if="uses.length > 1 || finesseAbilities.length > 1" class="cast-control">
          <template v-if="uses.length > 1">
            <view class="cast-field">攻击方式</view>
            <view class="cast-pills">
              <button v-for="option in uses" :key="option" class="cast-pill"
                :class="{ 'cast-pill-on': use === option }" :disabled="busy" @tap="use = option">{{ weapon.name === '骑枪' && option === 'melee' ? '骑乘单手' : useLabels[option] }}</button>
            </view>
          </template>
          <template v-if="finesseAbilities.length > 1">
            <view class="cast-field">攻击属性</view>
            <view class="cast-pills">
              <button v-for="option in finesseAbilities" :key="option" class="cast-pill"
                :class="{ 'cast-pill-on': ability === option }" :disabled="busy"
                @tap="ability = option">{{ option === 'STR' ? '力量' : '敏捷' }}</button>
            </view>
          </template>
        </view>

        <view v-if="grips.length > 1" class="cast-control">
          <view class="cast-field">本次持握与攻击</view>
          <view class="cast-pills">
            <button v-for="option in grips" :key="option" class="cast-pill"
              :class="{ 'cast-pill-on': grip === option }" :disabled="busy" @tap="selectedGrip = option">{{ gripLabels[option] }}</button>
          </view>
          <view v-if="grip === 'bonus'" class="cast-meta">{{ dualWielder ? '须先以另一把单手近战武器执行攻击动作。' : '须先以另一把轻型近战武器执行攻击动作。' }}</view>
        </view>

        <view class="cast-block">
          <view class="cast-block-title">攻击命中{{ attack.attackBonus === undefined ? '' : ' ' + signedBonus(attack.attackBonus) }}</view>
          <view v-if="attack.attackBonus === undefined" class="cast-calculation">卡面缺少{{ attack.ability }}数值。</view>
          <template v-else>
            <view class="cast-calculation">{{ bonusLine }}</view>
            <view v-if="criticalFrom < 20" class="cast-meta">勇士 · 自然 {{ criticalFrom }}–20 重击</view>
            <button v-if="powerFeat" class="cast-pill" :class="{ 'cast-pill-on': power }" :disabled="busy"
              @tap="power = !power">{{ powerFeat }} · 命中 −5，伤害 +10</button>
            <view class="cast-pills">
              <button v-for="option in rollModes" :key="option.key" class="cast-pill"
                :class="{ 'cast-pill-on': mode === option.key }" :disabled="busy" @tap="mode = option.key">{{ option.name }}</button>
            </view>
            <view v-if="attack.range || attack.reach" class="cast-roll-row">
              <input v-model="targetDistance" type="number" maxlength="4" class="cast-input" :disabled="busy"
                aria-label="目标距离" placeholder="目标距离（尺，可留空）" />
            </view>
            <AttackContext :context="context" :busy="busy" :ac="targetAc" :ranged="!!attack.range"
              :ignore-cover="ignoreCover" :type="weapon.damageType" @change="context = $event" />
            <view v-if="attackRestriction" class="cast-calculation">{{ attackRestriction }}</view>
            <view class="cast-roll-row">
              <input v-model="targetAc" type="number" maxlength="3" class="cast-input" :disabled="busy"
                aria-label="目标 AC" placeholder="目标 AC（可留空）" />
              <button class="cast-roll" :disabled="busy || outOfRange" @tap="rollAttack">掷命中</button>
            </view>
          </template>
          <view v-if="hit" class="cast-roll-result">
            <text>{{ hit.total }} · {{ outcome.label }}</text>
            <text class="cast-meta">{{ hit.detail }}</text>
          </view>
        </view>

        <view v-if="damage" class="cast-block">
          <view class="cast-roll-row">
            <view>
              <view class="cast-block-title">{{ weapon.damageType }}伤害</view>
              <view class="cast-calculation">{{ damage.expression }}{{ outcome.critical ? ' · 重击' : '' }}</view>
              <view class="cast-meta">{{ damageSources }}</view>
            </view>
            <button class="cast-roll" :disabled="busy || outcome.miss || outOfRange" @tap="rollDamage">掷伤害</button>
          </view>
          <button v-if="canRage" class="cast-pill" :class="{ 'cast-pill-on': raging }"
            :disabled="busy" @tap="raging = !raging">狂暴伤害 {{ raging ? '已计入' : '未计入' }}（+{{ rageBonus }}）</button>
          <button v-if="hasMark" class="cast-pill" :class="{ 'cast-pill-on': marked }" :disabled="busy"
            @tap="marked = !marked">目标有猎人印记 · +1d6</button>
          <button v-if="canSneak" class="cast-pill" :class="{ 'cast-pill-on': sneak }" :disabled="busy"
            @tap="sneak = !sneak">偷袭 · {{ Math.ceil(card.level / 2) }}d6</button>
          <view v-if="canSneak" class="cast-meta">每回合限一次。须有优势，或目标 5 尺内有未失能的另一名目标之敌且你无劣势。</view>
          <button v-if="canReroll" class="cast-pill" :class="{ 'cast-pill-on': reroll }" :disabled="busy"
            @tap="reroll = !reroll">巨武器战斗 · 武器骰的 1 和 2 各重掷一次</button>
          <view v-if="damageRoll" class="cast-roll-result">
            <text>{{ finalDamage(damageRoll.total, context.defense) }} · {{ weapon.damageType }}伤害</text>
            <text class="cast-meta">{{ damageRoll.detail }}</text>
          </view>
        </view>
        <view v-if="favor" class="cast-block">
          <view class="cast-roll-row">
            <view><KeywordText text="[神恩]" /> · {{outcome.critical?'2d4':'1d4'}} 光耀</view>
            <button class="cast-roll" :disabled="busy || outcome.miss || outOfRange" @tap="rollFavor">掷神恩伤害</button>
          </view>
          <view v-if="favorRoll" class="cast-roll-result">{{favorRoll.total}} · 光耀伤害</view>
        </view>
        <view v-if="strikeTypes.length" class="cast-block">
          <view class="cast-block-title">神圣打击 · 自己回合内武器攻击命中生物后，限一次</view>
          <view v-if="strikeTypes.length > 1" class="cast-pills">
            <button v-for="(type, index) in strikeTypes" :key="type" class="cast-pill"
              :class="{ 'cast-pill-on': strikeIndex === index }" :disabled="busy" @tap="strikeIndex = index">{{ type }}</button>
          </view>
          <view class="cast-calculation">{{ strikeDice }} {{ strikeTypes[strikeIndex] }}{{ outcome.critical ? ' · 重击' : '' }}</view>
          <button class="cast-roll" :disabled="busy || outcome.miss || outOfRange" @tap="rollStrike">掷神圣打击</button>
          <view v-if="strikeRoll" class="cast-roll-result">
            <text>{{ strikeRoll.total }} · {{ strikeTypes[strikeIndex] }}伤害</text>
            <text class="cast-meta">{{ strikeRoll.detail }}</text>
          </view>
        </view>
        <view v-if="smiteSlots.length" class="cast-block">
          <view class="cast-block-title">至圣斩 · 近战武器攻击命中生物后</view>
          <view class="cast-meta">光耀伤害单独掷骰。确认使用至圣斩后扣除所选法术位，重掷伤害不会重复扣费。</view>
          <view class="cast-pills">
            <button v-if="improved" class="cast-pill" :class="{ 'cast-pill-on': !smiteRank }"
              :disabled="busy" @tap="smiteRank = 0">仅精通至圣斩</button>
            <button v-for="rank in smiteSlots" :key="rank" class="cast-pill"
              :class="{ 'cast-pill-on': smiteRank === rank }" :disabled="busy"
              @tap="smiteRank = rank">{{ rank }} 环</button>
          </view>
          <button v-if="smiteRank" class="cast-pill" :class="{ 'cast-pill-on': unholy }"
            :disabled="busy" @tap="unholy = !unholy">亡灵或邪魔 +1d8</button>
          <view class="cast-roll-row">
            <view>
              <view class="cast-calculation">{{ radiantDice }} 光耀{{ outcome.critical ? ' · 重击' : '' }}</view>
              <view v-if="improved" class="cast-meta">已包含精通至圣斩的 1d8</view>
            </view>
            <button class="cast-roll" :disabled="busy || outcome.miss || outOfRange" @tap="rollRadiant">掷光耀伤害</button>
          </view>
          <view v-if="radiantRoll" class="cast-roll-result">
            <text>{{ radiantRoll.total }} · 光耀伤害</text>
            <text class="cast-meta">{{ radiantRoll.detail }}</text>
            <button v-if="smiteRank && !spentRank" class="cast-pill" :disabled="busy || !smiteSlot?.current"
              @tap="paySmite">确认扣除 {{smiteRank}} 环法术位 · 余 {{smiteSlot?.current ?? 0}}</button>
          </view>
          <view v-if="spentRank" class="cast-meta">本次命中已扣除一枚 {{spentRank}} 环法术位。</view>
        </view>
        <view v-if="error" class="cast-error" role="alert">{{ error }}</view>
        <view v-if="properties.length || specialRule || needsFreeHand" class="cast-description">
          <view v-if="properties.length"><KeywordText :text="properties.map(property => '[' + property + ']').join(' · ')" /></view>
          <view v-if="specialRule" class="cast-condition">{{ specialRule }}</view>
          <view v-if="needsFreeHand" class="cast-condition">卡面记录了持盾，使用此攻击时须先空出双手。</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { CharacterDetail, EquipmentResponse, SheetEquipmentItem } from '../../api/types'
import { attackOutcome, rollCombatDice, rollModes, signedBonus, type CombatRoll, type RollMode } from '../../utils/combatRoll'
import { dualWieldEligible, equipmentArmor, equipmentSlot, equipmentWeapon, specialWeaponRules, type Weapon } from '../../utils/dndEquipment'
import { spellSlotsForClass } from '../../utils/spellProgression'
import { activeEffects, saveLedger } from '../../utils/spellLedger'
import { cardResources } from '../../utils/cardResources'
import { readFeats } from '../../utils/feats'
import { classicDefense } from '../../utils/classicLoadout'
import AttackContext from '../AttackContext.vue'
import { classicDamage, classicGreatWeapon, finalDamage, newContext, targetAC } from '../../utils/attackContext'
import { usePopupMotion } from '../../utils/popupMotion'
import { preferredWeaponAbility, rageDamageBonus, singleHandedMeleeWeapon, weaponAbilityModifier, weaponAttack, weaponDamage, weaponDamageModifiers,
  weaponRollMode, weaponUses, type WeaponAbility, type WeaponGrip, type WeaponUse } from '../../utils/weaponAttack'
import KeywordText from '../KeywordText/KeywordText.vue'

const props = defineProps<{ card: CharacterDetail; item: SheetEquipmentItem; weapon: Weapon; catalog?: EquipmentResponse }>()
const emit = defineEmits<{ close: []; saved: [card: CharacterDetail] }>()
const effects = computed(() => activeEffects(props.card))
const favor = computed(() => effects.value.some(e => e.name === '神恩'))
const hasMark = computed(() => effects.value.some(e => e.name === '猎人印记'))
const marked = ref(false)
const favorRoll = ref<CombatRoll>()
async function rollFavor() {
  favorRoll.value = await roll(outcome.value.critical ? '2d4' : '1d4')
}
const open = ref(true)
const motion = usePopupMotion(() => open.value, () => emit('close'))
const useLabels: Record<WeaponUse, string> = { melee: '近战', 'two-handed': '双手近战', thrown: '投掷', ranged: '远程' }
const uses = computed(() => weaponUses(props.weapon))
const properties = computed(() => props.weapon.properties ?? [])
const specialRule = computed(() => specialWeaponRules[props.weapon.name])
const finesse = computed(() => properties.value.includes('灵巧'))
const modifierFor = (ability: WeaponAbility) => weaponAbilityModifier(props.card, ability)
const finesseAbilities = computed(() => finesse.value
  ? (['STR', 'DEX'] as const).filter(option => modifierFor(option) !== undefined)
  : [])
const ability = ref<WeaponAbility>(preferredWeaponAbility(props.weapon, modifierFor('STR'), modifierFor('DEX')))
const use = ref<WeaponUse>(uses.value[0])
const gripLabels: Record<WeaponGrip, string> = { single: '只持一把武器', dual: '双持普通攻击', bonus: '双持附赠攻击' }
const choices = computed(() => props.card.sheet.featureChoices ?? {})
const feats = computed(() => readFeats(choices.value).map(feat => feat.id))
const dualWielder = computed(() => feats.value.includes('dual-wielder'))
const equipment = computed(() => props.card.sheet.equipment.map(item => {
  const armor = equipmentArmor(item.name, props.catalog?.armor)
  return { item, armor, slot: equipmentSlot(item, armor), weapon: equipmentWeapon(item, props.catalog?.weapons) }
}))
const shieldEquipped = computed(() => equipment.value.some(entry => entry.slot === '副手' && entry.armor?.type === '盾牌'))
const grips = computed<WeaponGrip[]>(() => {
  if (shieldEquipped.value || !singleHandedMeleeWeapon(props.weapon, use.value)) return ['single']
  const options: WeaponGrip[] = ['single']
  const others = equipment.value.filter(entry => entry.weapon && (entry.item !== props.item || entry.item.quantity >= 2))
  const bonusAllowed = dualWieldEligible(props.weapon, dualWielder.value) &&
    others.some(entry => entry.weapon && dualWieldEligible(entry.weapon, dualWielder.value))
  if (bonusAllowed || (others.length && [choices.value.fightingStyle, choices.value.additionalFightingStyle].includes('对决'))) options.push('dual')
  if (bonusAllowed) options.push('bonus')
  return options
})
const equippedOffhand = equipment.value.some(entry => entry.slot === '副手' && entry.weapon)
const selectedGrip = ref<WeaponGrip>(equippedOffhand ? 'dual' : 'single')
const grip = computed(() => grips.value.includes(selectedGrip.value) ? selectedGrip.value : 'single')
const raging = ref(false)
const rageBonus = computed(() => rageDamageBonus(props.card.level))
const canRage = computed(() => props.card.className === '野蛮人' && ability.value === 'STR' &&
  (use.value === 'melee' || use.value === 'two-handed') && !equipment.value.some(entry => entry.slot === '护甲' && entry.armor?.type === '重甲'))
const mode = ref<RollMode>('normal')
const targetAc = ref('')
const targetDistance = ref('')
const hit = ref<CombatRoll>()
const damageRoll = ref<CombatRoll>()
const busy = ref(false)
const error = ref('')
const baseAttack = computed(() => weaponAttack(props.card, props.item, props.weapon, use.value, ability.value))
const power = ref(false)
const powerFeat = computed(() => {
  if (!baseAttack.value.proficient || !baseAttack.value.damage) return ''
  if (props.weapon.ranged && feats.value.includes('sharpshooter')) return '神射手'
  if (baseAttack.value.reach && properties.value.includes('重型') && feats.value.includes('great-weapon-master')) return '巨武器大师'
  return ''
})
const attack = computed(() => {
  const base = baseAttack.value
  return powerFeat.value && power.value && base.attackBonus !== undefined
    ? { ...base, attackBonus: base.attackBonus - 5 } : base
})
const criticalFrom = computed(() => props.card.className === '战士' && props.card.subclassName === '勇士'
  ? props.card.level >= 15 ? 18 : 19 : 20)
const context = ref(newContext())
const ignoreCover = computed(() => !!attack.value.range && feats.value.includes('sharpshooter'))
const outcome = computed(() => attackOutcome(hit.value, targetAC(targetAc.value, context.value.cover, ignoreCover.value), criticalFrom.value))
const strikeTypes = computed(() => {
  if (props.card.className !== '牧师' || props.card.level < 8) return []
  const types: Record<string, string[]> = {
    生命领域: ['光耀'], 风暴领域: ['雷鸣'], 自然领域: ['寒冷', '火焰', '闪电'],
    战争领域: props.weapon.damageType ? [props.weapon.damageType] : [], 诡术领域: ['毒素'],
  }
  return types[props.card.subclassName ?? ''] ?? []
})
const strikeIndex = ref(0)
const strikeRoll = ref<CombatRoll>()
const strikeDice = computed(() => (props.card.level >= 14 ? 2 : 1) * (outcome.value.critical ? 2 : 1) + 'd8')
watch([hit, targetAc, use, strikeIndex], () => { strikeRoll.value = undefined })
async function rollStrike(): Promise<void> {
  if (!strikeTypes.value.length || outcome.value.miss || outOfRange.value) return
  strikeRoll.value = await roll(strikeDice.value)
}

const smiteSlots = computed(() => props.card.className === '圣武士' && ['melee', 'two-handed'].includes(use.value)
  ? spellSlotsForClass('paladin', '', props.card.level).map((_, index, slots) => slots.length - index) : [])
const improved = computed(() => props.card.level >= 11)
const smiteRank = ref(improved.value ? 0 : 1)
const unholy = ref(false)
const radiantRoll = ref<CombatRoll>()
const spentRank = ref(0)
const smiteSlot = computed(() => cardResources(props.card, true).find(r => r.key === 'spell-slots:' + smiteRank.value))
async function paySmite() {
  const slot = smiteSlot.value
  if (busy.value || spentRank.value || !slot?.current || !radiantRoll.value || outcome.value.miss) return
  busy.value = true
  error.value = ''
  try {
    const saved = await saveLedger(props.card, { [slot.key]: slot.current - 1 })
    spentRank.value = smiteRank.value
    emit('saved', saved)
  } catch {
    error.value = '法术位扣除失败，请刷新角色卡核对余量。'
  } finally {
    busy.value = false
  }
}
const radiantDice = computed(() => {
  const active = smiteRank.value ? Math.min(5, smiteRank.value + 1) + Number(unholy.value) : 0
  return (active + Number(improved.value)) * (outcome.value.critical ? 2 : 1) + 'd8'
})
watch([hit, targetAc, use, smiteRank, unholy], () => { radiantRoll.value = undefined })

async function rollRadiant(): Promise<void> {
  if (!smiteSlots.value.length || outcome.value.miss || outOfRange.value) return
  radiantRoll.value = await roll(radiantDice.value)
}

const modifiers = computed(() => {
  const parts = weaponDamageModifiers(props.weapon, use.value, grip.value, ability.value,
    attack.value.modifier, choices.value, attack.value.magic, canRage.value && raging.value ? rageBonus.value : 0)
  if (parts && powerFeat.value && power.value) {
    parts.bonuses.push({ label: powerFeat.value, value: 10 })
    parts.total += 10
  }
  return parts
})
const sneak = ref(false)
const reroll = ref(true)
const canSneak = computed(() => props.card.className === '游荡者' && (props.weapon.ranged || finesse.value)
  && weaponRollMode(mode.value, disadvantageReasons.value.length > 0) !== 'disadvantage')
const canReroll = computed(() => !!attack.value.reach && (use.value === 'two-handed' || properties.value.includes('双手')) &&
  [choices.value.fightingStyle, choices.value.additionalFightingStyle].includes('巨武器战斗'))
const damage = computed(() => {
  const base = weaponDamage(attack.value.damage, modifiers.value?.total, outcome.value.critical)
  if (!base) return
  const c = props.card
  const expression = classicDamage(base.expression, c.level, c.raceName, c.className, !!attack.value.reach,
    outcome.value.critical, !!(canSneak.value && sneak.value)) +
    (hasMark.value && marked.value ? outcome.value.critical ? '+2d6' : '+1d6' : '')
  const limit = (max: boolean) => {
    const parts = expression.match(/[+-]?\d+(?:d\d+)?/gi) || []
    const total = parts.reduce((sum, part) => {
      const [n, d] = part.split(/d/i).map(Number)
      return sum + n * (max && d ? d : 1)
    }, 0)
    return finalDamage(total, context.value.defense)
  }
  return { expression, min: limit(false), max: limit(true) }
})
const damageSources = computed(() => [`武器基础 ${attack.value.damage}`,
  ...(modifiers.value?.bonuses ?? []).map(bonus => `${bonus.label} ${signedBonus(bonus.value)}`)].join(' · '))
const needsFreeHand = computed(() => shieldEquipped.value &&
  (properties.value.includes('双手') || properties.value.includes('弹药') || use.value === 'two-handed'))
const distance = computed(() => /^\d+$/.test(targetDistance.value) ? Number(targetDistance.value) : undefined)
const outOfRange = computed(() => context.value.cover === 3 || needsFreeHand.value ||
  (distance.value !== undefined && distance.value > (attack.value.reach ?? attack.value.range?.[1] ?? Infinity)))
const longRange = computed(() => distance.value !== undefined && attack.value.range && distance.value > attack.value.range[0])
const nearLance = computed(() => props.weapon.name === '骑枪' && distance.value !== undefined && distance.value <= 5)
const heavyForSmall = computed(() => properties.value.includes('重型') &&
  ['半身人', '侏儒', '地精', '狗头人'].includes(props.card.raceName ?? ''))
const disadvantageReasons = computed(() => [
  context.value.enemy && attack.value.range && !feats.value.includes('crossbow-expert') ? '近身敌人干扰远程攻击' : '',
  classicDefense(props.card, props.card.sheet.equipment, props.catalog).untrained ? '护甲或盾牌未熟练' : '',
  longRange.value && !feats.value.includes('sharpshooter') ? '超过正常射程' : '',
  nearLance.value ? '骑枪攻击 5 尺内的目标' : '',
  heavyForSmall.value ? '小型角色使用重型武器' : '',
].filter(Boolean))
const attackRestriction = computed(() => {
  if (context.value.cover === 3) return '目标处于全身掩护，无法直接指定。'
  if (needsFreeHand.value) return '持盾时无法使用双手武器或腾手装填弹药。请先卸盾。'
  if (outOfRange.value) return '目标超出本次攻击的范围。'
  const reasons = disadvantageReasons.value.join('、')
  return reasons ? `${reasons}，${mode.value === 'advantage' ? '优势与劣势抵消' : '以劣势掷骰'}。` : ''
})

const bonusLine = computed(() => [
  `${attack.value.ability}调整值 ${signedBonus(attack.value.modifier ?? 0)}`,
  attack.value.proficient ? `熟练加值 ${signedBonus(attack.value.proficiency)}` : '不具备此武器熟练',
  attack.value.archery ? `箭术 ${signedBonus(attack.value.archery)}` : '',
  attack.value.magic ? `武器加值 ${signedBonus(attack.value.magic)}` : '',
  powerFeat.value && power.value ? powerFeat.value + ' −5' : '',
].filter(Boolean).join(' · '))

watch([ability, use, mode, targetDistance, power, () => context.value.enemy, () => context.value.cover, () => context.value.blessed], () => {
  hit.value = undefined
  damageRoll.value = undefined
})
watch(targetAc, () => { damageRoll.value = undefined })
watch([grip, raging, sneak, reroll, marked], () => { damageRoll.value = undefined })
watch(hit, () => { favorRoll.value = undefined })

function close(): void {
  open.value = false
}

async function roll(expression: string): Promise<CombatRoll | undefined> {
  if (busy.value || !open.value) return
  busy.value = true
  error.value = ''
  try {
    return await rollCombatDice(expression)
  } catch {
    error.value = '掷骰失败，请重试。'
  } finally {
    busy.value = false
  }
}

async function rollAttack(): Promise<void> {
  const bonus = attack.value.attackBonus
  if (bonus === undefined || outOfRange.value) return
  const effective = weaponRollMode(mode.value, disadvantageReasons.value.length > 0)
  const dice = rollModes.find(option => option.key === effective)?.dice ?? '1d20'
  const result = await roll(dice + (context.value.blessed ? '+1d4' : '') + signedBonus(bonus))
  if (result) {
    hit.value = result
    spentRank.value = 0
    damageRoll.value = undefined
  }
}

async function rollDamage(): Promise<void> {
  if (!damage.value || outcome.value.miss || outOfRange.value) return
  const result = await roll(damage.value.expression)
  if (!result) return
  if (!reroll.value || !canReroll.value) { damageRoll.value = result; return }
  busy.value = true
  try {
    damageRoll.value = await classicGreatWeapon(result, Number(attack.value.damage?.split(/d/i)[1]))
  } catch {
    error.value = '巨武器战斗重掷失败，显示首次掷骰结果。'
    damageRoll.value = result
  } finally { busy.value = false }
}
</script>

<style lang="scss" scoped src="../combat-modal.scss"></style>
