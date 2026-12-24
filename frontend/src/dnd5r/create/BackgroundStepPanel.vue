<template>
  <view class="panel">
    <view class="panel-title">{{ page.title }}</view>
    <view class="bg-block">
      <view class="bg-block-title">阵营</view>
      <view class="background-fields">
        <view class="bg-field" :class="{ 'bg-field-filled': !!alignment }" @tap="openAlignmentSheet">
          <view class="bg-field-body">
            <view class="bg-field-label">阵营</view>
            <view v-if="alignment" class="bg-field-value"><RuleText kind="阵营" :text="alignment" /></view>
            <view v-else class="bg-field-value muted">点这里，从九宫格里挑一个</view>
          </view>
          <text class="bg-field-arrow">›</text>
        </view>
        <view class="muted bg-field-tip">{{ guide(alignment, '阵营')?.brief || '守序与混乱体现做事方式，善良与邪恶体现动机。' }}</view>
      </view>
    </view>
    <view class="bg-block">
      <view class="bg-block-title">背景</view>
      <view class="muted option-hint">以下经历可自由改写。背景决定可提升的属性、专长、两项技能和工具熟练。</view>
      <picker :range="campaigns" :value="campaignIndex" @change="setCampaign">
        <view class="bg-field">战役设定 · {{ campaigns[campaignIndex] }}<text class="bg-field-arrow">›</text></view>
      </picker>
      <input v-model="query" class="desc-input background-search" placeholder="搜索背景、专长或技能" />
      <view v-if="!books.length" class="muted">没有匹配的背景</view>
      <BookSection v-for="book in books" :key="book.id" :title="book.title" :count="book.rows.length"
        :selected="selectedCount(book.rows, h.origin)">
        <view class="bg-cards">
          <view
            v-for="item in book.rows"
            :key="item.name"
            class="bg-card"
            :class="{ 'bg-card-selected': h.origin === item.name }"
            @tap="pickBackground(item.name)"
          >
            <view class="bg-card-head">
              <view class="bg-card-name">
                {{ item.name }}
              </view>
              <view class="bg-card-actions">
                <text class="bg-card-detail" @tap.stop="details(item.name, '背景')">详情 ›</text>
                <view v-if="h.origin === item.name" class="race-check">✓</view>
              </view>
            </view>
            <view class="bg-card-desc">专长 · {{ item.feat }}　{{ item.skills.join('、') }}</view>
            <view class="bg-card-desc muted">{{ guide(item.name, '背景')?.brief }}</view>
            <view v-if="h.origin === item.name" class="bg-card-desc">
              <RuleText kind="专长" :text="item.feat" />　{{ guide(item.feat, '专长')?.brief }}
            </view>
          </view>
        </view>
      </BookSection>
      <view v-if="model.bg" class="muted option-hint">
        {{ h.origin }}可提升{{ abilities }}，获得<RuleText kind="专长" :text="model.bg.feat" />和{{ model.bg.tool }}熟练。
      </view>
    </view>
    <ChoiceGroup v-for="group in choices" :key="group.title" :group="group" />
    <!-- 描述角色 -->
    <view class="bg-block">
      <view class="bg-block-title">描述角色</view>
      <view class="desc-field">
        <text class="desc-label muted">名字</text>
        <view v-if="h.name.trim().length > 40" class="load-error">角色名最多 40 个字符</view>
        <view class="desc-name-row">
          <input
            class="desc-input"
            maxlength="40"
            :value="h.name"
            placeholder="为冒险者起个名字"
            @input="h.name = inputValue($event)"
          />
          <view class="desc-random" @tap="randomCharacterName">随机</view>
        </view>
      </view>
      <view class="desc-field">
        <text class="desc-label muted">性别</text>
        <input
          class="desc-input"
          :value="draft.gender"
          placeholder="男 / 女 / 其他"
          @input="setDraftText('gender', inputValue($event))"
        />
      </view>
      <view class="desc-field">
        <text class="desc-label muted">年龄</text>
        <view v-if="draft.age != null && (draft.age > 9999 || draft.age < 0)" class="load-error">年龄范围为 0 至 9999</view>
        <input
          class="desc-input"
          type="number"
          maxlength="4"
          :value="draft.age != null ? String(draft.age) : ''"
          placeholder="例如 25"
          @input="setDraftAge(inputValue($event))"
        />
      </view>
      <view class="desc-field">
        <text class="desc-label muted">身高</text>
        <input
          class="desc-input"
          :value="draft.height"
          placeholder="例如 5 尺 8 寸"
          @input="setDraftText('height', inputValue($event))"
        />
      </view>
      <view class="desc-field">
        <text class="desc-label muted">体重</text>
        <input
          class="desc-input"
          :value="draft.weight"
          placeholder="例如 150 磅"
          @input="setDraftText('weight', inputValue($event))"
        />
      </view>
      <view class="desc-field">
        <text class="desc-label muted">外貌</text>
        <textarea
          class="desc-textarea"
          :value="draft.appearance"
          placeholder="发色、眼睛、衣着、习惯动作…（可以留空）"
          @input="setDraftText('appearance', inputValue($event))"
        />
      </view>
      <view class="desc-field">
        <text class="desc-label muted">性格特质</text>
        <textarea
          class="desc-textarea"
          maxlength="500"
          :value="h.story"
          placeholder="一句话性格（可以留空）"
          @input="h.story = inputValue($event)"
        />
      </view>
      <view class="desc-field">
        <text class="desc-label muted">理想</text>
        <input
          class="desc-input"
          :value="draft.ideal"
          placeholder="角色相信什么（可以留空）"
          @input="setDraftText('ideal', inputValue($event))"
        />
      </view>
      <view class="desc-field">
        <text class="desc-label muted">牵绊</text>
        <input
          class="desc-input"
          :value="draft.bond"
          placeholder="放不下的人或事（可以留空）"
          @input="setDraftText('bond', inputValue($event))"
        />
      </view>
      <view class="desc-field">
        <text class="desc-label muted">缺点</text>
        <input
          class="desc-input"
          :value="draft.flaw"
          placeholder="弱点或秘密（可以留空）"
          @input="setDraftText('flaw', inputValue($event))"
        />
      </view>
    </view>

  </view>
