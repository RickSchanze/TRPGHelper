import { request } from '../api/http'

export interface CombatRoll {
  total: number
  detail: string
  terms: { keptRolls: number[] }[]
}

export const rollModes = [
  { key: 'normal', name: '普通', dice: '1d20' },
  { key: 'advantage', name: '优势', dice: '2d20kh1' },
  { key: 'disadvantage', name: '劣势', dice: '2d20kl1' },
] as const

export type RollMode = typeof rollModes[number]['key']

export function rollCombatDice(expression: string): Promise<CombatRoll> {
  return request<CombatRoll>({
    url: '/api/generator/roll', method: 'POST', data: { expression }, auth: false, silent: true,
  })
}

export function signedBonus(value: number): string {
  return value >= 0 ? `+${value}` : String(value)
}

export function attackOutcome(roll: CombatRoll | undefined, ac: string, criticalFrom = 20) {
  const natural = roll?.terms[0]?.keptRolls[0]
  const critical = natural !== undefined && natural >= criticalFrom
  const target = /^\d+$/.test(ac) ? Number(ac) : undefined
  const miss = Boolean(roll && (natural === 1 || (!critical && target !== undefined && roll.total < target)))
  const label = critical ? `自然 ${natural} · 重击` : miss ? '未命中' : target === undefined ? '与目标 AC 比较' : '命中'
  return { critical, miss, label }
}
