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
                :class="{ 'cast-pill-on': use === option }" :disabled="busy" @tap="use = option">{{ useLabels[option] }}</button>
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

        <view class="cast-block">
          <view class="cast-block-title">攻击命中{{ attack.attackBonus === undefined ? '' : ' ' + signedBonus(attack.attackBonus) }}</view>
          <view v-if="attack.attackBonus === undefined" class="cast-calculation">卡面缺少{{ attack.ability }}数值。</view>
          <template v-else>
            <view class="cast-calculation">{{ bonusLine }}</view>
            <view class="cast-pills">
              <button v-for="option in rollModes" :key="option.key" class="cast-pill"
                :class="{ 'cast-pill-on': mode === option.key }" :disabled="busy" @tap="mode = option.key">{{ option.name }}</button>
            </view>
            <view v-if="attack.range || attack.reach" class="cast-roll-row">
              <input v-model="targetDistance" type="number" maxlength="4" class="cast-input" :disabled="busy"
                aria-label="目标距离" placeholder="目标距离（尺，可留空）" />
            </view>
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
            </view>
            <button class="cast-roll" :disabled="busy || outcome.miss || outOfRange" @tap="rollDamage">掷伤害</button>
          </view>
          <view v-if="damageRoll" class="cast-roll-result">
            <text>{{ Math.max(0, damageRoll.total) }} · {{ weapon.damageType }}伤害</text>
            <text class="cast-meta">{{ damageRoll.detail }}</text>
          </view>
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
import type { CharacterDetail, SheetEquipmentItem } from '../../api/types'
import { attackOutcome, rollCombatDice, rollModes, signedBonus, type CombatRoll, type RollMode } from '../../utils/combatRoll'
import { specialWeaponRules, type Weapon } from '../../utils/dndEquipment'
import { usePopupMotion } from '../../utils/popupMotion'
import { weaponAbilityModifier, weaponAttack, weaponDamage, weaponRollMode, weaponUses, type WeaponAbility, type WeaponUse } from '../../utils/weaponAttack'
import KeywordText from '../KeywordText/KeywordText.vue'

const props = defineProps<{ card: CharacterDetail; item: SheetEquipmentItem; weapon: Weapon; shieldEquipped: boolean }>()
const emit = defineEmits<{ close: [] }>()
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
const strength = modifierFor('STR') ?? -Infinity
const dexterity = modifierFor('DEX') ?? -Infinity
const ability = ref<WeaponAbility>(finesse.value
  ? dexterity > strength ? 'DEX' : 'STR'
  : props.weapon.defaultAbility ?? (props.weapon.ranged ? 'DEX' : 'STR'))
const use = ref<WeaponUse>(uses.value[0])
const mode = ref<RollMode>('normal')
const targetAc = ref('')
const targetDistance = ref('')
const hit = ref<CombatRoll>()
const damageRoll = ref<CombatRoll>()
const busy = ref(false)
const error = ref('')
const attack = computed(() => weaponAttack(props.card, props.item, props.weapon, use.value, ability.value))
const outcome = computed(() => attackOutcome(hit.value, targetAc.value))
const damage = computed(() => weaponDamage(attack.value.damage,
  attack.value.modifier === undefined ? undefined : attack.value.modifier + attack.value.magic,
  outcome.value.critical))
const needsFreeHand = computed(() => props.shieldEquipped && (properties.value.includes('双手') || use.value === 'two-handed'))
const distance = computed(() => /^\d+$/.test(targetDistance.value) ? Number(targetDistance.value) : undefined)
const outOfRange = computed(() => distance.value !== undefined && distance.value > (attack.value.reach ?? attack.value.range?.[1] ?? Infinity))
const longRange = computed(() => distance.value !== undefined && attack.value.range && distance.value > attack.value.range[0])
const nearLance = computed(() => props.weapon.name === '骑枪' && distance.value !== undefined && distance.value <= 5)
const heavyForSmall = computed(() => properties.value.includes('重型') &&
  ['半身人', '侏儒', '地精', '狗头人'].includes(props.card.raceName ?? ''))
const disadvantageReasons = computed(() => [
  longRange.value ? '超过正常射程' : '',
  nearLance.value ? '骑枪攻击 5 尺内的目标' : '',
  heavyForSmall.value ? '小型角色使用重型武器' : '',
].filter(Boolean))
const attackRestriction = computed(() => {
  if (outOfRange.value) return '目标超出本次攻击的范围。'
  const reasons = disadvantageReasons.value.join('、')
  return reasons ? `${reasons}，${mode.value === 'advantage' ? '优势与劣势抵消' : '以劣势掷骰'}。` : ''
})

const bonusLine = computed(() => [
  `${attack.value.ability}调整值 ${signedBonus(attack.value.modifier ?? 0)}`,
  attack.value.proficient ? `熟练加值 ${signedBonus(attack.value.proficiency)}` : '不具备此武器熟练',
  attack.value.archery ? `箭术 ${signedBonus(attack.value.archery)}` : '',
  attack.value.magic ? `武器加值 ${signedBonus(attack.value.magic)}` : '',
].filter(Boolean).join(' · '))

watch([ability, use, mode, targetDistance], () => {
  hit.value = undefined
  damageRoll.value = undefined
})
watch(targetAc, () => { damageRoll.value = undefined })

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
  const result = await roll(dice + signedBonus(bonus))
  if (result) {
    hit.value = result
    damageRoll.value = undefined
  }
}

async function rollDamage(): Promise<void> {
  if (!damage.value || outcome.value.miss || outOfRange.value) return
  const result = await roll(damage.value.expression)
  if (result) damageRoll.value = result
}
</script>

<style lang="scss" scoped src="../combat-modal.scss"></style>
