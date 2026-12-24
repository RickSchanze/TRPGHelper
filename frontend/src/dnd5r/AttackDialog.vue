<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { CharacterDetail } from '../api/types'
import { attackOutcome, rollCombatDice, rollModes, signedBonus, type CombatRoll } from '../utils/combatRoll'
import { attackPlan, type AttackOptions } from './attacks'
import { compareSpells } from '../utils/spellOrder'
import { availableRanks, knownAttacks } from './spellAttacks'
import AttackContext from '../components/AttackContext.vue'
import { defenses, finalDamage, newContext, targetAC } from '../utils/attackContext'
import { labels } from './rules'
import RuleText from './RuleText.vue'
import CastCost from '../components/CastCost.vue'
import {activeEffects} from '../utils/spellLedger'

const props = defineProps<{ card: CharacterDetail; source: string }>()
const emit = defineEmits<{ close: []; saved:[card:CharacterDetail] }>()
const options = ref<AttackOptions>({ mode: 'normal', innate: activeEffects(props.card).some(e=>e.name==='先天术法') })
const ac = ref('')
const distance = ref('')
const busy = ref(false)
const hit = ref<CombatRoll>()
const damage = ref<CombatRoll>()
const otherDamage = ref<Record<string, CombatRoll>>({})
const mitigation = ref<Record<string, number>>({})
const context = ref(newContext())
const available = computed(() => knownAttacks(props.card, props.source).sort(compareSpells))
const castingSpell = computed(() => available.value.find(s => s.name === options.value.spellName))
const ranks = computed(() => availableRanks(props.card, options.value.spellName || ''))
const displayedRanks = computed(() => [...ranks.value].reverse())
function chooseSpell(name: string) {
  options.value.spellName = name
  options.value.rank = ranks.value[0]
  distance.value = ''
  context.value.defense = 0
}
const error = ref('')
const plan = computed(() =>
  attackPlan(props.card, props.source, {
    ...options.value,
    context: context.value,
    distance: distance.value === '' ? undefined : Number(distance.value),
  })
)
const outcome = computed(() =>
  attackOutcome(hit.value, targetAC(ac.value, context.value.cover, plan.value.ignoreCover), plan.value.criticalFrom)
)
const expression = computed(() => plan.value.damage(outcome.value.critical))
const extras = computed(() => plan.value.addedDamage(outcome.value.critical))
const other = computed(() => extras.value.filter((x) => x.type !== plan.value.damageType))
const hasDamage = computed(() => !plan.value.spell || !!plan.value.casting)
const total = computed(
  () =>
    finalDamage(damage.value?.total || 0, context.value.defense) +
    other.value.reduce(
      (n, r) => n + finalDamage(otherDamage.value[r.name]?.total || 0, mitigation.value[r.type] || 0),
      0
    )
)
const toggles = computed(
  () =>
    [
      { key: 'pact', label: '契约武器', show: plan.value.canPact },
      { key: 'magicWeapon', label: '魔法武器', show: plan.value.canMagic },
      { key: 'hexWeapon', label: '巫咒战士选定武器', show: plan.value.canHexWeapon },
      { key: 'song', label: '剑歌中', show: plan.value.canSong },
      { key: 'curse', label: '目标受咒剑诅咒', show: plan.value.canCurse },
      { key: 'reckless', label: '鲁莽攻击', show: plan.value.canReckless },
      { key: 'innate', label: '先天术法', show: plan.value.canInnate },
      { key: 'radiantStar', label: '密斯特拉圣星 · 改为光耀', show: plan.value.casting?.name === '密斯特拉圣星' },
      { key: 'planar', label: '位面战士', show: plan.value.canPlanar },
      { key: 'slayer', label: '狩猎开始', show: plan.value.canSlayer },
      { key: 'swarm', label: '蜂聚集群', show: plan.value.canSwarm && hasDamage.value },
      { key: 'mark', label: '猎人印记', show: plan.value.canMark && !options.value.hex },
      { key: 'hex', label: '脆弱诅咒', show: plan.value.canHex && !options.value.mark && hasDamage.value },
      { key: 'extra', label: '轻型／双持额外攻击', show: plan.value.canExtra },
      { key: 'rage', label: '狂暴中', show: plan.value.canRage },
      { key: 'sneak', label: '偷袭', show: plan.value.canSneak },
      { key: 'heavyHit', label: '巨武器大师', show: plan.value.canHeavy },
    ] as const
)
watch(
  [
    () => options.value.ability,
    () => options.value.method,
    () => options.value.mode,
    () => options.value.pact,
    () => plan.value.attackBonus,
    () => plan.value.mode,
    () => plan.value.criticalFrom,
    () => plan.value.ability,
    () => options.value.spellName,
    () => options.value.rank,
    () => context.value.cover,
    () => context.value.enemy,
    () => context.value.blessed,
    distance,
  ],
  () => {
    hit.value = undefined
    damage.value = undefined
  }
)
watch([expression, ac, () => JSON.stringify(extras.value), () => plan.value.damageType], () => {
  damage.value = undefined
  otherDamage.value = {}
})

