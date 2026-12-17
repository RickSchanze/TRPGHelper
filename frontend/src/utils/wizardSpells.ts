import type { CharacterDetail, SheetSpell, SpellOption } from '../api/types'

export const preparedNote = '已准备'

export function isBookSpell(spell: SheetSpell): boolean {
  return spell.level > 0 && (!spell.note || spell.note === preparedNote)
}

export function isSignature(card: CharacterDetail, spell: SheetSpell): boolean {
  return card.className === '法师' && card.level >= 20 && spell.level === 3 && isBookSpell(spell)
    && !!card.sheet.featureChoices?.['signatureSpells:20']?.split('|').includes(spell.name)
}

export function isPrepared(card: CharacterDetail, spell: SheetSpell): boolean {
  return spell.note === preparedNote || isSignature(card, spell)
}

export function preparationLimit(level: number, intelligenceModifier: number): number {
  return Math.max(1, level + intelligenceModifier)
}

export function transcriptionCost(school: string | undefined, spells: SpellOption[]) {
  const hours = spells.reduce((sum, spell) => sum + spell.level * (school === spell.school + '学派' ? 1 : 2), 0)
  return { hours, gold: hours * 25 }
}
