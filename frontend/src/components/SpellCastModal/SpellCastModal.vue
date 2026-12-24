<template>
  <view v-if="motion.shown" class="cast-mask popup-mask" :class="{ 'popup-leaving': motion.leaving }" @tap="close">
    <view class="cast-panel popup-panel" role="dialog" aria-modal="true" :aria-label="known.name" @tap.stop>
      <view class="cast-heading">
        <view>
          <view class="cast-title">{{ known.note === '誓言法术' ? oathDisplayName(known.name) : known.name }}</view>
          <view class="cast-meta">{{ [spellLevelLabel(known.level), spell?.school].filter(Boolean).join(' · ') }}</view>
        </view>
        <button class="cast-close" aria-label="关闭施法详情" @tap="close">×</button>
      </view>

      <view class="cast-body">
        <view v-if="casting.dice || casting.range" class="cast-overview">
          <view v-if="casting.dice" class="cast-effect">
            <view class="cast-result-range">{{ casting.dice.min }}–{{ casting.dice.max }}</view>
            <view>{{ casting.dice.type }}{{ casting.dice.per ? ' · ' + casting.dice.per : '' }}</view>
            <view class="cast-meta">{{ casting.dice.expression }}</view>
          </view>
          <view v-if="casting.range" class="cast-distance">
            <view class="cast-field">施法距离</view>
            <view>{{ casting.range }}</view>
            <view v-if="casting.rule?.area" class="cast-meta">{{ casting.rule.area }}</view>
          </view>
        </view>

        <view v-if="!unprepared && casting.slots.length > 1" class="cast-control">
          <view class="cast-field">使用法术位</view>
          <view class="cast-pills">
            <button v-for="slot in casting.slots" :key="slot" class="cast-pill"
              :class="{ 'cast-pill-on': casting.slot === slot }" :disabled="busy" @tap="changeSlot(slot)">{{ spellRankLabel(slot) }}</button>
          </view>
        </view>

        <CastCost v-if="!cannotCast" :card="card" :known="known" :spell="spell" :rank="casting.slot" @saved="emit('saved', $event)" />
        <view v-if="cannotCast" class="cast-condition">穿着未熟练的护甲或盾牌时无法施法，请先调整装备。</view>
        <view v-else-if="unprepared" class="cast-condition">{{ castingCost }}</view>
        <template v-else>
        <view v-if="casting.rule?.attack" class="cast-block">
          <view class="cast-block-title">{{ casting.rule.attack + (casting.attackBonus === undefined ? '' : ' ' + signedSpellValue(casting.attackBonus)) }}</view>
          <view v-if="casting.attackBonus !== undefined" class="cast-calculation">{{ bonusLine }} · 对抗目标 AC</view>
          <view v-else class="cast-calculation">卡面上的施法属性值不足以计算命中加值。</view>
          <view v-if="!casting.rule.save && known.name !== '冰刃'" class="cast-calculation">目标无需豁免。</view>
          <AttackContext :context="context" :busy="busy" :ac="targetAc" :ranged="ranged"
            :spell="true" :ignore-cover="ignoreCover" :type="casting.dice?.type" @change="context = $event" />
          <view v-if="blocked || nearEnemy" class="cast-condition">{{ blocked ? '全身掩护，无法直接指定目标。' : '近身敌人使远程攻击具有劣势，有优势时抵消。' }}</view>
          <view v-if="casting.attackBonus !== undefined" class="cast-controls">
            <view class="cast-pills">
              <button v-for="option in rollModes" :key="option.key" class="cast-pill" :class="{ 'cast-pill-on': attackMode === option.key }"
                :disabled="busy" @tap="attackMode = option.key">{{ option.name }}</button>
            </view>
            <view class="cast-roll-row">
              <input v-model="targetAc" type="number" maxlength="2" class="cast-input" aria-label="目标 AC" placeholder="目标 AC（可留空）" />
              <button class="cast-roll" :disabled="busy || blocked" @tap="rollAttack">掷命中</button>
            </view>
          </view>
          <view v-if="attackResult" class="cast-roll-result">
            <text>{{ attackResult.total }} · {{ attackVerdict }}</text>
            <text class="cast-meta">{{ attackResult.detail }}</text>
          </view>
        </view>

        <button v-if="known.name === '负能量洪流'" class="cast-pill" :class="{ 'cast-pill-on': undead }"
          :disabled="busy" @tap="undead = !undead">目标为亡灵 · 改为授予临时生命值</button>
        <view v-if="casting.rule?.save" class="cast-block">
          <view class="cast-block-title">{{ '目标进行' + casting.rule.save + '豁免' + (casting.dc === undefined ? '' : ' · DC ' + casting.dc) }}</view>
          <view v-if="casting.dc !== undefined" class="cast-calculation">基础值 8 · {{ bonusLine }}</view>
          <view v-else class="cast-calculation">卡面上的施法属性值不足以计算豁免 DC。</view>
          <view v-if="saveEffect" class="cast-calculation">{{ saveEffect }}</view>
          <view v-if="casting.dc !== undefined" class="cast-roll-row">
            <input v-model="targetSave" maxlength="4" class="cast-input" aria-label="目标豁免加值" placeholder="目标豁免加值" />
            <button class="cast-roll" :disabled="busy || parsedSave === undefined" @tap="rollSave">掷目标豁免</button>
          </view>
          <view v-if="saveResult" class="cast-roll-result">
            <text>{{ saveResult.total }} · {{ saveSucceeded ? '豁免成功' : '豁免失败' }}</text>
            <text class="cast-meta">{{ saveResult.detail }}</text>
          </view>
        </view>
        <view v-if="casting.dice" class="cast-block">
          <button v-if="known.name === '召雷术'" class="cast-pill" :class="{ 'cast-pill-on': storm }"
            :disabled="busy" @tap="storm = !storm">利用户外已有风暴 · 加 1d10</button>
          <button v-if="known.name === '亡者丧钟'" class="cast-pill" :class="{ 'cast-pill-on': wounded }"
            :disabled="busy" @tap="wounded = !wounded">目标已损失生命值 · 改用 d12</button>
          <view v-if="casting.selfHealing" class="cast-meta">神佑医者 · 施法恢复他人生命时，自己也恢复 {{ casting.selfHealing }} 点生命</view>
          <view class="cast-roll-row">
            <view>
              <view class="cast-block-title">{{ casting.dice.type }}</view>
              <view class="cast-calculation">{{ effectExpression }}{{ critical ? ' · 重击' : '' }}</view>
              <view v-for="bonus in casting.dice.bonuses" :key="bonus.label" class="cast-calculation">
                {{ bonus.label }} {{ signedSpellValue(bonus.value) }}
              </view>
            </view>
            <button class="cast-roll" :disabled="busy || blocked || attackMissed" @tap="rollEffect">{{ effectButtonLabel }}</button>
          </view>
          <view v-if="effectResult" class="cast-roll-result">
            <text>{{ resolvedEffect }} · {{ casting.dice.type }}{{ reductionLabel }}</text>
            <view v-if="['汲能术','汲血之触','吸血鬼之触'].includes(known.name)">按此伤害恢复 {{ Math.floor(resolvedEffect / 2) }} 点生命</view>
            <text class="cast-meta">{{ effectResult.detail }}</text>
          </view>
        </view>
        <view v-if="known.name === '冰刃' && !blocked" class="cast-block">
          <view class="cast-block-title">碎片爆炸 · {{ casting.slot + 1 }}d6 寒冷</view>
          <view class="cast-meta">目标和目标 5 尺内的每个生物分别做敏捷豁免，DC {{ casting.dc }}。失败受伤，成功无伤。命中与否均触发。</view>
          <button class="cast-roll" :disabled="busy" @tap="rollBurst">掷爆炸伤害</button>
          <view v-if="burst" class="cast-roll-result">{{ burst.total }} · 寒冷伤害 <text class="cast-meta">{{ burst.detail }}</text></view>
        </view>
        </template>
        <view v-if="error" class="cast-error" role="alert">{{ error }}</view>

        <view class="cast-details">
          <view v-if="casting.abilityLabel || casting.origin.source" class="cast-row">
            <text class="cast-field">施法属性</text>
            <text>{{ abilityLine }}</text>
          </view>
          <view v-if="spell?.castingTime" class="cast-row"><text class="cast-field">施法时间</text><text>{{ formatRuleCopy(spell.castingTime) }}</text></view>
          <view v-if="spell?.components" class="cast-row cast-row-wide"><text class="cast-field">成分</text><text>{{ spell.components }}</text></view>
          <view v-if="focusLine" class="cast-row cast-row-wide"><text class="cast-field">法器与材料</text><text>{{ focusLine }}</text></view>
          <view v-if="spell?.duration" class="cast-row"><text class="cast-field">持续时间</text><text>{{ spell.duration }}</text></view>
          <view v-if="spell?.concentration || spell?.ritual" class="cast-row">
            <text class="cast-field">施法规则</text>
            <text>{{ [spell.concentration ? '需要维持专注' : '', spell.ritual ? ritualLabel : ''].filter(Boolean).join(' · ') }}</text>
          </view>
          <view v-if="castingCost && !unprepared" class="cast-row cast-row-wide"><text class="cast-field">施法消耗</text><text>{{ castingCost }}</text></view>
        </view>

        <view v-if="casting.rule?.noCheck" class="cast-calculation">施放时无需法术攻击检定或目标豁免。</view>
        <view v-if="casting.rule?.condition" class="cast-condition">{{ casting.rule.condition }}</view>

        <view v-if="description" class="cast-description"><KeywordText auto :skip="known.name" :text="spellDescription(description)" /></view>
        <button v-if="reference" class="cast-pill cast-reference" @tap="openKeyword(reference.key, reference)">
          查看扩展原条目 · {{ reference.summary }}
        </button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { isBookSpell, isPrepared, isSignature } from '../../utils/wizardSpells'
