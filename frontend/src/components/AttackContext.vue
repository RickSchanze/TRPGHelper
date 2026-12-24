<script setup lang="ts">
import { computed, ref } from 'vue'
import { coverNames, defenses, targetAC, type AttackContext } from '../utils/attackContext'
import { openKeyword } from '../stores/keywords'

const props = defineProps<{
  context: AttackContext
  busy: boolean
  ac: string
  ignoreCover: boolean
  ranged: boolean
  spell?: boolean
  type?: string
}>()
const emit = defineEmits<{ change: [context: AttackContext] }>()
const expanded = ref(false)
const adjusted = computed(() => targetAC(props.ac, props.context.cover, props.ignoreCover))
function change(patch: Partial<AttackContext>) {
  if (!props.busy) emit('change', { ...props.context, ...patch })
}
function explain() {
  const key = 'attack/cover'
  openKeyword(key, {
    key,
    title: '掩护与伤害修正',
    summary: '按攻击来源到目标之间的遮挡判定。',
    content:
      '半身掩护使护甲等级和敏捷豁免 +2，四分之三掩护使两者 +5。只取最高一档。全身掩护使目标不能被本次攻击直接指定。\n\n远程攻击时，若你身边 5 尺内有能看见你且未失能的敌人，通常具有劣势。该敌人可以不是攻击目标。\n\n按伤害类型分别结算。抗性减半向下取整，易伤翻倍，免疫归零。同时有抗性和易伤时先减半再翻倍。',
  })
}
</script>
<template>
  <view class="context">
    <button class="fold" @tap="expanded = !expanded">
      {{ expanded ? '收起' : '展开' }}战场条件 · {{ coverNames[context.cover]
      }}{{ context.defense && (!spell || type) ? ' · ' + defenses[context.defense] : ''
      }}{{ context.blessed ? ' · 祝福术 +1d4' : '' }}
    </button>
    <template v-if="expanded">
      <view class="head">目标掩护 <text @tap="explain">规则说明</text></view>
      <view class="options">
        <button
          v-for="(name, i) in coverNames"
          :key="name"
          :class="{ chosen: context.cover === i }"
          :disabled="busy"
          @tap="change({ cover: i })"
        >
          {{ name }}
        </button>
      </view>
      <view class="options">
        <button :disabled="busy" :class="{ chosen: context.blessed }" @tap="change({ blessed: !context.blessed })">
          祝福术 · 命中 +1d4
        </button>
      </view>
      <view v-if="spell && !type" class="options">
        <button
          :disabled="busy"
          :class="{ chosen: context.rangedSpell }"
          @tap="change({ rangedSpell: !context.rangedSpell })"
        >
          远程法术攻击
        </button>
      </view>
      <view v-if="ranged" class="options">
        <button :disabled="busy" :class="{ chosen: context.enemy }" @tap="change({ enemy: !context.enemy })">
          5 尺内有能看见你且未失能的敌人
        </button>
      </view>
      <template v-if="!spell || type">
        <view class="head">目标对{{ type }}伤害的防护</view>
        <view class="options">
          <button
            v-for="(name, i) in defenses"
            :key="name"
            :class="{ chosen: context.defense === i }"
            :disabled="busy"
            @tap="change({ defense: i })"
          >
            {{ name }}
          </button>
        </view>
      </template>
    </template>
    <view v-if="context.cover === 1 || context.cover === 2" class="summary">
      {{ ignoreCover ? '本次攻击忽略该掩护' : adjusted ? '含掩护的目标 AC ' + adjusted : '请填写未含掩护的目标 AC' }}
    </view>
  </view>
</template>
<style scoped lang="scss">
.context {
  margin: 12px 0;
  font-size: 13px;
  color: #714420;
}
.head {
  display: flex;
  justify-content: space-between;
  margin: 10px 0 4px;
}
.head text {
  text-decoration: underline;
}
.options {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 6px;
}
.context button {
  margin: 0;
  padding: 8px;
  line-height: 1.45;
  font-size: 13px;
  color: #6d4225;
  background: #f7efe2;
}
.context .fold {
  width: 100%;
  text-align: left;
}
.context button::after {
  border: none;
}
.context .chosen {
  background: #66422a;
  color: #fff;
}
.summary {
  margin-top: 6px;
}
</style>
