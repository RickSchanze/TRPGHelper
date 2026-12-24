<template>
  <view v-if="cards.length" class="kw-mask popup-mask" :class="{ 'popup-leaving': closingStack }" @tap="handleClose">
    <view class="kw-wrap" @tap.stop>
      <view class="kw-stage">
        <view
          v-for="card in cards"
          :key="card.id"
          class="kw-card"
          :class="{ 'kw-card-back': !card.isTop }"
          :style="cardStyle(card)"
        >
          <view
            class="kw-card-inner"
            :class="{ 'popup-panel': card.isTop, 'popup-item-leaving': closingId === card.id }"
          >
            <view class="kw-head">
              <text class="kw-title">{{ card.title }}</text>
              <text v-if="card.isTop" class="kw-x" @tap.stop="handleClose">×</text>
            </view>
            <text v-if="card.summary" class="kw-summary">{{ card.summary }}</text>
            <image
              v-if="!card.key.startsWith('5R/') && card.imageUrl && !failedImages.has(card.id)"
              class="kw-image"
              :src="card.imageUrl"
              mode="widthFix"
              @error="onImageError(card.id)"
            />

            <view class="kw-body">
              <NumberSources v-if="card.sources?.length" :lines="card.sources" />
              <template v-if="card.content && card.key.startsWith('5R/')">
                <image v-if="card.imageUrl && !failedImages.has(card.id)" class="kw-image kw-portrait"
                  :src="card.imageUrl" mode="aspectFit" @error="onImageError(card.id)" />
                <slot name="revised" :content="card.content" :title="card.title" :ruleKey="card.key" />
              </template>
              <text v-else-if="card.key.startsWith('COC7/')" class="kw-content">{{card.content}}</text>
              <KeywordText v-else-if="card.content" class="kw-content" auto :skip="card.title" :text="card.content" />
              <text v-else-if="!card.sources?.length" class="kw-empty">没有找到「{{ card.key }}」的解释。</text>
            </view>

            <view v-if="card.isTop" class="kw-actions">
              <view class="kw-btn" @tap.stop="handleClose">关闭</view>
              <view class="kw-btn kw-btn-primary" @tap.stop="handleCloseAll">关闭全部</view>
            </view>
          </view>
        </view>
      </view>

      <view v-if="stackDepth > 1" class="kw-caption">点「关闭」退回上一个关键词</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref } from 'vue'
import NumberSources from '../SheetNumbers/NumberSources.vue'
import KeywordText from '../KeywordText/KeywordText.vue'
import {
  closeAllKeywords,
  closeKeyword,
  findKeyword,
  keywordStack,
} from '../../stores/keywords'
import { resolveMediaUrl } from '../../utils/media'
import { popupExitDelay } from '../../utils/popupMotion'
import { formatRuleCopy } from '../../utils/format'

/** 最多同时展示 10 层窗口，再深也只保留最近的 10 个。 */
const MAX_LAYERS = 10

const closingId = ref<number | null>(null)
const closingStack = ref(false)
const failedImages = ref<Set<number>>(new Set())
let exitTimer: ReturnType<typeof setTimeout> | undefined
onScopeDispose(() => clearTimeout(exitTimer))

function onImageError(id: number): void {
  const next = new Set(failedImages.value)
  next.add(id)
  failedImages.value = next
}

const stackDepth = computed(() => keywordStack.items.length)

interface CardView {
  id: number
  key: string
  title: string
  summary: string
  content: string
  sources?: string[]
  imageUrl: string
  /** 0 = 最前面，数字越大越靠后 */
  depth: number
  isTop: boolean
}

const cards = computed<CardView[]>(() => {
  const items = keywordStack.items.slice(-MAX_LAYERS)
  const last = items.length - 1

  return items.map((item, index) => {
    const entry = findKeyword(item.key) ?? item.fallback
    const depth = last - index

    return {
      id: item.id,
      key: item.key,
      title: entry?.title || item.key,
      summary: formatRuleCopy(entry?.summary),
      content: formatRuleCopy(entry?.content),
      sources: item.sources,
      imageUrl: resolveMediaUrl(entry?.imageUrl),
      depth,
      isTop: depth === 0,
    }
  })
})

/* 叠放偏移：桌面大一点、手机上小一点；到上限后不再移动（原地弹）。 */
const screenWidth = uni.getSystemInfoSync().windowWidth || 375
const isDesktop = screenWidth >= 900
const stepX = isDesktop ? 14 : 8
const stepY = isDesktop ? 18 : 14
const capX = isDesktop ? 70 : 24
const capY = isDesktop ? 90 : 56