import { oathDisplayName } from '../../utils/preparedSpells'
import { computed, ref, watch } from 'vue'
import type { CharacterDetail, SheetSpell, SpellOption } from '../../api/types'
import { attackOutcome, rollCombatDice, rollModes, type CombatRoll, type RollMode } from '../../utils/combatRoll'
import { formatRuleCopy, ritualForClass, spellDescription } from '../../utils/format'
import { signedSpellValue, spellCasting } from '../../utils/spellCasting'
import AttackContext from '../AttackContext.vue'
import { finalDamage, newContext, targetAC, resolveMode } from '../../utils/attackContext'
import { readFeats } from '../../utils/feats'
import { classicDefense } from '../../utils/classicLoadout'
import { spellLevelLabel, spellRankLabel } from '../../utils/spellProgression'
import { usePopupMotion } from '../../utils/popupMotion'
import KeywordText from '../KeywordText/KeywordText.vue'
import CastCost from '../CastCost.vue'
import { openKeyword } from '../../stores/keywords'
import { classicSpellReference } from '../../utils/classicSpellReference'

const props = defineProps<{ card: CharacterDetail; known: SheetSpell; spell?: SpellOption; description?: string }>()
const reference = computed(() => classicSpellReference(props.spell))
const emit = defineEmits<{ close: []; saved:[card:CharacterDetail] }>()

