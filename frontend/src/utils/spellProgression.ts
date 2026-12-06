/** 2014《玩家手册》单职业成长表。下标 0 表示尚未取得职业等级。 */
const knownSpells: Record<string, number[]> = {
  bard: [0,4,5,6,7,8,9,10,11,12,14,15,15,16,18,19,19,20,22,22,22],
  sorcerer: [0,2,3,4,5,6,7,8,9,10,11,12,12,13,13,14,14,15,15,15,15],
  warlock: [0,2,3,4,5,6,7,8,9,10,10,11,11,12,12,13,13,14,14,15,15],
  ranger: [0,0,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11],
  thirdCaster: [0,0,0,3,4,4,4,5,6,6,7,8,8,9,10,10,11,11,11,12,13],
}

export function spellProgression(classId: string, subclass: string, level: number, baseCantrips: number, abilityMod: number) {
  const thirdCaster = subclass === '奥法骑士' || subclass === '诡术师'
  const halfCaster = classId === 'ranger' || classId === 'paladin'
  const startsAt = thirdCaster ? 3 : halfCaster ? 2 : 1
  if (level < startsAt || (!baseCantrips && !halfCaster && !thirdCaster)) {
    return { maxLevel: 0, cantrips: 0, spells: 0 }
  }

  const casterLevel = halfCaster ? Math.ceil(level / 2) : level
  let maxLevel = Math.min(9, Math.ceil(casterLevel / 2))
  if (thirdCaster) maxLevel = Math.floor((level + 5) / 6)
  if (classId === 'warlock') maxLevel = Math.min(5, maxLevel)

  const cantrips = thirdCaster
    ? (subclass === '诡术师' ? 3 : 2) + Number(level >= 10)
    : halfCaster ? 0 : baseCantrips + Number(level >= 4) + Number(level >= 10)
  const known = knownSpells[thirdCaster ? 'thirdCaster' : classId]
  let spells = known?.[level] ?? Math.max(1, (halfCaster ? Math.floor(level / 2) : level) + abilityMod)
  if (classId === 'wizard') spells = 6 + 2 * (level - 1)
  return { maxLevel, cantrips, spells }
}
