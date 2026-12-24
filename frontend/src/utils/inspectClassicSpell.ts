import type { SpellOption } from '../api/types'
import { findSpellKeyword, openKeyword } from '../stores/keywords'
import { formatRuleCopy, ritualForClass, spellDescription } from './format'
import { spellLevelLabel } from './spellProgression'
import { classicSpellReference } from './classicSpellReference'
import { editionNote } from './editionNotes'

export function classicSpellMeta(spell: SpellOption, caster?: string) {
  return [
    spellLevelLabel(spell.level),
    spell.school,
    formatRuleCopy(spell.castingTime),
    spell.range,
    spell.ritual ? ritualForClass(caster) : '',
    spell.concentration ? '需要维持专注' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

export function inspectClassicSpell(spell: SpellOption, caster?: string) {
  const ref = classicSpellReference(spell)
  // Keep class-specific ritual access and edition-specific effects ahead of the generic keyword.
  const key = ref?.key || '5E/法术/' + spell.name
  openKeyword(key, {
    key,
    title: spell.ritual && caster ? caster + '法术 · ' + spell.name : spell.name,
    summary: ['5E', ref?.summary, classicSpellMeta(spell, caster)].filter(Boolean).join(' · '),
    content: [
      !ref && spell.components ? '施法成分　' + spell.components : '',
      spell.duration ? '持续时间　' + spell.duration : '',
      ref?.content || spellDescription(spell.description || findSpellKeyword(spell.name)?.content),
      editionNote(spell.name, false),
    ]
      .filter(Boolean)
      .join('\n'),
  })
}
