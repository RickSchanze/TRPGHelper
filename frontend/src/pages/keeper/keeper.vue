<template>
  <view class="keeper">
    <view class="bar">
      <navigator open-type="reLaunch" url="/pages/home/home" class="home">‹ 跑团手记</navigator>
      <text :class="{ error: message }">{{ message || (owner === 'guest' ? '访客 · 仅保存在本机' : '当前账号 · 仅保存在本机') }}</text>
    </view>
    <view class="title">守秘人的秘密屋</view>
    <view class="room-bar">
      <picker class="room-picker" :range="book.rooms" range-key="name" :value="book.index" @change="selectRoom">
        <view class="selected">{{ room.name }} ▾</view>
      </picker>
      <button @tap="editRoom(false)">改名</button>
      <button @tap="editRoom(true)">＋ 新团</button>
    </view>
    <view class="columns" :key="book.index">
      <view class="stack">
        <view class="tool dice">
          <view class="row"><view class="heading">暗骰</view><text class="small">仅自己可见</text></view>
          <view class="presets">
            <button v-for="die in dice" :key="die" :disabled="rolling" @tap="roll('1' + die)">{{ die }}</button>
          </view>
          <view class="row">
            <input v-model="expression" class="grow" maxlength="60" placeholder="输入骰式，如 2d6+3" @confirm="roll(expression)" />
            <button class="primary" :disabled="rolling" @tap="roll(expression)">{{ rolling ? '投掷中' : '投掷' }}</button>
          </view>
          <view v-if="rollError" class="error">{{ rollError }}</view>
          <view v-for="(record, i) in room.rolls" :key="i" class="roll">
            <text class="small">{{ record.time }}</text>
            <text class="grow">{{ record.detail }}</text><text class="total">{{ record.total }}</text>
          </view>
        </view>
        <view class="tool">
          <view class="row">
            <view class="heading">线索</view>
            <text class="small">已公开 {{ revealed }} / {{ room.clues.length }}</text>
          </view>
          <view class="row">
            <input v-model="clue" class="grow" placeholder="记录待揭示的线索" maxlength="250" @confirm="addClue" />
            <button @tap="addClue" :disabled="!clue.trim()">添加</button>
          </view>
          <view v-for="item in room.clues" :key="item.id" class="row clue">
            <button :class="{ primary: item.revealed }" @tap="item.revealed = !item.revealed">{{ item.revealed ? '已公开' : '未公开' }}</button>
            <text class="grow" selectable>{{ item.text }}</text>
            <button class="remove" aria-label="删除线索" @tap="confirmRemove('clue', item.id)">×</button>
          </view>
        </view>
      </view>
      <view class="stack">
        <view class="tool">
          <view class="row">
            <view class="heading">行动顺序</view>
            <text class="round">第 {{ room.round }} 轮</text>
          </view>
          <view class="row">
            <input v-model="actor" class="grow" placeholder="角色或 NPC 名称" maxlength="30" @confirm="addActor" />
            <button @tap="addActor" :disabled="!actor.trim()">加入</button>
          </view>
          <view v-if="!order.length" class="small hint">添加角色后，按先攻值从高到低行动。</view>
          <template v-else>
            <view class="actor labels"><text>角色</text><text>先攻</text><text>HP</text><text>SAN</text></view>
            <view v-for="person in order" :key="person.id" class="actor" :class="{ active: room.currentId === person.id }">
              <text>{{ person.name }}</text>
              <input :key="person.id + '-' + (resets[person.id] || 0)" :value="person.initiative" type="text" maxlength="4" placeholder="0" @blur="setInitiative(person, inputValue($event))" />
              <input v-model="person.hp" maxlength="8" placeholder="—" />
              <input v-model="person.san" maxlength="8" placeholder="—" />
              <button class="remove" aria-label="移除角色" @tap="confirmRemove('actor', person.id)">×</button>
            </view>
            <view class="row actions">
              <button @tap="resetTurns">重置轮次</button>
              <button class="primary" @tap="nextTurn">{{ room.currentId ? '下一位 →' : '开始行动' }}</button>
            </view>
          </template>
        </view>
        <view class="tool">
          <view class="heading">主持笔记</view>
          <textarea v-model="room.notes" :maxlength="20000" placeholder="场景、人物动机、尚未触发的事件…" />
        </view>
      </view>
    </view>
  </view>
  <!-- #ifdef H5 -->
  <IcpFooter />
  <!-- #endif -->
</template>

<script setup lang="ts">
import { inputValue } from '../../utils/inputValue'
// #ifdef H5
import IcpFooter from '../../components/IcpFooter.vue'
// #endif
import { computed, ref, watch } from 'vue'
import { useKeeper, type Participant } from '../../stores/keeper'
import { rollCombatDice } from '../../utils/combatRoll'

const { book, room, order, owner, message, addRoom, nextTurn, removeParticipant } = useKeeper()
const actor = ref('')
const clue = ref('')
const expression = ref('')
const rolling = ref(false)
const rollError = ref('')
const dice = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100']
const revealed = computed(() => room.value.clues.filter(item => item.revealed).length)

watch(room, () => {
  actor.value = ''
  clue.value = ''
  expression.value = ''
  rollError.value = ''
})

function selectRoom(event: { detail: { value: string | number } }) {
  book.value.index = Number(event.detail.value)
}

function editRoom(create: boolean) {
  uni.showModal({
    title: create ? '新建团' : '修改团名',
    confirmText: '确定',
    cancelText: '取消',
    editable: true,
    content: create ? '' : room.value.name,
    placeholderText: '输入团名',
    success(result) {
      const name = result.content?.trim()
      if (!result.confirm || !name) return
      if (book.value.rooms.some(item => item.name === name && (create || item !== room.value))) {
        uni.showToast({ title: '团名已存在', icon: 'none' })
        return
      }
      if (create) addRoom(name)
      else room.value.name = name
    },
  })
}

