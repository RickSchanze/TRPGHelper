import { rollCombatDice, type CombatRoll, type RollMode } from './combatRoll'

export const coverNames = ['无遮蔽', '半身 +2', '四分之三 +5', '全身掩护']
export const defenses = ['正常', '抗性', '易伤', '免疫', '抗性与易伤']
export const newContext = () => ({ cover: 0, enemy: false, rangedSpell: false, defense: 0, blessed: false })
export type AttackContext = ReturnType<typeof newContext>

export function targetAC(ac: string, cover: number, ignore = false) {
  return /^\d+$/.test(ac) ? String(Number(ac) + (ignore ? 0 : [0, 2, 5, 0][cover])) : ''
}
export function finalDamage(total: number, defense: number) {
  const n = Math.max(0, total)
  if (defense === 3) return 0
  const resisted = defense === 1 || defense === 4 ? Math.floor(n / 2) : n
  return defense === 2 || defense === 4 ? resisted * 2 : resisted
}
export function resolveMode(mode: RollMode, advantage: boolean, disadvantage: boolean): RollMode {
  const up = advantage || mode === 'advantage'
  const down = disadvantage || mode === 'disadvantage'
  return up === down ? 'normal' : up ? 'advantage' : 'disadvantage'
}

// 2014 style rerolls only weapon dice, once each. Keep the new roll even on a 1 or 2.
export async function classicGreatWeapon(result: CombatRoll, sides: number, roll = rollCombatDice) {
  const low = result.terms[0].keptRolls.filter((x) => x <= 2)
  if (!low.length) return result
  const replacement = await roll(low.length + 'd' + sides)
  const total = result.total - low.reduce((sum, n) => sum + n, 0) + replacement.total
  return {
    ...result,
    total,
    detail: result.detail + ' · 巨武器战斗重掷 ' + low.join('、') + ' → ' + replacement.terms[0].keptRolls.join('、'),
  }
}

export function classicDamage(
  base: string,
  level: number,
  race: string | undefined,
  job: string | undefined,
  melee: boolean,
  critical: boolean,
  sneak: boolean
) {
  const die = base.match(/^(\d+)d(\d+)/)
  let expression = base
  const extraDice =
    melee && critical
      ? Number(race === '半兽人') + (job === '野蛮人' && level >= 9 ? (level >= 17 ? 3 : level >= 13 ? 2 : 1) : 0)
      : 0
  if (die && extraDice) expression = expression.replace(/^\d+/, String(Number(die[1]) + extraDice))
  if (sneak) expression += '+' + Math.ceil(level / 2) * (critical ? 2 : 1) + 'd6'
  return expression
}
