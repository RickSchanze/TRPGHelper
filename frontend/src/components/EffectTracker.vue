<script setup lang="ts">
import { compareNames } from '../utils/spellOrder'
import { computed, ref } from 'vue'
import type { CharacterDetail } from '../api/types'
import {
  activeEffects,
  breakFocus,
  classicRest,
  concentrationDC,
  currentFocus,
  effectLabel,
  expireEffect,
  followUp,
  saveLedger,
  type DurationStep,
} from '../utils/spellLedger'
import { pools } from '../dnd5r/combat'
import { sheetNumbers } from '../utils/sheetNumbers'
import { findSpellKeyword, openKeyword } from '../stores/keywords'
import RuleText from '../dnd5r/RuleText.vue'
import CheckDialog from './SheetNumbers/CheckDialog.vue'
const props = defineProps<{ card: CharacterDetail }>()
const emit = defineEmits<{ saved: [card: CharacterDetail] }>()
const busy = ref(false),
  checking = ref(false)
const message = ref(''),
  damage = ref('')
const modern = computed(() => props.card.systemCode === 'dnd5r')
const active = computed(() => activeEffects(props.card)
  .sort((a, b) => b.rank - a.rank || compareNames(a.name, b.name))
  .map((e) => ({ ...e, next: followUp(props.card, e) })))
