import { rollCombatDice } from '../utils/combatRoll'
import { fifth, half } from './rules'

export const ranks = ['大失败', '失败', '常规成功', '困难成功', '极难成功', '大成功']
export const modes = ['两颗惩罚骰', '惩罚骰', '普通', '奖励骰', '两颗奖励骰']
export function success(value: number, roll: number) {
  if (roll === 1) return 5
  if (roll === 100 || (value < 50 && roll >= 96)) return 0
  return roll <= fifth(value) ? 4 : roll <= half(value) ? 3 : roll <= value ? 2 : 1
}
export function percentile(first: number, tens: number[], mode: number) {
  const candidates = [first, ...tens.map((x) => (x % 10) * 10 + (first % 10) || 100)]
  const total = mode > 0 ? Math.min(...candidates) : mode < 0 ? Math.max(...candidates) : first
  return { total, candidates }
}
export async function check(value: number, mode: number) {
  const first = await rollCombatDice('1d100')
  const tens = mode ? (await rollCombatDice(Math.abs(mode) + 'd10')).terms[0].keptRolls : []
  const { total, candidates } = percentile(first.total, tens, mode)
  const rank = success(value, total)
  return {
    rank,
    total,
    text:
      total +
      ' / ' +
      value +
      '　' +
      ranks[rank] +
      (mode ? '（' + modes[mode + 2] + ' · ' + candidates.join('、') + '）' : ''),
  }
}

// Chaosium quick-start profiles, including the simplified shotgun close range.
const brawl = '格斗（斗殴）'
const longGun = '射击（步枪/霰弹枪）'
export const weapons = [
  { name: '徒手', skill: brawl, sides: 3 },
  { name: '小棍棒', skill: brawl, sides: 6 },
  { name: '棒球棍', skill: brawl, sides: 8 },
  { name: '小刀', skill: brawl, sides: 4, impale: true },
  { name: '手枪', skill: '射击（手枪）', sides: 10, impale: true, gun: true },
  { name: '步枪', skill: longGun, sides: 6, impale: true, gun: true },
  { name: '霰弹枪', skill: longGun, sides: 6, gun: true },
]
export const responses = ['无对抗', '目标闪避', '目标反击', '我方反击']
export function meleeHit(rank: number, response: number, other: number) {
  if (rank < 2 || !response) return rank >= 2
  return response === 2 ? rank >= other : rank > other
}
export function weaponDamage(index: number, db: string, extreme: boolean, close: boolean) {
  const w = weapons[index]
  const count = w.name === '霰弹枪' ? (close ? 4 : 2) : w.name === '步枪' ? 2 : 1
  const fixed = w.name === '步枪' ? 4 : 0
  const weapon = count + 'd' + w.sides + (fixed ? '+' + fixed : '')
  const bonus = w.gun || db === '0' ? '' : db.replace('−', '-').toLowerCase()
  if (!extreme) return weapon + bonus
  const max = count * w.sides + fixed + (bonus ? Number(bonus.replace('+1d', '')) : 0)
  return String(max) + (w.impale ? '+' + weapon : '')
}
export function shooting(
  dex: number,
  feet: number | undefined,
  ready: boolean,
  multiple: boolean,
  dive: boolean,
  manual: number
) {
  const pointBlank = feet != null && feet <= fifth(dex)
  const net = Number(pointBlank) - Number(multiple) - Number(dive) + manual
  return {
    pointBlank,
    order: dex + (ready ? 50 : 0),
    close: feet != null && feet <= dex,
    net,
    mode: Math.min(2, Math.max(-2, net)),
  }
}
