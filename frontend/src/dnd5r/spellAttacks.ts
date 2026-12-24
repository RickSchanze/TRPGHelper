import type { CharacterDetail } from '../api/types'
import { classLevel, partition } from './multiclass'
import { sharedSlots, slots } from './combat'

// One attack roll per beam. Secondary saves and subsequent turns are separate effects.
type Formula = {
  rank: number
  dice: number
  sides: number
  type: string
  range: number
  melee?: boolean
  addMod?: boolean
  perRank?: number
  fromEffect?: boolean
  scaling?: 'beams' | 'fixed'
  note?: string
}
export const spellAttacks: Record<string, Formula> = {
  颤栗之触: { rank: 0, dice: 1, sides: 10, type: '暗蚀', range: 5, melee: true },
  魔能爆: { rank: 0, dice: 1, sides: 10, type: '力场', range: 120, scaling: 'beams' },
  火焰箭: { rank: 0, dice: 1, sides: 10, type: '火焰', range: 120 },
  毒气喷涌: { rank: 0, dice: 1, sides: 12, type: '毒素', range: 30 },
  燃火术: { rank: 0, dice: 1, sides: 8, type: '火焰', range: 60 },
  冷冻射线: { rank: 0, dice: 1, sides: 8, type: '寒冷', range: 60 },
  电爪: { rank: 0, dice: 1, sides: 8, type: '闪电', range: 5, melee: true },
  点点星芒: { rank: 0, dice: 1, sides: 8, type: '光耀', range: 60 },
  荆棘之鞭: { rank: 0, dice: 1, sides: 6, type: '穿刺', range: 30, melee: true },
  原初蛮击: { rank: 0, dice: 1, sides: 10, type: '强酸', range: 5, melee: true },
  魔石术: {
    rank: 0,
    dice: 1,
    sides: 6,
    type: '钝击',
    range: 60,
    addMod: true,
    scaling: 'fixed',
    note: '按本人徒手投掷计算。',
  },
  光导箭: { rank: 1, dice: 4, sides: 6, type: '光耀', range: 120 },
  致病射线: { rank: 1, dice: 2, sides: 8, type: '毒素', range: 60 },
  巫术箭: {
    rank: 1,
    dice: 2,
    sides: 12,
    type: '闪电',
    range: 60,
    note: '仅计算首次命中。后续回合的附赠动作另造成 1d12 闪电伤害。',
  },
  咒火闪焰: { rank: 1, dice: 2, sides: 10, type: '光耀', range: 60, scaling: 'beams' },
  冰刃: { rank: 1, dice: 1, sides: 10, type: '穿刺', range: 60, scaling: 'fixed' },
  灼热射线: { rank: 2, dice: 2, sides: 6, type: '火焰', range: 120, scaling: 'beams' },
  火焰刀: { rank: 2, dice: 3, sides: 6, type: '火焰', range: 5, melee: true, addMod: true },
  吸血鬼之触: {
    rank: 3,
    dice: 3,
    sides: 6,
    type: '暗蚀',
    range: 5,
    melee: true,
    note: '恢复实际造成暗蚀伤害的一半，向下取整。',
  },
  风暴法球: {
    rank: 4,
    dice: 4,
    sides: 6,
    type: '闪电',
    range: 60,
    fromEffect: true,
    note: '从球心量起，目标在球内时可选优势。',
  },
  钢风斩: {
    rank: 5,
    dice: 6,
    sides: 10,
    type: '力场',
    range: 30,
    melee: true,
    scaling: 'fixed',
    note: '最多选择五个可见生物，逐一攻击。',
  },
  毕格比之手: {
    rank: 5,
    dice: 5,
    sides: 8,
    type: '力场',
    range: 5,
    melee: true,
    perRank: 2,
    note: '金刚拳，距离从手的位置量起。',
  },
  光墙术: {
    rank: 5,
    dice: 4,
    sides: 8,
    type: '光耀',
    range: 60,
    fromEffect: true,
    note: '从墙壁量起，无论命中与否，墙均缩短 10 尺。',
  },
  魔邓肯之剑: {
    rank: 7,
    dice: 4,
    sides: 12,
    type: '力场',
    range: 5,
    melee: true,
    addMod: true,
    scaling: 'fixed',
    note: '从剑刃量起。',
  },
  众星冠冕: {
    rank: 7,
    dice: 4,
    sides: 12,
    type: '光耀',
    range: 120,
    fromEffect: true,
    scaling: 'fixed',
    note: '每次射击消耗一个光点，无论是否命中。',
  },
  密斯特拉圣星: {
    rank: 8,
    dice: 4,
    sides: 10,
    type: '力场',
    range: 120,
    fromEffect: true,
    addMod: true,
    scaling: 'fixed',
  },
  灾厄之刃: {
    rank: 9,
    dice: 10,
    sides: 6,
    type: '力场',
    range: 5,
    melee: true,
    note: '以裂隙为起点，分两次掷攻击。自然 18–20 重击。',
  },
  灵体武器: {
    rank: 2,
    dice: 1,
    sides: 8,
    type: '力场',
    range: 5,
    melee: true,
    addMod: true,
    note: '距离从灵体武器的位置量起。',
  },
}
export function knownAttacks(card: CharacterDetail, job: string) {
  return partition(card, job).own.filter(
    (s) =>
      Object.prototype.hasOwnProperty.call(spellAttacks, s.name) &&
      ['职业', '已准备', '子职', '书之魔契', '职业戏法', '额外戏法', '始终准备', '法术精通', '招牌法术'].includes(
        s.note || ''
      )
  )
}
export function availableRanks(card: CharacterDetail, name: string) {
  const rank = spellAttacks[name]?.rank
  if (!rank) return []
  const pact = slots('pact', classLevel(card, '魔契师'))
  const shared = sharedSlots(card)
  return Array.from({ length: 9 }, (_, i) => i + 1).filter((n) => n >= rank && (shared[n - 1] || pact[n - 1]))
}
export function spellStrike(name: string, level: number, rank?: number) {
  const s = spellAttacks[name]
  const tier = 1 + Number(level >= 5) + Number(level >= 11) + Number(level >= 17)
  const up = s.rank ? Math.max(0, Math.min(rank || s.rank, 9) - s.rank) : tier - 1
  const dice = s.dice + (s.scaling ? 0 : up * (s.perRank ?? 1))
  const beams = s.scaling === 'beams' ? up + (name === '灼热射线' ? 3 : 1) : 1
  const note =
    name === '冰刃'
      ? '无论命中与否，另做敏捷豁免，失败受 ' + (2 + up) + 'd6 寒冷伤害。'
      : beams > 1
        ? '共 ' + beams + ' 道，逐道掷命中和伤害。这里结算一道。'
        : s.note
  return { ...s, name, dice, beams, note, expression: dice + 'd' + s.sides }
}
