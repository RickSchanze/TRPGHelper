import type { CharacterSheet } from '../api/types'
import { abilityNames } from './feats'
import { attributeSourceLines } from './format'

export interface SheetNumber {
  key: string
  label: string
  display: string
  sources: string[]
}

function signed(value: number): string {
  return value >= 0 ? `+${value}` : String(value)
}

export function sheetNumbers(sheet: CharacterSheet) {
  const attributes = sheet.attributes.map(attribute => ({
    key: `attribute-${attribute.key}`,
    label: attribute.label,
    display: String(attribute.value),
    sources: attributeSourceLines(attribute.formula),
  }))
  const skills = sheet.skills.map(skill => ({
    key: `skill-${skill.name}`,
    label: skill.name,
    display: signed(skill.value),
    sources: skill.note?.trim() ? [skill.note] : [],
  }))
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
    { key: 'initiative', label: '先攻', display: signed(stats.initiative), sources: [] },
    { key: 'speed', label: '速度', display: String(stats.speed), sources: [] },
    { key: 'proficiency', label: '熟练加值', display: signed(stats.proficiencyBonus), sources: [] },
    { key: 'perception', label: '被动察觉', display: String(stats.passivePerception), sources: [] },
  ] : []
  const saves = Object.entries(stats?.savingThrows ?? {}).map(([name, value]) => ({
    key: `save-${name}`,
    label: `${abilityNames[name] ?? name}豁免`,
    display: signed(value),
    sources: [],
  }))

  return { attributes, skills, combat, saves, equipment }
}
