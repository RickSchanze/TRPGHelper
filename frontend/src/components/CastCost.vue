<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { CharacterDetail, SpellOption, SheetSpell } from '../api/types'
import { currentFocus, payments, planCast, saveLedger, spellFacts, type Payment } from '../utils/spellLedger'
import { editionNote } from '../utils/editionNotes'
import { companionForSpell } from '../dnd5r/companions'

const props = defineProps<{
  card: CharacterDetail
  known: SheetSpell
  spell?: SpellOption
  rank?: number
  expanded?: boolean
}>()
const emit = defineEmits<{ saved: [card: CharacterDetail] }>()
const opened = ref(props.expanded || false)
const busy = ref(false)
const combat = ref(true)
const outside = ref(false)
const maintain = ref(true)
const form = ref<number>()
const companion = computed(() => companionForSpell(props.card, props.known.name))
const selected = ref('')
const status = ref('')
const completed = ref('')
const choices = computed(() =>
  payments(props.card, props.known, props.spell).filter((p) => props.rank == null || props.rank === p.rank)
)
// 显示时高环在前，默认仍优先免费施法或最低可用环位。
const displayedChoices = computed(() => [...choices.value].sort((a, b) => b.rank - a.rank))
const facts = computed(() => spellFacts(props.card, props.known, props.spell))
const key = (p: Payment) => p.key + '|' + p.label
const payment = computed(
  () =>
    choices.value.find((p) => key(p) === selected.value) ||
    choices.value.find((p) => p.current !== 0 && !p.ritual) ||
    choices.value[0]
)
const timing = computed(() => /动作|反应/.test(facts.value?.time || '') && !payment.value?.ritual)
const focus = computed(() => currentFocus(props.card))
const replace = computed(
  () => !!focus.value && (facts.value?.focus || payment.value?.ritual || /分钟|小时/.test(facts.value?.time || ''))
)
const plan = computed(() =>
  payment.value
    ? planCast(props.card, props.known, props.spell, payment.value, {
        combat: timing.value && combat.value,
        outside: outside.value,
        maintain: maintain.value,
        form: form.value,
      })
    : undefined
)
const note = computed(() => editionNote(props.known.name, props.card.systemCode === 'dnd5r'))
watch(
  () => [props.known.name, props.rank, props.known.note].join('/'),
  () => {
    selected.value = ''
    status.value = ''
    completed.value = ''
    outside.value = false
    maintain.value = !facts.value?.duration.startsWith('立即')
    form.value = undefined
  },
  { immediate: true }
)
function resetPayment() {
  completed.value = ''
  selected.value = ''
}
async function apply() {
  if (busy.value || !plan.value || plan.value.error || completed.value) return
  const { changes, summary } = plan.value
  busy.value = true
  status.value = ''
  try {
    if (Object.keys(changes).length) emit('saved', await saveLedger(props.card, changes))
    completed.value = summary
  } catch {
    status.value = '未保存，请刷新角色卡核对剩余次数。'
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <view class="cost" v-if="facts">
    <button class="fold-cost" @tap="opened = !opened">
      {{ opened ? '收起' : '记录施法' }} · {{ completed ? '已结算' : payment?.label || '无可用施法方式' }}
      {{ opened ? '▴' : '▾' }}
    </button>
    <view v-if="opened" class="cost-body">
      <view v-if="note" class="spell-reminder">{{ note }}</view>
      <view>{{ facts.time }} · {{ facts.duration }}</view>
      <view v-if="completed" class="paid">
        已记录 · {{ completed }}
        <button @tap="resetPayment">再次施法</button>
      </view>
      <template v-else-if="payment">
        <view class="picks">
          <button
            v-for="p in displayedChoices"
            :key="key(p)"
            :disabled="busy || p.current === 0"
            :class="{ on: key(p) === key(payment) }"
            @tap="selected = key(p)"
          >
            {{ p.label }}{{ p.current != null ? ' · 余 ' + p.current : '' }}
          </button>
        </view>
        <view class="picks" v-if="timing">
          <button :disabled="busy" :class="{ on: combat }" @tap="combat = !combat">
            {{ combat ? '✓ ' : '' }}计算回合动作
          </button>
          <button
            v-if="combat && facts.time.includes('反应')"
            :disabled="busy"
            :class="{ on: outside }"
            @tap="outside = !outside"
          >
            他人回合
          </button>
        </view>
        <view v-if="companion && maintain">
          <view>同步至伙伴栏，已有同名伙伴将替换。无需再次扣费。</view>
          <view v-if="companion.forms.length > 1" class="picks">
            <button
              v-for="(f, i) in companion.forms"
              :key="f.name"
              :class="{ on: form === i }"
              :disabled="busy"
              @tap="form = i"
            >
              {{ f.name }}
            </button>
          </view>
        </view>
        <button
          v-if="facts.focus || /轮|分钟|小时|天|日|年/.test(facts.duration)"
          :disabled="busy"
          :class="{ on: maintain }"
          @tap="maintain = !maintain"
        >
          {{ maintain ? '✓ ' : '' }}记录持续效果{{ facts.focus ? '与专注' : '' }}
        </button>
        <view v-if="replace" class="alert">施法将结束「{{ focus }}」的专注及关联召唤。</view>
        <view v-if="payment.ritual">仪式按原环阶施放，不消耗法术位。请在施法结束时确认。</view>
        <view v-else-if="!payment.slot">本次施法不消耗法术位。</view>
        <view class="alert" v-if="plan?.error">{{ plan.error }}</view>
        <view v-else>本次 · {{ plan?.summary }}。掷骰不重复扣费。</view>
        <button class="commit-cast" :disabled="busy || !!plan?.error" @tap="apply">
          {{ replace ? '结束旧专注并确认施法' : '确认施法' }}
        </button>
      </template>
      <view v-else>尚未准备或缺少相应的施法资源。请核对法术来源。</view>
      <view class="alert" v-if="status">{{ status }}</view>
    </view>
  </view>
</template>
<style scoped lang="scss">
.cost {
  font-size: 13px;
  line-height: 1.65;
  color: #67543d;
  margin: 8px 0;
  white-space: normal;
  text-align: left;
}
.cost button {
  border: 1px solid #d7c4a9;
  border-radius: 8px;
  background: #fffcf4;
  color: #724624;
  line-height: 1.45;
  margin: 0;
  padding: 8px 10px;
  font-size: 13px;
}
.cost button:after {
  border: 0;
}
.cost .fold-cost {
  background: #f7efdf;
  text-align: left;
  color: #734321;
  width: 100%;
}
.cost .picks {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 8px 0;
}
.cost .on,
.cost .commit-cast {
  color: white;
  background: #704528;
  border-color: #704528;
}
.cost .commit-cast {
  margin-top: 8px;
}
.cost button[disabled] {
  opacity: 0.5;
}
.cost-body {
  padding: 10px 5px 0;
}
.alert {
  color: #883d20;
}
.paid {
  color: #235345;
}
.spell-reminder {
  color: #533b28;
  background: #f8f3e9;
  padding: 9px;
  border-left: 3px solid #c79754;
  margin: 4px 0 10px;
}
</style>