function cardStyle(card: CardView): Record<string, string> {
  const offsetX = Math.min(card.depth * stepX, capX)
  const offsetY = Math.min(card.depth * stepY, capY)

  return {
    position: card.isTop ? 'relative' : 'absolute',
    top: '0',
    right: '0',
    bottom: card.isTop ? 'auto' : '0',
    left: '0',
    zIndex: String(60 - card.depth),
    opacity: card.isTop ? '1' : String(Math.max(0.42, 0.92 - card.depth * 0.05)),
    transform: `translate(${-offsetX}px, ${-offsetY}px)`,
  }
}

function finishClose(all: boolean): void {
  const top = keywordStack.items[keywordStack.items.length - 1]
  if (closingId.value !== null || !top) return

  closingId.value = top.id
  closingStack.value = all || stackDepth.value === 1
  exitTimer = setTimeout(() => {
    if (keywordStack.items[keywordStack.items.length - 1]?.id === top.id) {
      if (all) closeAllKeywords()
      else closeKeyword()
    }
    closingId.value = null
    closingStack.value = false
  }, popupExitDelay())
}

function handleClose(): void { finishClose(false) }
function handleCloseAll(): void { finishClose(true) }
</script>

<style lang="scss" scoped>
.kw-mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 999;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  padding: 20px;
  background: rgba(30, 23, 18, 0.55);
}

.kw-wrap {
  width: 100%;
  max-width: 560px;
}

.kw-stage {
  position: relative;
}

/* 每一层窗口：外框只负责定位与移动，内层负责外观与动画 */
.kw-card {
  box-sizing: border-box;
  width: 100%;
  transition: transform 0.24s cubic-bezier(0.22, 0.8, 0.3, 1), opacity 0.24s ease;
  will-change: transform, opacity;
}

.kw-card-back {
  pointer-events: none;
}

.kw-card-inner {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  max-height: 78vh;
  overflow: hidden;
  border: 1px solid #d8c6a5;
  border-radius: 18px;
  background: #fffdf8;
  box-shadow: 0 24px 60px rgba(30, 23, 18, 0.35);
}

.kw-card-back .kw-card-inner {
  height: 100%;
  box-shadow: 0 10px 26px rgba(30, 23, 18, 0.18);
}

@media (prefers-reduced-motion: reduce) {
  .kw-card { transition-duration: 1ms; }
}

.kw-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 12px;
  border-bottom: 1px solid #f0e7d9;
}

.kw-title {
  min-width: 0;
  font-size: 19px;
  font-weight: 600;
  letter-spacing: 1px;
  word-break: break-word;
}

.kw-summary {
  display: block;
  padding: 8px 20px 10px;
  border-bottom: 1px solid #f0e7d9;
  font-size: 12px;
  line-height: 1.6;
  color: #8a7a63;
  word-break: break-word;
}

.kw-x {
  padding: 0 4px;
  font-size: 24px;
  line-height: 1;
  color: #a08f79;
}

.kw-image {
  display: block;
  width: 100%;
  background: #2b211a;
}

.kw-portrait {
  width: calc(100% + 40px);
  margin: -16px -20px 16px;
  height: min(calc(56.25vw - 23px), 314px, 32vh);
}
.kw-content {
  /* 词条正文允许换行：法术词条第一行是施法数据，第二行起是效果 */
  white-space: pre-line;
}

.kw-body {
  box-sizing: border-box;
  width: 100%;
  padding: 16px 20px;
  overflow-x: hidden;
  overflow-y: auto;
}

.kw-content {
  display: block;
  box-sizing: border-box;
  width: 100%;
  font-size: 15px;
  line-height: 1.75;
  color: #4a4238;
  white-space: normal;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.kw-empty {
  font-size: 14px;
  color: #a08f79;
}

.kw-actions {
  display: flex;
  gap: 12px;
  padding: 12px 20px 18px;
}

.kw-btn {
  flex: 1;
  padding: 10px 0;
  border: 1px solid #d8c6a5;
  border-radius: 999px;
  font-size: 14px;
  color: #6b5c49;
  text-align: center;
}

.kw-btn-primary {
  border-color: #8a5a2b;
  background: #8a5a2b;
  color: #fffaf0;
}

.kw-btn:active {
  opacity: 0.85;
}

.kw-caption {
  margin-top: 14px;
  font-size: 12px;
  color: rgba(255, 250, 240, 0.85);
  text-align: center;
}

</style>
