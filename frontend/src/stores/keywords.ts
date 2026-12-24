import { reactive } from 'vue'
import { request } from '../api/http'
import type { KeywordEntry } from '../api/types'
import { equipmentKeyword, equipmentTerms } from '../utils/dndEquipment'
import { careerChoices } from '../utils/careerChoices'
import { feats } from '../utils/feats'
import { expandSpellKeyword } from '../utils/classicSpellReference'

/**
 * 关键词词条缓存 + 弹窗栈。
 *
 * - 词条在首次显示关键词组件时加载；之后按 TTL 刷新，打开职业详情等场景会强制刷新，
 *   避免管理台刚加的词条在已经打开过的页面里查不到。
 * - 加载中 / 加载失败时，未找到的词按普通文字渲染，内置装备词条仍可点开；
 *   只有在词条已加载、且确实没有该词条时，才原样显示 [关键词]。
 * - 点击有词条的关键词会把 key 压进栈，弹窗显示栈顶；「关闭」出栈，「关闭全部」清空。
 */

interface KeywordState {
  ready: boolean
  loading: boolean
  failed: boolean
  map: Record<string, KeywordEntry>
}

export interface KeywordStackItem {
  /** 每次打开的稳定 id，用来给 v-for 当 key，保证层移动时有过渡动画 */
  id: number
  key: string
  fallback?: KeywordEntry
  sources?: string[]
}

export const keywordState = reactive<KeywordState>({
  ready: false,
  loading: false,
  failed: false,
  map: {},
})

/** 词条缓存有效期：过期后下次使用会重新拉取（不阻塞渲染） */
const TTL_MS = 60_000

/** 失败后多久允许重试 */
const RETRY_MS = 5_000

let pending: Promise<void> | null = null
let lastLoadedAt = 0
let lastAttemptAt = 0
let retryTimer: ReturnType<typeof setTimeout> | null = null

function normalizeKey(key?: string | null): string {
  return (key ?? '').trim().toLowerCase()
}

export function ensureKeywords(force = false): Promise<void> {
  const now = Date.now()

  if (pending) {
    return pending
  }

  if (!force) {
    if (keywordState.ready && now - lastLoadedAt < TTL_MS) {
      return Promise.resolve()
    }

    if (!keywordState.ready && now - lastAttemptAt < RETRY_MS) {
      return Promise.resolve()
    }
  }

  lastAttemptAt = now
  keywordState.loading = true

  pending = request<KeywordEntry[]>({ url: '/api/keywords', auth: false, silent: true })
    .then((list) => {
      const map: Record<string, KeywordEntry> = {}
      for (const item of list ?? []) {
        const key = normalizeKey(item?.key)
        if (key) {
          map[key] = expandSpellKeyword(item)
        }
      }

      keywordState.map = map
      keywordState.ready = true
      keywordState.failed = false
      lastLoadedAt = Date.now()
    })
    .catch(() => {
      keywordState.failed = true
      scheduleRetry()
    })
    .finally(() => {
      keywordState.loading = false
      pending = null
    })

  return pending
}

function scheduleRetry(): void {
  if (retryTimer) {
    return
  }

  retryTimer = setTimeout(() => {
    retryTimer = null
    void ensureKeywords(true)
  }, RETRY_MS)
}

// 已保存角色卡中的方括号可能仍使用旧译名。
const legacyKeywordNames: Record<string, string> = {
  '不屈之力': '不屈勇武',
  '人类定身术': '定身类人',
  '保护': '守护',
  '假象术': '伪装术',
  '元素': '元素生物',
  '光明冠冕': '光冕',
  '危险感知': '险境感知',
  '原初之道': '原初道途',
  '反制魅力': '反迷惑',
  '可靠天赋': '可靠才能',
  '吟游激励': '诗人激励',
  '天界': '天族',
  '奥术传统': '奥术传承',
  '奥术恢复': '奥术回想',
  '怪物': '怪兽',
  '怪物定身术': '定身怪物',
  '无上灵感': '先发激励',
  '构装': '构装生物',
  '残暴重击': '凶蛮重击',
  '法术大师': '招牌法术',
  '滑溜心智': '圆滑心智',
  '狡猾闪避': '直觉闪避（游荡者）',
  '玄秘秘法': '玄奥秘法',
  '盗贼范型': '游荡者范型',
  '盲感': '听声辨位',
  '神圣誓约': '神圣誓言',
  '精类': '妖精（宿敌）',
  '闪避': '反射闪避（游荡者）',
  '魔力泉源': '激励之源',
  '魔法秘密': '魔法奥秘',
  '黯蚀伤害': '暗蚀伤害',
}

const classicFeatures = new Map<string,KeywordEntry>()
for (const group of careerChoices) {
  for (const option of group.options ?? []) {
    if (option.description) classicFeatures.set(option.name,{key:option.name,title:option.name,summary:'5E · '+group.label,content:option.description})
  }
}
for(const f of feats) classicFeatures.set(f.name,{key:f.name,title:f.name,summary:'5E · 专长',content:f.description})
export const classicNames=()=>[...new Set([...Object.values(keywordState.map).map(k=>k.key),...classicFeatures.keys(),...equipmentTerms])]
export function findKeyword(key?: string | null): KeywordEntry | null {
  const name = normalizeKey(key)
  const stored = keywordState.map[name] ?? keywordState.map[legacyKeywordNames[name]]
  return stored ?? equipmentKeyword(key?.trim() ?? '') ?? classicFeatures.get(name) ?? null
}

export function findSpellKeyword(name: string) {
  return findKeyword(name + '（法术）') ?? findKeyword(name)
}

/* ---------------- 弹窗栈 ---------------- */

export const keywordStack = reactive<{ items: KeywordStackItem[] }>({ items: [] })

let sequence = 0

export function openKeyword(key: string, fallback?: KeywordEntry, sources?: string[]): void {
  const value = (key ?? '').trim()
  if (!value) {
    return
  }

  sequence += 1
  keywordStack.items.push({ id: sequence, key: value, fallback, sources })
}

export function closeKeyword(): void {
  keywordStack.items.pop()
}

export function closeAllKeywords(): void {
  keywordStack.items.splice(0, keywordStack.items.length)
}

export function currentKeywordKey(): string | null {
  const items = keywordStack.items
  return items.length ? items[items.length - 1].key : null
}