const open = ref(true)
const motion = usePopupMotion(() => open.value, () => emit('close'))

function close(): void {
  open.value = false
}

const slot = ref<number>()
const busy = ref(false)
const error = ref('')
const targetAc = ref('')
const targetSave = ref('')
const attackMode = ref<RollMode>('normal')
const attackResult = ref<CombatRoll>()
const saveResult = ref<CombatRoll>()
const effectResult = ref<CombatRoll>()
const wounded = ref(false)
const storm = ref(false)
const undead = ref(false)
const burst = ref<CombatRoll>()
const context = ref(newContext())
const cannotCast = computed(() => classicDefense(props.card, props.card.sheet.equipment).untrained)
const feats = computed(() => readFeats(props.card.sheet.featureChoices).map(f=>f.id))
const ranged = computed(() => casting.value.rule?.attack === '远程法术攻击')
const ignoreCover = computed(() => ranged.value && feats.value.includes('spell-sniper'))
const nearEnemy = computed(() => context.value.enemy && ranged.value && !feats.value.includes('crossbow-expert'))
const blocked = computed(() => context.value.cover === 3)
watch([slot, attackResult], () => { burst.value = undefined })
watch([wounded, storm], () => { effectResult.value = undefined })
const casting = computed(() => spellCasting(props.card, props.known, props.spell, slot.value, wounded.value, storm.value, undead.value))
const abilityLine = computed(() => {
  const { abilityLabel, ability, modifier, origin } = casting.value
  return [abilityLabel, ability?.value, modifier === undefined ? '' : `（调整值 ${signedSpellValue(modifier)}）`, origin.source]
    .filter(value => value !== undefined && value !== '').join(' ')
})
const focusLine = computed(() => {
  const components = props.spell?.components
  if (!components) return ''
  if (!/(?:材料|物质|\bM\b)/i.test(components)) return '此法术无需材料成分。'
  if (/(?:\d[\d,.]*\s*(?:gp|sp|cp|金币|银币|铜币)|会被消耗|施放时消耗)/i.test(components)) {
    return '须备齐注明价格或会被消耗的材料。'
  }
  const focus: Record<string, string> = {
    bard: '乐器', cleric: '圣徽', druid: '德鲁伊法器', paladin: '圣徽',
    sorcerer: '奥术法器', warlock: '奥术法器', wizard: '奥术法器',
  }
  const origin = casting.value.origin
  const allowed = origin.casterId && !origin.fixed ? focus[origin.casterId] : undefined
  return allowed ? `施法材料、材料包或${allowed}` : '施法材料或材料包'
})
const unprepared = computed(() => props.card.className === '法师' && isBookSpell(props.known)
  && !isPrepared(props.card, props.known))
