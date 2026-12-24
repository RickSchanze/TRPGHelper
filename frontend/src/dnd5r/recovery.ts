import { orderSpellEntries } from '../utils/spellOrder'
import type { CharacterDetail } from '../api/types'
import { classLevel, hasPath } from './multiclass'
import { slots as slotTable, modifier, type Pool, type State } from './combat'

export interface RecoveryAction {
  label: string
  changes: State
}
// Optional features are never spent by the ordinary rest buttons.
export function recoveryActions(card: CharacterDetail, rows: Pool[]): RecoveryAction[] {
  const actions: RecoveryAction[] = []
  const find = (key: string) => rows.find((x) => x.key === key)
  const left = (key: string) => find(key)?.current ?? 0
  const missing = (key: string) => (find(key)?.max ?? 0) - left(key)
  function trade(label: string, source: string, cost: number, target: string, gain: number) {
    if (left(source) < cost || !missing(target)) return
    const amount = Math.min(missing(target), gain)
    actions.push({
      label: label + '　+' + amount + ' ' + find(target)!.label,
      changes: { [source]: left(source) - cost, [target]: left(target) + amount },
    })
  }
  const level = (name: string) => classLevel(card, name)
  trade('秘法回流 · 1 分钟', 'cunning', 1, 'pact', level('魔契师') === 20 ? 4 : Math.ceil((find('pact')?.max || 0) / 2))
  trade('术法复苏 · 短休', 'restore', 1, 'sorcery', Math.floor(level('术士') / 2))
  trade('持久狂暴 · 先攻', 'persistent', 1, 'rage', 6)
  if (left('wild-slot') && left('wild'))
    actions.push({
      label: '荒野复苏　消耗 1 次荒野形态恢复一环位',
      changes: { wild: left('wild') - 1, 'wild-slot': 0, extra1: left('extra1') + 1 },
    })
  if (level('术士') >= 7 && !left('innate')) trade('术法化身 · 2 术法点', 'sorcery', 2, 'innate', 1)
  if (left('archdruid')) {
    for (let n = 1; n <= left('wild'); n++) {
      const key = 'extra' + n * 2
      if (find(key))
        actions.push({
          label: '大德鲁伊 · 消耗 ' + n + ' 次荒野形态获得 ' + find(key)!.label,
          changes: { archdruid: 0, wild: left('wild') - n, [key]: left(key) + 1 },
        })
    }
  }
  const slots = rows.filter((x) => (/^(slot|extra)\d$/.test(x.key) || x.key === 'pact') && x.current)
  for (const slot of slots) {
    const rank =
      slot.key === 'pact' ? slotTable('pact', level('魔契师')).findIndex((n) => n > 0) + 1 : Number(slot.key.at(-1))
    const spend = '消耗 1 个' + slot.label
    if (level('吟游诗人') >= 5) trade(spend, slot.key, 1, 'bard', 1)
    if (level('德鲁伊') >= 5 && !left('wild')) trade(spend, slot.key, 1, 'wild', 1)
    trade(spend, slot.key, 1, 'sorcery', rank)
    if (rank >= 2) trade(spend, slot.key, 1, 'sub-月光飞步', 1)
  }
  ;[2, 3, 5, 6, 7].forEach((cost, i) => {
    if ([2, 3, 5, 7, 9][i] <= level('术士')) trade('消耗 ' + cost + ' 术法点', 'sorcery', cost, 'extra' + (i + 1), 1)
  })
  if (hasPath(card, '天界宗主') && level('魔契师') >= 10) {
    const amount = level('魔契师') + modifier(card, 'CHA')
    if (amount > left('temp'))
      actions.push({ label: '休息后 · 天界韧性　临时生命 ' + amount, changes: { temp: amount } })
  }
  const channel = find('channel:牧师') ? 'channel:牧师' : 'channel'
  if (hasPath(card, '生命领域') && left(channel) && left('hp') < Math.floor(find('hp')!.max / 2)) {
    const gain = Math.min(5 * level('牧师'), Math.floor(find('hp')!.max / 2) - left('hp'))
    actions.push({
      label: '维持生命 · 自疗 +' + gain,
      changes: { [channel]: left(channel) - 1, hp: left('hp') + gain, 'death-ok': 0, 'death-fail': 0 },
    })
  }
  const ranks = new Map(rows.filter(row => row.spell).map(row => [row.key, row.spell!]))
  return orderSpellEntries(actions, action => {
    for (const key of Object.keys(action.changes)) {
      const spell = ranks.get(key)
      if (spell) return spell
    }
  })
}

export function startCombat(card: CharacterDetail, rows: Pool[]): State {
  const changes: State = {}
  const level = (name: string) => classLevel(card, name)
  for (const r of rows) {
    if (r.recovery === '回合' || r.key === 'trigger:法术过载') changes[r.key] = r.max
    if (r.key === 'bard' && level('吟游诗人') >= 18) changes.bard = Math.min(r.max, Math.max(r.current, 2))
    if (r.key === 'ki' && level('武僧') >= 15) changes.ki = Math.max(r.current, 4)
    if (r.key === 'wild' && level('德鲁伊') >= 20) changes.wild = Math.max(r.current, 1)
    if (r.key === 'inspiration' && hasPath(card, '勇士') && level('战士') >= 10) changes.inspiration = 1
  }
  return changes
}

// Short-rest spell recovery has a shared rank budget. Pact slots do not qualify.
export function recoverSlots(rows: Pool[], source: string, picks: State, budget: number): State | null {
  if (!['arcane', 'sub-自然恢复'].includes(source) || !rows.some((x) => x.key === source && x.current)) return null
  let spent = 0
  const changes: State = { [source]: 0 }
  const song = rows.find((x) => x.key === 'sub-剑歌')
  if (source === 'arcane' && song && song.current < song.max) changes[song.key] = song.current + 1
  for (const [key, n] of Object.entries(picks)) {
    const slot = rows.find((r) => r.key === key)
    if (!slot || !/^slot[1-5]$/.test(key) || !Number.isInteger(n) || n < 0 || slot.current + n > slot.max) return null
    spent += Number(key.slice(4)) * n
    changes[key] = slot.current + n
  }
  return spent > 0 && spent <= budget ? changes : null
}
