import { compareNames } from '../utils/spellOrder'
import books from './books.json'
import core from './progression.json'
import base from './catalog.json'
import guideData from './guideData.json'

export { books }
export const spellList = [...core.spells, ...books.spells].map((s) => ({
  ...s,
  classes: books.artList.includes(s.name) ? [...s.classes, '奇械师'] : s.classes,
}))
export const spellsByName = new Map(spellList.map(s => [s.name, s]))
export function compareSpellNames(a: string, b: string) {
  return (spellsByName.get(b)?.level ?? -1) - (spellsByName.get(a)?.level ?? -1) || compareNames(a, b)
}
export const isRitual = (name: string) => guideData.details[name as keyof typeof guideData.details]?.[4] === true
export const firstLevelRituals = spellList.filter((s) => s.level === 1 && isRitual(s.name)).map((s) => s.name)
export const jobs = [...base.classes, books.artificer].map((c) => {
  const list = spellList.filter((s) => s.classes.includes(c.name))
  const extras = list.filter((s) => c.name === '奇械师' || 'source' in s)
  return {
    ...c,
    cantrips: [...c.cantrips, ...extras.filter((s) => !s.level && s.name !== '修复术').map((s) => s.name)],
    spells: [...c.spells, ...extras.filter((s) => s.level === 1).map((s) => s.name)],
  }
})
export const allBackgrounds = [...base.backgrounds, ...books.backgrounds]
export const allRaces = [...base.races, ...books.races]
const names: Record<string, string> = {
  ...books.books,
  DSotDQ: '龙枪 · 龙后之影',
  IDRotF: '冰风谷',
  LLK: '夸力许的失落实验室',
  'AitFR-AVT': '被遗忘国度历险',
}
export const bookTitle = (id: string) => names[id] || id
const sourceOf = (items: { source: string; name: string }[]) => new Map(items.map((x) => [x.name, x.source]))
const sources: Record<string, Map<string, string>> = {
  新增方案: sourceOf(books.plans),
  替换方案: sourceOf(books.plans),
  职业: sourceOf([books.artificer]),
  背景: sourceOf(books.backgrounds),
  物种: sourceOf(books.races),
  子职: sourceOf(books.paths),
  专长: sourceOf(books.feats),
  法术: sourceOf(books.spells),
}
export function bookOf(kind: string, name: string) {
  const category = sources[kind] ? kind : /^(专长|人类起源专长|战斗风格|黑暗赠礼)$/.test(kind) ? '专长' : '法术'
  return sources[category].get(name) || ''
}
export interface Choice {
  name: string
  label?: string
  hint?: string
  disabled?: boolean
}
export function grouped(kind: string, options: Choice[], selected: string[]) {
  const groups = new Map<string, Choice[]>()
  for (const option of options) {
    const id = bookOf(kind, option.name)
    if (!groups.has(id)) groups.set(id, [])
    groups.get(id)!.push(option)
  }
  const sections = Array.from(groups, ([id, items]) => ({
    id,
    title: bookTitle(id),
    items,
    selected: items.filter((x) => selected.includes(x.name)).length,
  }))
  if (kind === '法术') {
    sections.sort((a, b) => Number(!!a.id) - Number(!!b.id))
    for (const section of sections) section.items.sort((a, b) => compareSpellNames(a.name, b.name))
  }
  return sections
}