const ritualLabel = computed(() => {
  if (props.known.note?.includes('仪式施法者') || props.known.note === '远古奥秘之书') return '可作为仪式施放'
  return ritualForClass(props.card.className === '法师' && !isBookSpell(props.known) ? undefined : props.card.className)
})
const castingCost = computed(() => {
  if (!props.known.level) return '戏法不消耗法术位'
  if (props.known.note?.includes('仪式施法者') || ['远古奥秘之书', '链之魔契'].includes(props.known.note ?? '')) return '只能作为仪式法术使用，不消耗法术位'
  if (props.known.note === '玄奥秘法') return '玄奥秘法 · 不消耗法术位，长休结束后恢复施放次数'
  if (props.known.note?.includes('魔法学徒')) return '魔法学徒 · 每次长休结束后可免法术位施放一次'
  if (props.known.note?.includes('种族')) return '种族施法 · 消耗种族施法次数，不消耗法术位'
  const choices = props.card.sheet.featureChoices ?? {}
  if (props.card.subclassName === '变化学派' && props.card.level >= 10 && props.known.name === '变形术' && unprepared.value) {
    return '未准备 · 可用变形生物对自身免费施放，限挑战等级不超过 1 的野兽，每次短休或长休恢复。'
  }
  if (unprepared.value) return props.spell?.ritual ? '未准备 · 仅可按原环阶仪式施放' : '未准备 · 长休后准备该法术才能施放'
  const { slot, pact } = casting.value
  const signature = isSignature(props.card, props.known)
  if (signature && slot === 3) return '招牌法术 · 短休或长休结束后可施放一次，不消耗法术位'
  const mastery = [choices['spellMastery1:18'], choices['spellMastery2:18']].includes(props.known.name)
  if (mastery && slot === props.known.level) return '法术精通 · 准备该法术后，施放时不消耗法术位'
  return `1 个${spellRankLabel(slot)}${pact ? '契约法术位' : '法术位'}`
})
const bonusLine = computed(() => {
  const { abilityLabel, modifier, proficiency } = casting.value
  return modifier === undefined || proficiency === undefined ? ''
    : `${abilityLabel}调整值 ${signedSpellValue(modifier)} · 熟练加值 ${signedSpellValue(proficiency)}`
})
const saveEffect = computed(() => {
  if (casting.value.rule?.saveSuccess === 'half') return '豁免失败时承受全部伤害，成功时只承受一半。'
  if (casting.value.rule?.saveSuccess === 'none') return '豁免失败时承受伤害，成功时不受伤害。'
  return ''
})

