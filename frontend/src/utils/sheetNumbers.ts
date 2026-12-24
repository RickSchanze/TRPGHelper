import type { CharacterSheet } from '../api/types'
import { abilityNames } from './feats'
import { attributeSourceLines } from './format'

export interface SheetNumber {
  key: string
  label: string
  display: string
  sources: string[]
  caption?: string
  bonus?: number
}

function signed(value: number): string {
  return value >= 0 ? `+${value}` : String(value)
}

export function sheetNumbers(sheet: CharacterSheet, jack = 0, skillKeys: Record<string, string> = {}, classic = false) {
  const attributes = sheet.attributes.map(attribute => ({
    key: `attribute-${attribute.key}`,
    label: attribute.label,
    display: String(attribute.value),
    caption: signed(Math.floor((attribute.value - 10) / 2)),
    bonus: Math.floor((attribute.value - 10) / 2) + jack,
    sources: attributeSourceLines(attribute.formula),
  }))
  const byKey = new Map(sheet.attributes.map(a => [a.key, Math.floor((a.value - 10) / 2)]))
  const skills = sheet.skills.map(skill => {
    const ability = skillKeys[skill.name === '说服' ? '游说' : skill.name]
    const modifier = byKey.get(ability)
    const sources = modifier == null ? [] : [abilityNames[ability] + '调整值 ' + signed(modifier)]
    const note = skill.note?.trim()
    if (note) sources.push(note)
    if (modifier != null && skill.value !== modifier) sources.push('技能加值合计 ' + signed(skill.value - modifier))
    return {
      key: 'skill-' + skill.name, label: skill.name, display: signed(skill.value), bonus: skill.value, sources,
    }
  })
  // Keep untrained entries display-only. Advancement treats saved skills as acquired proficiencies.
  const otherSkills = Object.entries(skillKeys).flatMap(([name, ability]) => {
    const label = classic && name === '游说' ? '说服' : name
    const modifier = byKey.get(ability)
    if (modifier == null || skills.some(s => s.label === label || s.label === name)) return []
    const sources = [abilityNames[ability] + '调整值 ' + signed(modifier), jack ? '万事通 ' + signed(jack) : '未熟练']
    return [{ key: 'skill-' + label, label, display: signed(modifier + jack), bonus: modifier + jack, sources }]
  })
  const equipment = sheet.equipment.map((item, index) => ({
    key: `equipment-${index}`,
    label: item.name,
    display: `×${item.quantity}`,
    sources: item.note?.trim() ? [item.note] : [],
  }))

  const stats = sheet.combat
  const combat: SheetNumber[] = stats && stats.hitPoints > 0 ? [
    { key: 'hp', label: '生命上限', display: String(stats.hitPoints), sources: [] },
    { key: 'ac', label: 'AC', display: String(stats.armorClass), sources: [] },
    { key: 'initiative', label: '先攻', display: signed(stats.initiative), bonus: stats.initiative, sources: [] },
    { key: 'speed', label: '速度', display: String(stats.speed), sources: [] },
    { key: 'proficiency', label: '熟练加值', display: signed(stats.proficiencyBonus), sources: [] },
    { key: 'perception', label: '被动察觉', display: String(stats.passivePerception), sources: [] },
  ] : []
  const stored = stats?.savingThrows ?? {}
  const saves: SheetNumber[] = sheet.attributes.filter(a => abilityNames[a.key]).map(a => {
    const label = abilityNames[a.key]
    const recorded = stored[label] ?? stored[a.key]
    const value = recorded ?? Math.floor((a.value - 10) / 2)
    return {
      key: 'save-' + a.key, label: label + '豁免', display: signed(value), bonus: value,
      caption: recorded != null ? '熟练' : '', sources: [label + '调整值' + (recorded != null ? ' + 熟练加值' : '')],
    }
  })
  for (const [name, value] of Object.entries(stored)) {
    const label = (abilityNames[name] ?? name) + '豁免'
    if (!saves.some(s => s.label === label)) saves.push({ key: 'save-' + name, label, display: signed(value), bonus: value, sources: [] })
  }

  return { attributes, skills, otherSkills, combat, saves, equipment }
}
