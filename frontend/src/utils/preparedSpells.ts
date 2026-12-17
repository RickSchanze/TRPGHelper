import type { SheetSpell } from '../api/types'
import subclassSpells from './subclassSpells.json'

const tables: Record<string, Record<string, string[]>> = subclassSpells

export function grantedSpells(caster: string | undefined, subclass: string | null | undefined, level: number, terrain?: string): SheetSpell[] {
  const druid = caster === '德鲁伊'
  if (druid && (subclass !== '大地结社' || !terrain)) return []
  if (!druid && caster !== '牧师' && caster !== '圣武士') return []
  const key = druid ? terrain : subclass
  const cleric = caster === '牧师'
  const spells: SheetSpell[] = Object.entries(tables[key ?? ''] ?? {}).flatMap(([at, names]) =>
    Number(at) <= level ? names.map(name => ({
      name, level: Math.ceil(Number(at) / (cleric || druid ? 2 : 4)), note: druid ? '结社法术' : cleric ? '领域法术' : '誓言法术',
    })) : [])
  if (cleric && subclass === '光明领域') spells.unshift({ name: '光亮术', level: 0, note: '领域戏法' })
  return spells
}

// 沿用旧卡和游侠法表的内部名称。
export function oathDisplayName(name: string): string {
  return name === '捕获打击' ? '诱捕打击' : name
}

export function isPreparedPick(spell: SheetSpell): boolean {
  return spell.level > 0 && !spell.note
}

export function preparationHint(count: number, caster?: string | null): string {
  const formula = caster === '德鲁伊' ? '感知调整值 + 德鲁伊等级' : caster === '牧师' ? '感知调整值 + 牧师等级' : '魅力调整值 + 圣武士等级的一半向下取整'
  return `可准备 ${count} 个法术（${formula}，至少 1 个）。长休后可重新准备，每个法术每环至少花费 1 分钟。`
}