</template>
<script setup lang="ts">
import { inputValue } from '../../utils/inputValue'
import { computed, inject, ref } from 'vue'
import BookSection from './BookSection.vue'
import ChoiceGroup from './ChoiceGroup.vue'
import RuleText from '../RuleText.vue'
import { guide } from '../guide'
import { labels } from '../rules'
import { backgroundBooks, selectedCount, details, useCreation } from './useCreation'
const { h, page, model, groups } = useCreation()
const { draft, openAlignmentSheet, randomCharacterName, setDraftText, setDraftAge } = inject<Record<string, any>>('createWizard')!
const alignment = computed(() => model.value.payload.alignmentName || '')
const choices = computed(() => groups.value.filter(g => g.title !== '阵营'))
const campaigns = ['随背景', '艾伯伦', '鸦阁魔域', '其他设定']
const campaignIndex = computed(() => Math.max(0, campaigns.indexOf(h.value.campaign)))
function setCampaign(event: { detail: { value: number | string } }) {
  const i = Number(event.detail.value)
  h.value.campaign = i ? campaigns[i] : ''
}
const query = ref('')
const books = computed(() => backgroundBooks.map(book => ({
  ...book,
  rows: book.rows.filter(item => [item.name, item.feat, ...item.skills, item.tool].join(' ').includes(query.value.trim())),
})).filter(book => book.rows.length))
const abilities = computed(() => model.value.bg?.abilities.map(k => labels[k]).join('、'))
function pickBackground(name: string) {
  if (h.value.origin === name) return
  h.value.origin = name
  h.value.bonuses.fill(0)
}
</script>
