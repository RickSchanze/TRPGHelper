/** 2014《玩家手册》单职业成长表。下标 0 表示尚未取得职业等级。 */
const knownSpells: Record<string, number[]> = {
  bard: [0,4,5,6,7,8,9,10,11,12,14,15,15,16,18,19,19,20,22,22,22],
  sorcerer: [0,2,3,4,5,6,7,8,9,10,11,12,12,13,13,14,14,15,15,15,15],
  warlock: [0,2,3,4,5,6,7,8,9,10,10,11,11,12,12,13,13,14,14,15,15],
  ranger: [0,0,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11],
  thirdCaster: [0,0,0,3,4,4,4,5,6,6,7,8,8,9,10,10,11,11,11,12,13],
}

const fullCasterSlots: number[][] = [
  [], [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2],
  [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1],
]

/** 2014 版术士在 2 级获得魔力泉涌，此后术法点上限等于术士等级。 */
export function sorceryPointMaximum(level: number): number {
  return level >= 2 ? level : 0
}

export function spellSlotsForClass(classId: string, subclass: string, level: number): readonly number[] {
  if (!Number.isInteger(level) || level < 1 || level > 20) return []
  if (classId === 'warlock') {
    const rank = Math.min(5, Math.ceil(level / 2))
    return [...Array<number>(rank - 1).fill(0), level === 1 ? 1 : level >= 17 ? 4 : level >= 11 ? 3 : 2]
  }
  if (classId === 'ranger' || classId === 'paladin') return level >= 2 ? fullCasterSlots[Math.ceil(level / 2)] : []
  if (subclass === '奥法骑士' || subclass === '诡术师') {
    if (level < 3) return []
    if (level >= 19) return fullCasterSlots[7]
    if (level >= 16) return fullCasterSlots[6]
    if (level >= 13) return fullCasterSlots[5]
    if (level >= 10) return fullCasterSlots[4]
    if (level >= 7) return fullCasterSlots[3]
    return fullCasterSlots[level === 3 ? 1 : 2]
  }
  return ['bard', 'cleric', 'druid', 'sorcerer', 'wizard'].includes(classId) ? fullCasterSlots[level] : []
}

export function spellRankLabel(level: number): string {
  return `${'一二三四五六七八九'[level - 1] ?? level}环`
}

export function spellSlotCost(level: number): string {
  if (!level) return '戏法不消耗法术位'
  return '1 个' + spellRankLabel(level) + (level < 9 ? '或更高环' : '') + '法术位'
}

export function spellLevelLabel(level: number): string {
  return level === 0 ? '戏法' : spellRankLabel(level) + '法术'
}

export function spellProgression(classId: string, subclass: string, level: number, baseCantrips: number, abilityMod: number) {
  const thirdCaster = subclass === '奥法骑士' || subclass === '诡术师'
  const halfCaster = classId === 'ranger' || classId === 'paladin'
  const startsAt = thirdCaster ? 3 : halfCaster ? 2 : 1
  if (level < startsAt || (!baseCantrips && !halfCaster && !thirdCaster)) {
    return { maxLevel: 0, cantrips: 0, spells: 0 }
  }

  const maxLevel = spellSlotsForClass(classId, subclass, level).length

  const cantrips = thirdCaster
    ? (subclass === '诡术师' ? 3 : 2) + Number(level >= 10)
    : halfCaster ? 0 : baseCantrips + Number(level >= 4) + Number(level >= 10)
  const known = knownSpells[thirdCaster ? 'thirdCaster' : classId]
  let spells = known?.[level] ?? Math.max(1, (halfCaster ? Math.floor(level / 2) : level) + abilityMod)
  if (classId === 'wizard') spells = 6 + 2 * (level - 1)
  return { maxLevel, cantrips, spells }
}
