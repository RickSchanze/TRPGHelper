import type { CharacterDetail, SheetSpell } from '../api/types'
import { classes, labels } from './rules'

export interface Track {
  name: string
  level: number
  sub: string
}
export function tracks(card: CharacterDetail): Track[] {
  const choices = card.sheet.featureChoices
  const primary = card.className || ''
  const others = classes
    .filter((c) => c.name !== primary && Number(choices['5r:level:' + c.name]) > 0)
    .map((c) => ({
      name: c.name,
      level: Number(choices['5r:level:' + c.name]),
      sub: choices['5r:sub:' + c.name] || '',
    }))
  return [
    { name: primary, level: card.level - others.reduce((n, t) => n + t.level, 0), sub: card.subclassName || '' },
    ...others,
  ]
}
export const classLevel = (card: CharacterDetail, name: string) => tracks(card).find((t) => t.name === name)?.level || 0
export const hasPath = (card: CharacterDetail, name: string) => tracks(card).some((t) => t.sub === name)
export const describe = (card: CharacterDetail) =>
  tracks(card)
    .map((t) => t.name + ' ' + t.level + '级' + (t.sub ? '（' + t.sub + '）' : ''))
    .join(' / ')
export function jobOptions(card: CharacterDetail) {
  const progress = tracks(card)
  return classes.map((c) => {
    const level = progress.find((t) => t.name === c.name)?.level || 0
    const requirements = classes.filter((x) => x.name === c.name || progress.some((t) => t.name === x.name))
    const missing = level
      ? []
      : requirements
          .filter((x) => {
            const meets = x.primary.map((k) => (card.sheet.attributes.find((a) => a.key === k)?.value || 0) >= 13)
            return !(x.name === '战士' ? meets.some(Boolean) : meets.every(Boolean))
          })
          .map((x) => x.name + '需' + x.primary.map((k) => labels[k]).join(x.name === '战士' ? '或' : '和') + '达到 13')
    return {
      name: c.name,
      label: c.name + ' ' + (level + 1) + '级',
      hint: missing.join('，') || '生命骰 d' + c.hd,
      disabled: missing.length > 0,
    }
  })
}
export function partition(card: CharacterDetail, job: string) {
  const own: SheetSpell[] = [],
    rest: SheetSpell[] = []
  const prefix = job === card.className ? '' : job + ' · '
  for (const spell of card.sheet.spells || []) {
    const note = spell.note || ''
    if (prefix ? note.startsWith(prefix) : !classes.some((c) => note.startsWith(c.name + ' · '))) {
      own.push({ ...spell, note: note.slice(prefix.length) })
    } else rest.push(spell)
  }
  return {
    own,
    combine: (spells: SheetSpell[]) => [...rest, ...spells.map((s) => ({ ...s, note: prefix + (s.note || '') }))],
  }
}