async function roll(value: string) {
  if (rolling.value) return
  const formula = value.trim()
  if (!formula) {
    rollError.value = '请输入骰式，或点击上方的骰子。'
    return
  }
  const target = room.value
  rolling.value = true
  rollError.value = ''
  try {
    const result = await rollCombatDice(formula)
    const time = new Date().toTimeString().slice(0, 5)
    target.rolls.unshift({ time, detail: result.detail || formula, total: result.total })
    target.rolls.splice(6)
  } catch (error) {
    if (target === room.value) rollError.value = (error as { status: number }).status === 400
      ? '骰式有误，请检查后再投。' : '暗骰请求失败，请稍后重试。'
  } finally {
    rolling.value = false
  }
}

function addClue() {
  if (!clue.value.trim()) return
  room.value.clues.push({ id: room.value.nextId++, text: clue.value.trim(), revealed: false })
  clue.value = ''
}

function addActor() {
  if (!actor.value.trim()) return
  room.value.participants.push({ id: room.value.nextId++, name: actor.value.trim(), initiative: '', hp: '', san: '' })
  actor.value = ''
}

const resets = ref<Record<number, number>>({})
function setInitiative(person: Participant, value: string) {
  if (/^-?\d+$/.test(value) || value === '') person.initiative = value
  else {
    resets.value[person.id] = (resets.value[person.id] ?? 0) + 1
    uni.showToast({ title: '先攻请填整数', icon: 'none' })
  }
}

function resetTurns() {
  room.value.round = 1
  room.value.currentId = null
}

function confirmRemove(kind: 'actor' | 'clue', id: number) {
  uni.showModal({
    confirmText: '移除',
    cancelText: '取消',
    title: kind === 'clue' ? '删除这条线索？' : '移除这位角色？',
    success({ confirm }) {
      if (!confirm) return
      if (kind === 'actor') removeParticipant(id)
      else room.value.clues = room.value.clues.filter(item => item.id !== id)
    },
  })
}
</script>

<style lang="scss" scoped>
.keeper {
  /* #ifdef H5 */
  min-height: 100vh;
  box-sizing: border-box;
  /* #endif */
  max-width: 1060px; margin: auto; padding: 24px 24px 64px;
  color: #243e37; font-size: 15px;
}
.bar, .room-bar, .row, .roll {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
}
.bar, .small { color: #6b7165; font-size: 13px; }
.home { font-size: 15px; cursor: pointer; color: #294f45; }
.title, .heading { font-family: 'Songti SC', 'SimSun', serif; font-weight: 600; }
.title { font-size: 34px; margin: 24px 0 16px; letter-spacing: 2px; }
.heading { font-size: 21px; }
.room-bar { border-bottom: 1px solid #d9d2c3; padding-bottom: 18px; margin-bottom: 22px; }
.room-picker, .grow { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.selected { cursor: pointer; font-size: 18px; font-weight: bold; white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
.columns { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: 20px; }
.stack, .tool { display: flex; flex-direction: column; min-width: 0; gap: 18px; }
.tool { background: #fffcf5; padding: 22px; border: 1px solid #e0d8c8; border-radius: 14px; gap: 14px; }
button {
  margin: 0; background: #e6ece5; padding: 0 14px; border-radius: 9px;
  color: #224638; font-size: 14px; line-height: 40px;
}
button::after { border: 0; }
button.primary, .dice { background: #1c403b; color: #fff9ea; }
button.remove { background: transparent; padding: 0; width: 28px; font-size: 21px; color: #8a6953; }
button[disabled] { opacity: .55; }
input, textarea { box-sizing: border-box; padding: 9px; background: #fffefb; border: 1px solid #d9d6c9; border-radius: 8px; height: 42px; font-size: 15px; color: #223b34; }
textarea { width: 100%; height: 190px; line-height: 1.65; }
.presets { display: grid; grid-template-columns: repeat(7, 1fr); gap: 5px; }
.presets button { padding: 0; font-size: 13px; background: #31554e; color: #f9ecd2; }
.dice .primary { background: #efcd8f; color: #18342d; }
.dice .small { color: #b6cbc2; }
.roll { border-top: 1px solid #ffffff29; padding-top: 10px; font-size: 14px; }
.total { font-size: 21px; color: #f2ca87; font-weight: 600; }
.clue button { padding: 0 8px; font-size: 13px; }
.actor { display: grid; grid-template-columns: minmax(0,1.6fr) repeat(3,minmax(0,1fr)) 28px; gap: 6px; align-items: center; overflow-wrap: anywhere; }
.actor input { text-align: center; min-width: 0; padding: 4px; width: 100%; }
.labels { text-align: center; font-size: 13px; color: #67766c; }
.labels text:first-child { text-align: left; }
.active { margin: -5px; padding: 5px; background: #f5e4bf; border-radius: 8px; font-weight: 600; }
.error { color: #a43f25; }
.dice .error { color: #ffcfb7; }
@media (max-width: 820px) {
  .keeper { padding: 16px 14px 48px; }
  .title { font-size: 27px; margin: 16px 0; }
  .columns { grid-template-columns: minmax(0,1fr); gap: 14px; }
  .stack { gap: 14px; }
  .tool { padding: 15px; }
  input, textarea { font-size: 16px; }
  .bar { font-size: 12px; }
  button { padding: 0 10px; }
}
</style>
