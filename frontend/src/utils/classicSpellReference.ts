import type { KeywordEntry, SpellOption } from '../api/types'
import { spellSlotCost } from './spellProgression'
import { orderSpellEntries } from './spellOrder'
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

// 5E 基础法术和扩展法术的词条头格式不同。仅重排法术，其他搜索结果保留原位置。
export function orderClassicTerms(entries: KeywordEntry[]) {
  return orderSpellEntries(entries, entry => {
    const rank = /^(?:5E · [\w-]+ · )?(戏法|[1-9] 环)(?:｜| · )/.exec(entry.content || '')?.[1]
    return rank ? { name: entry.title || entry.key, level: parseInt(rank) || 0 } : undefined
  })
}

// Match only the generated base or supplement spell header.
// Other entries (including class abilities with the same name) stay intact.
export function expandSpellKeyword(item: KeywordEntry) {
  const header = item.content?.split('\n', 1)[0] || ''
  const match = /^5E · ([\w-]+) · (戏法|[1-9] 环) · /.exec(header)
  if (!match) {
    const rank = /^(戏法|[1-9] 环)｜/.exec(header)?.[1]
    if (!rank) return item
    const cost = spellSlotCost(parseInt(rank) || 0)
    return { ...item, content: item.content.replace(header, header + '\n资源　' + cost) }
  }
  const reference = classicSpellReference({
    name: item.key.replace(/（法术）$/, ''),
    source: match[1],
    level: parseInt(match[2]) || 0,
  })
  if (!reference) return item
  return { ...item, content: header + '\n资源　' + spellSlotCost(parseInt(match[2]) || 0) + '\n' + reference.content }
}