const outcome = computed(() => attackOutcome(attackResult.value, targetAC(targetAc.value, context.value.cover, ignoreCover.value), casting.value.rule?.criticalFrom))
const critical = computed(() => outcome.value.critical)
const attackMissed = computed(() => outcome.value.miss)
const attackVerdict = computed(() => outcome.value.label)
const parsedSave = computed(() => /^[+-]?\d+$/.test(targetSave.value.trim()) ? Number(targetSave.value) : undefined)
const saveSucceeded = computed(() => saveResult.value !== undefined && casting.value.dc !== undefined && saveResult.value.total >= casting.value.dc)
const resolvedEffect = computed(() => {
  const total = finalDamage(effectResult.value?.total ?? 0, context.value.defense)
  if (undead.value) return Math.floor(total / 2)
  if (!saveSucceeded.value) return total
  if (casting.value.rule?.saveSuccess === 'half') return Math.floor(total / 2)
  if (casting.value.rule?.saveSuccess === 'none') return 0
  return total
})
const reductionLabel = computed(() => {
  if (!saveSucceeded.value) return ''
  if (casting.value.rule?.saveSuccess === 'half') return '（豁免成功，伤害减半）'
  if (casting.value.rule?.saveSuccess === 'none') return '（豁免成功，不受伤害）'
  return ''
})
const effectExpression = computed(() => {
  const dice = casting.value.dice
  if (!dice) return ''
  if (props.known.name === '汲能术' && saveSucceeded.value) return (dice.count - 2) + 'd8'
  if (!critical.value) return dice.expression
  return `${casting.value.rule?.criticalDice ?? 2 * dice.count}d${dice.sides}${dice.flat ? signedSpellValue(dice.flat) : ''}`
})
watch(undead, () => {
  saveResult.value = undefined
  effectResult.value = undefined
})
const effectButtonLabel = computed(() => casting.value.maximize ? '极效治疗' : casting.value.dice?.healing ? '掷治疗'
  : ['可影响的生命值', '临时生命值'].includes(casting.value.dice?.type ?? '') ? '掷效果' : '掷伤害')

watch([attackMode, nearEnemy, () => context.value.cover, () => context.value.blessed], () => {
  attackResult.value = undefined
  saveResult.value = undefined
  effectResult.value = undefined
})
watch(targetSave, () => {
  saveResult.value = undefined
  effectResult.value = undefined
})
watch(targetAc, () => { effectResult.value = undefined })

function changeSlot(value: number): void {
  slot.value = value
  attackResult.value = undefined
  saveResult.value = undefined
  effectResult.value = undefined
}

async function roll(expression: string): Promise<CombatRoll | undefined> {
  if (busy.value || !expression) return undefined
  error.value = ''
  busy.value = true
  try {
    return await rollCombatDice(expression)
  } catch {
    error.value = '掷骰失败，请重试。'
    return undefined
  } finally {
    busy.value = false
  }
}

async function rollAttack(): Promise<void> {
  const bonus = casting.value.attackBonus
  const mode = rollModes.find(option => option.key === resolveMode(attackMode.value, false,nearEnemy.value))
  if (bonus === undefined || !mode || blocked.value) return
  const result = await roll(mode.dice + (context.value.blessed ? '+1d4' : '') + signedSpellValue(bonus))
  if (result) {
    attackResult.value = result
    saveResult.value = undefined
    effectResult.value = undefined
  }
}

async function rollSave(): Promise<void> {
  const bonus = parsedSave.value
  if (bonus === undefined || casting.value.dc === undefined) return
  const result = await roll('1d20' + signedSpellValue(bonus))
  if (result && parsedSave.value === bonus) {
    saveResult.value = result
    effectResult.value = undefined
  }
}

async function rollBurst() {
  if (!busy.value && !blocked.value) burst.value = await roll((casting.value.slot+1) + 'd6')
}
async function rollEffect(): Promise<void> {
  if (attackMissed.value) return
  if (casting.value.maximize && casting.value.dice) {
    effectResult.value = { total: casting.value.dice.max, detail: '极效治疗 · 治疗骰取最大值', terms: [] }
    return
  }
  const result = await roll(effectExpression.value)
  if (result) effectResult.value = result
}
</script>

<style lang="scss" scoped src="../combat-modal.scss"></style>
