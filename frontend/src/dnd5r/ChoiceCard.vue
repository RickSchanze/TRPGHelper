<template>
  <view
    class="choice"
    :class="[role, { creation, simple: !brief && !meta, active: selected, illustrated: info?.imageUrl, disabled: item.disabled, wide: kind === '子职' }]"
    @tap="select"
  >
    <view class="frame" v-if="info?.imageUrl">
      <image class="portrait" lazy-load mode="aspectFit" :src="info.imageUrl" />
      <text class="mark" v-if="selected">✓ 已选</text>
    </view>
    <view class="copy">
      <view class="caption"
        ><text class="r5-name">{{ item.label || item.name }}</text
        ><view v-if="info" class="inspect" @tap.stop="inspect">详情 ›</view></view
      >
      <view v-if="meta" class="meta">{{ meta }}</view>
      <view v-if="brief" class="brief">{{ brief }}</view>
      <view v-if="item.disabled && item.hint" class="reason">{{ item.hint }}</view>
    </view>
  </view>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import type { Choice } from './books'
import { guide } from './guide'
import { openKeyword } from '../stores/keywords'
const props = defineProps<{ creation?: boolean; kind: string; item: Choice; selected: boolean; role: string }>()
const emit = defineEmits<{ (e: 'pick', name: string): void }>()
const info = computed(() => guide(props.item.name, props.kind))
const meta = computed(() => {
  const entry = info.value
  if (!entry) return ''
  if (['职业', '子职', '背景', '物种'].includes(props.kind)) return entry.meta
  return entry.key.startsWith('5R/技能/') || entry.key.startsWith('5R/法术/') ? entry.meta : ''
})
const brief = computed(() => info.value?.brief || (!props.item.disabled && props.item.hint))
function inspect() {
  if (info.value) openKeyword(info.value.key, info.value)
}
function select() {
  if (!props.item.disabled) emit('pick', props.item.name)
}
</script>
<style scoped>
.choice {
  position: relative;
  box-sizing: border-box;
  min-width: 0;
  max-width: 100%;
  border: 2rpx solid #dcccb5;
  border-radius: 16rpx;
  background: #fffaf1;
  color: #35241b;
  overflow: hidden;
  line-height: 1.45;
  cursor: pointer;
}
.choice.active {
  border-color: #8a411d;
  box-shadow: inset 0 0 0 2rpx #8a411d;
  background: #f7e5ca;
}
.frame {
  position: relative;
  background: #463629;
  overflow: hidden;
}
.frame::before {
  content: '';
  display: block;
  padding-top: 56.25%;
}
.portrait {
  display: block;
  width: 100%;
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
}
.mark {
  position: absolute;
  top: 10rpx;
  left: 10rpx;
  border-radius: 8rpx;
  background: #753718;
  color: white;
  padding: 3rpx 12rpx;
  font-size: 23rpx;
}
.copy {
  padding: 12rpx 16rpx 15rpx;
  min-width: 0;
}
.caption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8rpx;
}
.r5-name {
  font-size: 27rpx;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.illustrated .r5-name {
  font-size: 30rpx;
}
.inspect {
  color: #8a411d;
  font-size: 23rpx;
  flex-shrink: 0;
  padding: 13rpx 12rpx;
  margin: -10rpx -10rpx -10rpx 0;
}
.meta,
.brief,
.reason {
  font-size: 24rpx;
  margin-top: 5rpx;
  overflow-wrap: anywhere;
}
.meta {
  color: #8a411d;
  font-weight: 600;
}
.brief {
  color: #604d3d;
}
.disabled .portrait {
  opacity: 0.6;
}
.reason {
  color: #993c25;
}
.wide {
  display: flex;
  width: 100%;
  margin-bottom: 14rpx;
}
.wide .frame {
  width: 43%;
  flex-shrink: 0;
  align-self: center;
}
.wide .copy {
  flex: 1;
}
@media (min-width: 650px) {
  .wide .frame {
    max-width: 310px;
  }
}
@media (max-width: 600px) {
  .creation {
    min-height: 44px;
    border-radius: 12px;
  }
  .creation .copy {
    padding: 0 12px 10px;
  }
  .creation.simple .copy {
    padding: 6px 12px;
  }
  .creation.simple .caption {
    min-height: 32px;
  }
  .creation .caption {
    min-height: 44px;
  }
  .creation .r5-name {
    font-size: 16px;
    line-height: 1.4;
  }
  .creation .inspect {
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 52px;
    min-height: 44px;
    padding: 0 4px;
    margin: 0 -8px 0 0;
    font-size: 14px;
  }
  .creation .meta, .creation .brief {
    font-size: 14px;
    line-height: 1.5;
    margin-top: 0;
  }
  .creation .meta {
    margin-top: -4px;
    margin-bottom: 4px;
  }
  .creation.illustrated {
    display: grid;
    grid-template-columns: 35% minmax(0, 1fr);
    grid-template-rows: auto auto 1fr;
    column-gap: 12px;
    padding: 6px 12px 10px 10px;
  }
  .creation.illustrated .copy {
    display: contents;
  }
  .creation.illustrated .frame {
    grid-row: 1 / 3;
    align-self: center;
    border-radius: 7px;
  }
  .creation.illustrated .brief {
    grid-column: 1 / -1;
    margin-top: 6px;
  }
  .creation .mark {
    font-size: 12px;
  }
}
</style>
