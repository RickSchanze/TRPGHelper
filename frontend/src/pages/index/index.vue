<template>
  <view class="page">
    <AppHeader current="index" />

    <view class="hero">
      <view class="hero-title">前世记忆</view>
      <view v-if="stats" class="hero-sub">卡库 · 已车 {{ stats.total }} 张<text v-if="stats.highestLevel > 0"> · DND 最高 Lv.{{ stats.highestLevel }}</text></view>
    </view>

    <view class="search">
      <input
        v-model="keyword"
        class="search-input"
        placeholder="搜角色名 / 职业 / 种族 / 简介"
        confirm-type="search"
        @confirm="search"
      />
    </view>

    <view v-if="!loading && !error && !items.length && query" class="empty">
      <view class="empty-title">没有找到匹配的角色</view>
      <button class="btn btn-plain" @tap="keyword = ''">清空搜索</button>
    </view>
    <view v-else-if="!loading && !error && !items.length" class="empty">
      <view class="empty-title">这里还空着</view>
      <view class="empty-text">点「车新卡」，先掷一组属性。</view>
    </view>

    <view class="card-list">
      <view v-for="card in items" :key="card.id" class="card" @tap="openDetail(card.id)">
        <view class="card-head">
          <KeywordText class="card-name" :text="card.name" />
          <text class="badge">{{ card.systemCode === 'coc7' ? '调查员' : 'Lv.' + card.level }}</text>
        </view>
        <view class="card-meta muted">
          <KeywordText :text="metaText(card)" />
        </view>
        <view v-if="card.summary" class="card-summary">
          <KeywordText :text="card.summary" />
        </view>
      </view>
    </view>

    <view v-if="loading" class="more muted">正在读取卡库…</view>
    <button v-else-if="error" class="more btn btn-plain" @tap="load(page + 1)">读取失败，点此重试</button>
    <button v-else-if="page * pageSize < total" class="more btn btn-plain" @tap="load(page + 1)">加载更多 · {{ items.length }} / {{ total }}</button>
    <view class="fab" @tap="openCreateWizard">＋ 车新卡</view>

    <KeywordModal />
  </view>
  <!-- #ifdef H5 -->
  <IcpFooter />
  <!-- #endif -->
</template>

<script setup lang="ts">
// #ifdef H5
import IcpFooter from '../../components/IcpFooter.vue'
// #endif
import { ref, watch, onUnmounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { getToken, request } from '../../api/http'
import type { CharacterStats, CharacterSummary, PagedResult } from '../../api/types'
import { openCreateWizard } from '../../stores/createDraft'
import AppHeader from '../../components/AppHeader/AppHeader.vue'
import KeywordText from '../../components/KeywordText/KeywordText.vue'
import KeywordModal from '../../components/KeywordModal/KeywordModal.vue'

const keyword = ref('')
const items = ref<CharacterSummary[]>([])
const stats = ref<CharacterStats | null>(null)
const loading = ref(false)

const pageSize = 24
const page = ref(0)
const total = ref(0)
const query = ref('')
const error = ref(false)
let revision = 0
let timer: ReturnType<typeof setTimeout> | undefined

function search() {
  clearTimeout(timer)
  query.value = keyword.value.trim()
  items.value = []
  page.value = 0
  total.value = 0
  void load(1)
}

watch(keyword, () => {
  clearTimeout(timer)
  timer = setTimeout(search, 300)
})
onUnmounted(() => {
  clearTimeout(timer)
  revision++
})

async function load(number: number): Promise<void> {
  const id = ++revision
  loading.value = true
  error.value = false
  try {
    const params = `keyword=${encodeURIComponent(query.value)}&page=${number}&pageSize=${pageSize}`
    const result = await request<PagedResult<CharacterSummary>>({ url: `/api/characters?${params}`, silent: true })
    if (id !== revision) return
    const seen = new Set(items.value.map(card => card.id))
    items.value.push(...result.items.filter(card => !seen.has(card.id)))
    page.value = number
    total.value = result.total
  } catch {
    if (id === revision) error.value = true
  } finally {
    if (id === revision) loading.value = false
  }
}

/** 卡片的「系统 · 职业 · 种族 · 职业 · 年龄」一行，交给关键词组件统一渲染。 */
function metaText(card: CharacterSummary): string {
  const parts = [card.systemName, card.classProgression || card.className, card.raceName, card.occupation]
    .filter((part): part is string => Boolean(part && part.trim()))
  const text = parts.join(' · ')
  return card.age != null ? `${text} · ${card.age} 岁` : text
}

function openDetail(id: string): void {
  uni.navigateTo({ url: `/pages/detail/detail?id=${id}` })
}

onShow(() => {
  if (!getToken()) {
    uni.reLaunch({ url: '/pages/login/login' })
    return
  }
  search()
  stats.value = null
  void request<CharacterStats>({ url: '/api/characters/stats', silent: true })
    .then(summary => { stats.value = summary }).catch(() => {})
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

.more { margin: 20px auto 80px; text-align: center; }
.card { overflow-wrap: anywhere; }
.fab {
  position: fixed;
  right: 40rpx;
  bottom: calc(24px + var(--window-bottom, 0px));
  /* #ifdef H5 */
  bottom: calc(48px + var(--window-bottom, 0px));
  /* #endif */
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

  .fab { display: none; }
}
</style>
