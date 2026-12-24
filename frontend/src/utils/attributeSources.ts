import type { CharacterDetail, SheetAttribute } from '../api/types'
import { abilityNames, feats, readFeats } from './feats'
import { attributeSourceLines } from './format'
import { part, total, type StatSource } from './statSources'

export function levelSource(job: string, level: string, name: string) {
  const at = /^\d/.test(level) && job ? job + ' ' + level : level
  return at + ' · ' + name
}

// Before the source was saved with each increase, 5R recorded the chosen stat
// separately. The level suffix includes the class for a multiclass selection.
function revisedIncreases(card: CharacterDetail, attribute: SheetAttribute) {
  const choices = card.sheet.featureChoices
  const result: string[] = []
  for (const [key, stat] of Object.entries(choices)) {
    const match = /^(专长属性|第一点|第二点) · (.+)$/.exec(key)
    if (!match || ![attribute.key, attribute.label, abilityNames[attribute.key]].includes(stat)) continue
    const [, kind, level] = match
    if (choices['专长属性上限 · ' + level]) continue
    const feat = choices['专长 · ' + level]
    const name = feat ? '专长「' + feat + '」' : '专长（名称未记录）'
    const source = kind === '专长属性' ? name : '属性值提升（' + kind + '）'
    result.push(levelSource(card.className || '', level, source))
  }
  if (Object.keys(choices).some(key => key.startsWith('5r:level:'))) return result
  if (card.level === 20 && card.className === '武僧' && ['DEX', 'WIS'].includes(attribute.key))
    result.push('武僧 20级 · 天人合一')
  if (card.level === 20 && card.className === '野蛮人' && ['STR', 'CON'].includes(attribute.key))
    result.push('野蛮人 20级 · 原初斗士')
  return result
}

function classicIncreases(card: CharacterDetail, attribute: SheetAttribute) {
  return Object.entries(card.sheet.featureChoices).flatMap(([key, value]) => {
    if (!/^feat:\d+$/.test(key)) return []
    const pick = readFeats({ [key]: value })[0]
    if (!pick?.choices.ability?.includes(attribute.key)) return []
    const feat = feats.find(f => f.id === pick.id)
    return feat ? [{ name: feat.name, label: levelSource(card.className || '', key.slice(5) + '级', '专长「' + feat.name + '」') }] : []
  })
}

export function attributeParts(card: CharacterDetail, attribute: SheetAttribute): StatSource[] {
  const lines = attributeSourceLines(attribute.formula)
  const revised = card.systemCode === 'dnd5r'
  const classic = card.systemCode === 'dnd5e'
  const bg = card.sheet.backgroundName || card.sheet.background
  const background = bg ? '背景「' + bg + '」' : '背景加值（名称未记录）'
  const race = card.raceName ? '种族「' + card.raceName + '」' : '种族加值'
  const increases = revised ? revisedIncreases(card, attribute) : []
  const classicFeats = classic ? classicIncreases(card, attribute) : []
  const parts: StatSource[] = []
  const startsWithBonus = /^\+/.test(lines[0])
  const backgroundIndex = startsWithBonus ? 0 : 1
  for (const [i, line] of lines.entries()) {
    const match = /^(?:(.+) )?([+-]?\d+)$/.exec(line)
    if (!match) continue
    const value = Number(match[2])
    const base = i === 0 && !startsWithBonus
    if (!base && !value) continue
    let label = match[1]
    if (base) label ||= '初始'
    else if (revised) {
      if (i === backgroundIndex && (!label || label === '背景' || label === bg + '背景')) label = background
      else if (!label) label = increases.shift() || '升级加值（选择未记录）'
    } else if (classic) {
      const feat = classicFeats.find(f => f.name === label)
      if (feat) label = feat.label
      else if (label === '种族' || (label && label === card.raceName)) label = race
      else if (label === '自选') label = race + '自选'
      else if (label && label === card.subraceName) label = '亚种「' + label + '」'
      else if (!label && value === 1 && classicFeats.length === 1 && i === lines.length - 1) label = classicFeats[0].label
    }
    parts.push(part(label || '属性加值（来源未记录）', value, base))
  }
  if (!parts.some(p => p.base)) {
    const method = startsWithBonus ? '初始值（按总值反推）' : lines[0] || '角色卡记录'
    parts.unshift(part(method, attribute.value - total(parts), true))
  }
  return parts
}