const innate = computed(() => (modern.value ? pools(props.card).find((p) => p.key === 'innate') : undefined))
const canStart = computed(() => innate.value && !active.value.some((e) => e.name === '先天术法'))
const meditated = ref(false)
const focus = computed(() => currentFocus(props.card))
const dc = computed(() => props.card.sheet.resourceValues?.['cast:dc'] || 0)
const con = computed(() => sheetNumbers(props.card.sheet).saves.find((r) => r.key === 'save-CON'))
const steps: DurationStep[] = ['回合', '短休', '长休']
const hp = computed(() => props.card.sheet.resourceValues?.['hit-points'] ?? props.card.sheet.combat.hitPoints)
async function save(changes: Record<string, number>, text: string) {
  if (busy.value) return
  if (!Object.keys(changes).length) {
    message.value = '当前资源已满'
    return
  }
  busy.value = true
  try {
    const saved = await saveLedger(props.card, changes)
    emit('saved', saved)
    damage.value = ''
    message.value = text
    checking.value = false
  } catch {
    message.value = '保存失败，请刷新角色卡核对后重试。'
  } finally {
    busy.value = false
  }
}
function rest(step: DurationStep) {
  const run = () =>
    save(
      classicRest(props.card, step, meditated.value),
      step === '回合' ? '动作与移动已重置，持续时间已推进一轮。' : '已结算' + step
    )
  if (step === '回合') {
    void run()
    return
  }
  if (step === '长休' && !hp.value) {
    message.value = '开始长休至少需要 1 点生命。'
    return
  }
  uni.showModal({
    title: '完成' + step + '？',
    content:
      step === '长休'
        ? '按 8 小时推进。恢复生命、部分生命骰、法术位和长休资源，结束专注。'
        : '按 1 小时推进。恢复短休资源。生命骰治疗及需要冥想等条件的能力请自行确认。',
    success: (r) => {
      if (r.confirm) void run()
    },
  })
}
function hurt() {
  const n = Number(damage.value)
  if (!Number.isSafeInteger(n) || n <= 0 || busy.value) return
  const left = Math.max(0, hp.value - n)
  const changes: Record<string, number> = { 'hit-points': left }
  if (focus.value)
    Object.assign(changes, left ? { 'cast:dc': concentrationDC(props.card, n) } : breakFocus(props.card))
  void save(changes, '已扣除 ' + (hp.value - left) + ' 点生命。')
}
function resolve(success: boolean) {
  void save(success ? { 'cast:dc': 0 } : breakFocus(props.card), success ? '已维持专注。' : '专注已结束。')
}
</script>
<template>
  <view v-if="!modern || active.length || dc || canStart" class="effects">
    <view v-if="canStart && innate" class="effect-row">
      <RuleText text="先天术法" kind="特性/术士" />
      <button
        :disabled="busy || !innate.current || card.sheet.resourceValues?.bonus === 0"
        @tap="
          save(
            { innate: innate.current - 1, bonus: 0, 'fx:t:0:先天术法': 10 },
            '已开启先天术法，术士法术攻击与豁免 DC 已调整。'
          )
        "
      >
        开启 1 分钟 · 附赠动作 · 余 {{ innate.current }} 次
      </button>
    </view>
    <view class="steps" v-if="!modern && card.className === '武僧' && card.level >= 2">
      <button @tap="meditated = !meditated">{{ meditated ? '✓ ' : '' }}休息期间已冥想至少 30 分钟，恢复气</button>
    </view>
    <view v-if="!modern" class="steps">
      <button v-for="step in steps" :key="step" :disabled="busy" @tap="rest(step)">
        {{ step === '回合' ? '新回合' : step }}
      </button>
    </view>
    <view v-if="active.length" class="heading">持续效果</view>
    <view v-for="effect in active" :key="effect.key" class="effect-row">
      <view class="effect-name">
        <RuleText v-if="modern" :text="effect.name" :kind="effect.name === '先天术法' ? '特性/术士' : '法术'" />
        <text v-else class="effect-link" @tap="openKeyword(findSpellKeyword(effect.name)?.key || effect.name)">{{ effect.name }}</text>
        <view class="subtle"
          >{{ effect.focus ? '专注 · ' : '' }}{{ effect.rank ? effect.rank + ' 环 · ' : ''
          }}{{ effectLabel(effect) }}</view
        >
      </view>
      <button :disabled="busy" @tap="save(expireEffect(card, effect), effect.name + '已结束')">结束</button>
      <button
        v-if="effect.next"
        :disabled="busy || !effect.next.available"
        @tap="save(effect.next.changes, effect.name + ' · 已扣动作，无需再施法。')"
      >
        后续使用 · {{ effect.next.description }}
      </button>
    </view>
    <view v-if="!modern && focus" class="effect-row">
      <input type="number" v-model="damage" maxlength="4" placeholder="实际承受的伤害" />
      <button :disabled="busy || !Number(damage) || !!dc" @tap="hurt">扣血并检查专注</button>
    </view>
    <view v-if="dc && focus" class="pending">
      <view class="heading">维持「{{ focus }}」 · 体质豁免 DC {{ dc }}</view>
      <view class="steps">
        <button v-if="con" :disabled="busy" @tap="checking = true">掷专注豁免</button>
        <button :disabled="busy" @tap="resolve(true)">已成功</button>
        <button :disabled="busy" @tap="resolve(false)">已失败</button>
      </view>
    </view>
    <view v-if="message" class="subtle">{{ message }}</view>
    <CheckDialog
      v-if="checking && dc && con"
      :key="card.updatedAt"
      :card="card"
      :row="con"
      :concentration="dc"
      @close="checking = false"
      @resolve="resolve"
    />
  </view>
</template>
<style scoped lang="scss">
.effects {
  margin: 10px 0 14px;
  padding: 12px;
  background: #f6efe2;
  border-radius: 12px;
  font-size: 14px;
  color: #48311d;
}
.steps,
.effect-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.effect-row {
  padding: 8px 0;
  border-top: 1px solid #dccfb9;
}
.heading {
  font-weight: bold;
  margin: 8px 0;
}
.effects .steps button,
.effects .effect-row button {
  border: 1px solid #d9c8ab;
  background: #fffaf0;
  color: #663918;
  font-size: 13px;
  padding: 7px 10px;
  margin: 0;
  line-height: 1.65;
  border-radius: 8px;
}
.steps button {
  flex: 1 0 auto;
}
.effect-name,
.effect-row input {
  min-width: 0;
  flex: 1;
}
.effect-row input {
  background: white;
  padding: 6px;
  border-radius: 7px;
}
.effect-link {
  text-decoration: underline dotted;
  cursor: pointer;
}
.subtle {
  font-size: 12px;
  color: #755d45;
  margin-top: 5px;
}
.pending {
  border-top: 1px solid #c7aa7c;
}
</style>
