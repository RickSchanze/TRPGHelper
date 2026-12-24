<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { CharacterDetail } from '../api/types'
import { rollCombatDice } from '../utils/combatRoll'
import { check, meleeHit, modes, ranks, responses, shooting, weaponDamage, weapons } from './checks'
import RuleLink from './RuleLink.vue'
import NumberBox from './NumberBox.vue'
const props = defineProps<{ card: CharacterDetail; dex: number; db: string }>()
const open = ref(false)
const index = ref(0)
const weapon = computed(() => weapons[index.value])
const rating = computed(() => props.card.sheet.skills.find((s) => s.name === weapon.value.skill)?.value)
const mode = ref(0),
  response = ref(0),
  other = ref(1),
  difficulty = ref(0),
  armor = ref(0)
const ready = ref(false),
  multiple = ref(false),
  dive = ref(false),
  feet = ref('')
const busy = ref(false)
const action = ref<Awaited<ReturnType<typeof check>>>()
const result = ref('')
const shot = computed(() =>
  shooting(
    props.dex,
    feet.value === '' ? undefined : Number(feet.value),
    ready.value,
    multiple.value && weapon.value.name === '手枪',
    dive.value,
    mode.value
  )
)
const rollMode = computed(() => (weapon.value.gun ? shot.value.mode : mode.value))
const hit = computed(
  () =>
    action.value &&
    (weapon.value.gun
      ? action.value.rank >= difficulty.value + 2
      : meleeHit(action.value.rank, response.value, other.value))
)
const extreme = computed(
  () => !!hit.value && !!action.value && action.value.rank >= 4 && (weapon.value.gun || response.value !== 3)
)
const expression = computed(() => weaponDamage(index.value, props.db, extreme.value, shot.value.close))
const needsRange = computed(() => weapon.value.name === '霰弹枪' && feet.value === '')
watch([index, rating, rollMode, feet, ready, multiple, dive], () => {
  action.value = undefined
  result.value = ''
})
watch([response, other, difficulty, armor], () => {
  result.value = ''
})
async function roll(damage: boolean) {
  if (busy.value || rating.value == null || needsRange.value || (damage && !hit.value)) return
  busy.value = true
  result.value = ''
  try {
    if (!damage) {
      action.value = undefined
      action.value = await check(rating.value, rollMode.value)
    } else {
      const rolled = await rollCombatDice(expression.value)
      result.value =
        '实际伤害 ' +
        Math.max(0, rolled.total - armor.value) +
        ' · ' +
        rolled.detail +
        (armor.value ? ' · 护甲 −' + armor.value : '')
    }
  } catch {
    uni.showToast({ title: '掷骰失败，请重试', icon: 'none' })
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <view id="investigator-combat" class="paper encounter">
    <view class="between">
      <text class="title">战斗检定</text>
      <button class="mini" @tap="open = !open">{{ open ? '收起' : '选择攻击' }}</button>
    </view>
    <view class="hint">快速入门武器示例 · <RuleLink name="伤害加值" /> {{ db }} · <RuleLink name="极难伤害" /></view>
    <template v-if="open">
      <view class="weapons">
        <view v-for="(w, i) in weapons" :key="w.name" class="weapon-choice">
          <button :class="{ on: index === i }" :disabled="busy" @tap="index = i">{{ w.name }}</button>
          <RuleLink :name="w.name">详情</RuleLink>
        </view>
      </view>
      <view class="strip">
        <text><RuleLink :name="weapon.skill" />　{{ rating ?? '缺少技能' }}%</text>
        <text>行动顺序 {{ weapon.gun ? shot.order : dex }}</text>
      </view>
      <template v-if="weapon.gun">
        <view class="between row">
          <RuleLink name="枪械射击" />
          <input
            class="flex"
            type="number"
            v-model="feet"
            :disabled="busy"
            maxlength="5"
            placeholder="距离（英尺）"
          />
        </view>
        <view class="row wrap conditions">
          <button :class="{ on: ready }" :disabled="busy" @tap="ready = !ready">已就绪</button>
          <button
            v-if="weapon.name === '手枪'"
            :class="{ on: multiple }"
            :disabled="busy"
            @tap="multiple = !multiple"
          >
            一轮多发
          </button>
          <button :class="{ on: dive }" :disabled="busy" @tap="dive = !dive">扑向掩体成功</button>
        </view>
        <view class="hint"
          >抵近距离 ≤ {{ Math.floor(dex / 5) }} 英尺{{
            shot.pointBlank ? ' · 已计奖励骰' : ''
          }}。每次结算一发，射程难度由守秘人指定。</view
        >
        <view class="row">
          <text>命中要求</text>
          <picker
            class="flex"
            :disabled="busy"
            :range="ranks.slice(2, 5)"
            :value="difficulty"
            @change="difficulty = Number($event.detail.value)"
          >
            <view class="pick">{{ ranks[difficulty + 2] }} ▾</view>
          </picker>
        </view>
      </template>
      <template v-else>
        <view class="row">
          <RuleLink name="近战对抗" />
          <picker
            class="flex"
            :range="responses"
            :value="response"
            :disabled="busy"
            @change="response = Number($event.detail.value)"
          >
            <view class="pick">{{ responses[response] }} ▾</view>
          </picker>
        </view>
        <view class="row" v-if="response">
          <text>对方检定</text>
          <picker
            class="flex"
            :range="ranks"
            :value="other"
            :disabled="busy"
            @change="other = Number($event.detail.value)"
          >
            <view class="pick">{{ ranks[other] }} ▾</view>
          </picker>
        </view>
      </template>
      <view class="row">
        <text>其他修正</text>
        <picker
          class="flex"
          :range="modes"
          :value="mode + 2"
          :disabled="busy"
          @change="mode = Number($event.detail.value) - 2"
        >
          <view class="pick">{{ modes[mode + 2] }} ▾</view>
        </picker>
        <text>护甲</text><view class="ap"><NumberBox v-model="armor" /></view>
      </view>
      <view class="hint" v-if="needsRange">请填写距离以确定霰弹枪伤害。</view>
      <view class="hint" v-else
        >合计 · {{ modes[rollMode + 2] }} · {{ expression }}{{ extreme && hit ? '（极难伤害）' : '' }}</view
      >
      <view v-if="weapon.gun && Math.abs(shot.net) > 2" class="hint"
        >奖励或惩罚已达两颗，额外修正请由守秘人裁定难度。</view
      >
      <view class="row">
        <button class="on" :disabled="busy || needsRange || rating == null" @tap="roll(false)">掷攻击</button>
        <button :disabled="busy || !hit" @tap="roll(true)">掷伤害</button>
      </view>
      <view v-if="action" class="inset"
        >{{ action.text }} · {{ hit ? '命中' : '未命中' }}
        <view v-if="result">{{ result }}</view>
      </view>
    </template>
  </view>
</template>
<style scoped lang="scss">
@use './controls' as *;
.encounter {
  @include controls;
  .weapons {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 118px), 1fr));
    gap: 6px;
    margin: 12px 0;
  }
  .weapon-choice {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    padding-right: 6px;
    color: #245747;
  }
  .weapons button,
  .conditions button {
    flex: 1 0 auto;
    white-space: nowrap;
    padding: 8px 9px;
  }
  .title {
    margin: 0;
  }
  .hint {
    margin: 6px 0;
    color: #536a60;
    font-size: 13px;
  }
  .pick {
    padding: 9px 4px;
  }
  input.flex {
    width: 0;
  }
  button.on {
    background: #285343;
    color: white;
  }
  .strip {
    display: flex;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
    font-size: 14px;
    font-weight: 600;
    color: #244f43;
  }
  .row {
    font-size: 14px;
  }
  .conditions {
    gap: 5px;
  }
  .conditions button {
    padding: 8px 5px;
    font-size: 13px;
  }
  .ap {
    width: 48px;
  }
  .inset {
    padding: 12px;
    background: #eff3ec;
    border-radius: 8px;
    font-weight: 600;
    line-height: 1.65;
  }
}
</style>
