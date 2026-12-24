type Spell = { name: string; level: number }

const pinyin = typeof Intl !== 'undefined' && typeof Intl.Collator === 'function'
  ? new Intl.Collator('zh-CN-u-co-pinyin')
  : undefined

export function compareNames(a: string, b: string) {
  return pinyin ? pinyin.compare(a, b) : a.localeCompare(b, 'zh-CN')
}

export function compareSpells(a: Spell, b: Spell) {
  return b.level - a.level || compareNames(a.name, b.name)
}

// 混合列表中，只调整有环位的条目，保留技能、装备等其他选项的位置。
export function orderSpellEntries<T>(rows: readonly T[], getSpell: (row: T) => Spell | undefined): T[] {
  const result = [...rows]
  const positions: number[] = []
  const spells: { spell: Spell; row: T }[] = []
  rows.forEach((row, index) => {
    const spell = getSpell(row)
    if (!spell) return
    positions.push(index)
    spells.push({ spell, row })
  })
  spells.sort((a, b) => compareSpells(a.spell, b.spell))
  spells.forEach(({ row }, i) => { result[positions[i]] = row })
  return result
}

// 按显示顺序分组，保留原卡中同名但来源不同的法术和原始存储顺序。
export function groupSpells<T extends Spell>(rows: readonly T[], displayName?: (name: string) => string) {
  const groups = new Map<number, T[]>()
  const sorted = [...rows].sort(displayName
    ? (a, b) => b.level - a.level || compareNames(displayName(a.name), displayName(b.name))
    : compareSpells)
  for (const spell of sorted) {
    if (!groups.has(spell.level)) groups.set(spell.level, [])
    groups.get(spell.level)!.push(spell)
  }
  return Array.from(groups, ([level, spells]) => ({ level, spells }))
}

export function spellRanks(max: number, includeCantrips = false) {
  return Array.from({ length: max + Number(includeCantrips) }, (_, i) => max - i)
}

export function sortedSpellNames(names: readonly string[], catalog: readonly Spell[]) {
  const levels = new Map(catalog.map(s => [s.name, s.level]))
  return [...names].sort((a, b) => (levels.get(b) ?? -1) - (levels.get(a) ?? -1) || compareNames(a, b))
}