async function roll(attack: boolean) {
  const p = plan.value
  if (busy.value || p.blocked || (!attack && outcome.value.miss)) return
  busy.value = true
  error.value = ''
  try {
    if (attack) {
      hit.value = undefined
      damage.value = undefined
      const dice = rollModes.find((r) => r.key === p.mode)!.dice
      hit.value = await rollCombatDice(dice + (context.value.blessed ? '+1d4' : '') + signedBonus(p.attackBonus))
    } else {
      const [result, ...additional] = await Promise.all([
        rollCombatDice(expression.value),
        ...other.value.map((x) => rollCombatDice(x.expression)),
      ])
      if (p.greatWeapon) {
        const gain = result.terms[0].keptRolls.reduce((sum, n) => sum + Math.max(0, 3 - n), 0)
        result.total += gain
        if (gain) result.detail += ' · 巨武器战斗 +' + gain
      }
      damage.value = result
      otherDamage.value = Object.fromEntries(other.value.map((r, i) => [r.name, additional[i]]))
    }
  } catch {
    error.value = '未能完成掷骰，请重试。'
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <view class="cast-mask" @tap.self="emit('close')">
    <view class="cast-panel" role="dialog" aria-modal="true" :aria-label="plan.title">
      <view class="cast-heading">
        <view>
          <view class="cast-title">{{ plan.title }}</view>
          <view class="cast-meta">{{ plan.method }} · {{ labels[plan.ability] }}</view>
        </view>
        <button class="cast-close" aria-label="关闭攻击" @tap="emit('close')">×</button>
      </view>
      <view class="cast-body">
        <view v-if="plan.spell && available.length" class="cast-pills">
          <button
            class="cast-pill"
            :disabled="busy"
            :class="{ 'cast-pill-on': !plan.casting }"
            @tap="chooseSpell('')"
          >
            通用检定
          </button>
          <button
            v-for="s in available"
            :key="s.name"
            class="cast-pill"
            :disabled="busy"
            :class="{ 'cast-pill-on': s.name === plan.casting?.name }"
            @tap="chooseSpell(s.name)"
          >
            {{ s.name }}
          </button>
        </view>
        <template v-if="plan.casting">
          <view class="cast-condition"
            ><RuleText :text="plan.casting.name" kind="法术" /> · {{ plan.remote ? '远程' : '近战' }}法术攻击 ·
            {{ plan.reach }} 尺</view
          >
          <view v-if="plan.casting.note" class="cast-meta">{{ plan.casting.note }}</view>
          <view v-if="ranks.length" class="cast-pills">
            <button
              v-for="n in displayedRanks"
              :key="n"
              class="cast-pill"
              :disabled="busy"
              :class="{ 'cast-pill-on': n === options.rank }"
              @tap="options.rank = n"
            >
              {{ n }} 环
            </button>
          </view>
        </template>
        <CastCost v-if="castingSpell" :card="card" :known="castingSpell" :rank="options.rank ?? castingSpell.level" @saved="emit('saved',$event)" />
        <view class="cast-overview">
          <view
            ><view class="cast-meta">命中加值</view
            ><view class="cast-result-range">{{ signedBonus(plan.attackBonus) }}</view></view
          >
          <view v-if="plan.spell">豁免 DC {{ plan.dc }}</view>
          <view v-else>
            <view>{{ expression }} {{ plan.damageType }}</view>
            <view class="cast-meta"
              >{{ plan.range ? '射程 ' + plan.range.join(' / ') : '触及 ' + plan.reach }} 尺</view
            >
          </view>
        </view>
        <view class="cast-calculation">{{ plan.attackLine }}</view>
        <view v-if="plan.mastery" class="cast-condition"
          >武器精通 · <RuleText kind="精通属性" :text="plan.mastery"
        /></view>
        <view v-if="plan.criticalFrom < 20" class="cast-meta"
          >{{ plan.cursed && plan.criticalFrom === 19 ? '咒剑诅咒' : '勇士' }} · 自然 {{ plan.criticalFrom }}–20
          重击</view
        >
        <view v-if="plan.methods.length > 1" class="cast-pills">
          <button
            v-for="m in plan.methods"
            :key="m"
            :disabled="busy"
            class="cast-pill"
            :class="{ 'cast-pill-on': m === plan.method }"
            @tap="options.method = m"
          >
            {{ m }}
          </button>
        </view>
        <view v-if="plan.abilities.length > 1" class="cast-pills">
          <button
            v-for="a in plan.abilities"
            :key="a"
            :disabled="busy"
            class="cast-pill"
            :class="{ 'cast-pill-on': a === plan.ability }"
            @tap="options.ability = a"
          >
            {{ labels[a] }}
          </button>
        </view>
        <view class="cast-pills">
          <template v-for="t in toggles" :key="t.key">
            <button
              v-if="t.show"
              :disabled="busy"
              class="cast-pill"
              :class="{ 'cast-pill-on': options[t.key] }"
              @tap="options[t.key] = !options[t.key]"
            >
              {{ options[t.key] ? '✓ ' : '' }}{{ t.label }}
            </button>
          </template>
        </view>
        <view v-if="plan.canExtra && options.extra" class="cast-meta">本回合须已用另一把轻型武器执行攻击动作。</view>
        <view v-if="options.song && plan.canSong" class="cast-meta"
          ><RuleText text="剑歌" kind="特性/剑咏者" />期间可用智力攻击，双手攻击会结束剑歌。</view
        >
        <view v-if="options.reckless && plan.canReckless" class="cast-meta"
          ><RuleText text="鲁莽攻击" kind="特性/野蛮人" />持续至你下回合开始前，其他生物对你的攻击也具有优势。</view
        >
        <view v-if="plan.cursed" class="cast-meta"
          ><RuleText text="咒剑诅咒" kind="特性/咒剑宗主" />仅用于受咒目标。每次伤害掷骰加熟练加值。</view
        >
        <view v-if="options.planar" class="cast-meta"
          >用附赠动作指定 30 尺内可见目标，本回合下一次武器命中改为力场伤害。</view
        >
        <view v-if="options.slayer" class="cast-meta">每回合首次以武器命中指定猎物时适用。</view>
        <view v-if="options.swarm" class="cast-meta">自己回合命中后限一次，选择集群伤害时适用。</view>
        <view v-if="plan.canSneak && options.sneak" class="cast-meta"
          >每回合一次。须有优势，或目标 5 尺内有未失能的盟友且攻击无劣势。</view
        >
        <view v-if="plan.swashbuckler && options.sneak" class="cast-meta"
          ><RuleText text="潇洒无畏" kind="特性/剑客" />也允许在目标距你 5 尺内、你身边 5
          尺内无其他生物且攻击无劣势时偷袭。</view
        >
        <view v-if="plan.canHeavy && options.heavyHit" class="cast-meta"
          >仅限自己回合内攻击动作中的重型武器命中。</view
        >
        <view class="cast-block">
          <view class="cast-block-title">攻击检定</view>
          <view class="cast-pills">
            <button
              v-for="m in rollModes"
              :key="m.key"
              class="cast-pill"
              :disabled="busy"
              :class="{ 'cast-pill-on': options.mode === m.key }"
              @tap="options.mode = m.key"
            >
              {{ m.name }}
            </button>
          </view>
          <AttackContext
            :context="context"
            :busy="busy"
            :ac="ac"
            :ranged="plan.remote"
            :spell="!!plan.spell"
            :ignore-cover="plan.ignoreCover"
            :type="hasDamage ? plan.damageType : ''"
            @change="context = $event"
          />
          <view v-if="plan.advantages.length" class="cast-condition"
            >{{ plan.advantages.join('、') }} · 获得优势{{
              options.mode === 'disadvantage' ? '，与劣势抵消' : ''
            }}</view
          >
          <view v-if="plan.reasons.length" class="cast-condition"
            >{{ plan.reasons.join('、') }} · {{ plan.mode === 'normal' ? '优势与劣势抵消' : '劣势' }}</view
          >
          <view v-if="plan.blocked" class="cast-error">{{ plan.blocked }}</view>
          <view class="cast-roll-row">
            <input
              v-if="hasDamage"
              v-model="distance"
              class="cast-input"
              type="number"
              maxlength="4"
              :disabled="busy"
              placeholder="距离（尺）"
            />
            <input
              v-model="ac"
              class="cast-input"
              type="number"
              maxlength="3"
              :disabled="busy"
              placeholder="目标 AC"
            />
            <button class="cast-roll" :disabled="busy || !!plan.blocked" @tap="roll(true)">掷命中</button>
          </view>
          <view v-if="hit" class="cast-roll-result"
            >{{ hit.total }} · {{ outcome.label }}<text class="cast-meta">{{ hit.detail }}</text></view
          >
        </view>
        <view v-if="hasDamage" class="cast-block">
          <view v-for="r in extras" :key="r.name" class="cast-condition">
            <RuleText :text="r.name" /> · {{ r.expression }} {{ r.type
            }}{{ r.type === plan.damageType ? '（已计入）' : '' }}
            <picker
              v-if="r.type !== plan.damageType"
              :range="defenses"
              :value="mitigation[r.type] || 0"
              @change="mitigation[r.type] = Number($event.detail.value)"
            >
              <text>{{ r.type }}伤害 · {{ defenses[mitigation[r.type] || 0] }} ▾</text>
            </picker>
          </view>
          <view class="cast-roll-row">
            <view>
              <view class="cast-block-title"
                >{{ expression }} {{ plan.damageType }}{{ outcome.critical ? ' · 重击' : '' }}</view
              >
              <view class="cast-meta">{{ plan.damageLine }}</view>
            </view>
            <button class="cast-roll" :disabled="busy || !!plan.blocked || outcome.miss" @tap="roll(false)">
              掷伤害
            </button>
          </view>
          <view v-if="plan.greatWeapon" class="cast-meta">巨武器战斗 · 武器伤害骰的 1 和 2 按 3 计。</view>
          <view v-if="damage" class="cast-roll-result"
            >{{ finalDamage(damage.total, context.defense) }} · {{ plan.damageType }}伤害<text class="cast-meta">{{
              damage.detail
            }}</text></view
          >
          <template v-if="damage && other.length">
            <view v-for="r in other" :key="r.name" class="cast-roll-result">
              {{ finalDamage(otherDamage[r.name]?.total || 0, mitigation[r.type] || 0) }} · {{ r.type }}伤害
              <text class="cast-meta">{{ otherDamage[r.name]?.detail }}</text>
            </view>
            <view class="cast-block-title">合计伤害 {{ total }}</view>
          </template>
          <view class="cast-meta">按实际情况选择优势或劣势。弹药、投出武器和限次能力由玩家记录。</view>
        </view>
        <view v-else class="cast-meta">仅用于要求攻击检定的法术。射程、伤害与法术位按具体法术处理。</view>
        <view v-if="error" class="cast-error">{{ error }}</view>
      </view>
    </view>
  </view>
</template>
<style lang="scss" scoped src="../components/combat-modal.scss"></style>
