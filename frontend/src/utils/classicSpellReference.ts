import type { SpellOption } from '../api/types'
import { bookTitle, books } from '../dnd5r/books'
import descriptions from '../dnd5r/spellDescriptions.json'

// Only original 2014-era supplements. Never infer the version from a matching Chinese title.
const legacy = new Set(['XGE', 'TCE', 'FTD', 'SCC', 'BMT', 'AAG', 'AI', 'SatO', 'IDRotF', 'LLK', 'AitFR-AVT'])
const index = new Map(books.spells.filter(s => legacy.has(s.source)).map(s => [s.name, s]))

export function classicSpellReference(spell?: Pick<SpellOption, 'name' | 'source' | 'level'>) {
  if (!spell?.source) return
  const record = index.get(spell.name)
  if (record?.level !== spell.level || record.source.toUpperCase() !== spell.source.toUpperCase()) return
  const body = descriptions[record.name as keyof typeof descriptions]
  if (!body) return
  return {
    key: ['5E', record.source, record.name].join('/'),
    title: record.name,
    summary: bookTitle(record.source),
    content: body,
  }
}
