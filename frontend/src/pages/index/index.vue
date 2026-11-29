<template>
  <view class="page">
    <AppHeader current="index" />

    <view class="hero">
      <view class="hero-title">卡库</view>
      <view class="hero-sub">已车 {{ stats?.total ?? 0 }} 张 · 最高 Lv.{{ stats?.highestLevel ?? 0 }}</view>
    </view>

    <view class="search">
      <input
        v-model="keyword"
        class="search-input"
        placeholder="搜角色名 / 职业 / 简介"
        confirm-type="search"
        @confirm="load"
      />
    </view>

    <view v-if="!loading && items.length === 0" class="empty">
      <view class="empty-title">这里还空着</view>
      <view class="empty-text">点右下角「车新卡」，先掷一组属性。</view>
    </view>

    <view class="card-list">
      <view v-for="card in items" :key="card.id" class="card" @tap="openDetail(card.id)">
        <view class="card-head">
          <KeywordText class="card-name" :text="card.name" />
          <text class="badge">Lv.{{ card.level }}</text>
        </view>
        <view class="card-meta muted">
          <KeywordText :text="metaText(card)" />
        </view>
        <view v-if="card.summary" class="card-summary">
          <KeywordText :text="card.summary" />
        </view>
      </view>
    </view>

    <view class="fab" @tap="goCreate">＋ 车新卡</view>

    <KeywordModal />
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { getToken, request } from '../../api/http'
import type { CharacterStats, CharacterSummary, PagedResult } from '../../api/types'
import { clearDraft } from '../../stores/createDraft'
import AppHeader from '../../components/AppHeader/AppHeader.vue'
import KeywordText from '../../components/KeywordText/KeywordText.vue'
import KeywordModal from '../../components/KeywordModal/KeywordModal.vue'

const keyword = ref('')
const items = ref<CharacterSummary[]>([])
const stats = ref<CharacterStats | null>(null)
const loading = ref(false)

async function load(): Promise<void> {
  if (!getToken()) {
    uni.reLaunch({ url: '/pages/login/login' })
    return
  }

  loading.value = true
  try {
    const query = `keyword=${encodeURIComponent(keyword.value.trim())}&pageSize=100`
    const [page, summary] = await Promise.all([
      request<PagedResult<CharacterSummary>>({ url: `/api/characters?${query}` }),
      request<CharacterStats>({ url: '/api/characters/stats', silent: true }),
    ])
    items.value = page.items
    stats.value = summary
  } catch {
    // 错误提示已统一处理
  } finally {
    loading.value = false
  }
}

/** 卡片的「系统 · 职业 · 种族 · 职业 · 年龄」一行，交给关键词组件统一渲染。 */
function metaText(card: CharacterSummary): string {
  const parts = [card.systemName, card.className, card.raceName, card.occupation]
    .filter((part): part is string => Boolean(part && part.trim()))
  const text = parts.join(' · ')
  return card.age ? `${text} · ${card.age} 岁` : text
}

function openDetail(id: string): void {
  uni.navigateTo({ url: `/pages/detail/detail?id=${id}` })
}

function goCreate(): void {
  // 点「车新卡」= 开一次新的车卡会话：清掉上一次的草稿，避免带着上次的职业/子职进来
  clearDraft()
  uni.navigateTo({ url: '/pages/create/create' })
}

onShow(() => {
  void load()
})
</script>

<style lang="scss" scoped>
.hero {
  margin-bottom: 28rpx;
}

.hero-title {
  font-size: 48rpx;
  font-weight: 600;
  letter-spacing: 2rpx;
}

.hero-sub {
  margin-top: 8rpx;
  font-size: 24rpx;
  color: $trpg-muted;
}

.search {
  margin-bottom: 20rpx;
}

.search-input {
  height: 80rpx;
  padding: 0 24rpx;
  border-radius: 16rpx;
  border: 2rpx solid $trpg-line;
  background: #fffdf8;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.card-name {
  font-size: 34rpx;
  font-weight: 600;
}

.card-meta {
  margin-top: 6rpx;
  font-size: 24rpx;
}

.card-summary {
  margin-top: 14rpx;
  font-size: 26rpx;
  color: #4a4238;
}

.card-foot {
  margin-top: 16rpx;
  font-size: 22rpx;
}

.empty {
  padding: 120rpx 0;
  text-align: center;
}

.empty-title {
  font-size: 34rpx;
  margin-bottom: 12rpx;
}

.empty-text {
  font-size: 24rpx;
  color: $trpg-muted;
}

.fab {
  position: fixed;
  right: 40rpx;
  bottom: 64rpx;
  padding: 22rpx 40rpx;
  border-radius: 999rpx;
  background: $trpg-accent-deep;
  color: #fffaf0;
  font-size: 28rpx;
  box-shadow: 0 12rpx 32rpx rgba(91, 70, 54, 0.28);
}

.fab:active {
  opacity: 0.88;
}

@media (min-width: 900px) {
  .hero {
    margin-bottom: 24px;
  }

  .hero-title {
    font-size: 36px;
    letter-spacing: 1px;
  }

  .hero-sub {
    font-size: 14px;
    margin-top: 8px;
  }

  .search {
    margin-bottom: 18px;
    max-width: 520px;
  }

  .search-input {
    height: 44px;
    font-size: 14px;
    border-radius: 10px;
    border-width: 1px;
    padding: 0 16px;
  }


  .card-list {
    display: grid;
    /* PC 上最多两张一行 */
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px;
  }

  .card-list .card {
    margin-bottom: 0;
  }

  .card-name {
    font-size: 18px;
  }

  .card-meta {
    font-size: 13px;
  }

  .card-summary {
    font-size: 14px;
  }

  .card-foot {
    font-size: 12px;
  }

  .empty {
    padding: 80px 0;
  }

  .empty-title {
    font-size: 20px;
  }

  .empty-text {
    font-size: 14px;
  }

  .fab {
    right: max(40px, calc((100vw - 1100px) / 2 + 40px));
    bottom: 40px;
    padding: 12px 22px;
    font-size: 14px;
    box-shadow: 0 10px 24px rgba(91, 70, 54, 0.22);
  }
}
</style>
