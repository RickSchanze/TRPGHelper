import { computed, reactive } from 'vue'
import { compareSpells } from './spellOrder'

export type SpellSource = { title: string; count: number; selected: number; enabled: boolean }

// 扩展书只控制可见性，开启后与基础法术按同一顺序排列。
export function useSpellSources<T extends { name: string; level: number; sourceTitle: string; chosen?: boolean }>(
  rows: () => readonly T[],
) {
  const enabled = reactive(new Set<string>())
  const spells = computed(() => [...rows()].sort(compareSpells))
  const sources = computed(() => {
    const books = new Map<string, SpellSource>()
    for (const { sourceTitle: title, chosen } of spells.value) {
      if (!title) continue
      if (!books.has(title)) books.set(title, { title, count: 0, selected: 0, enabled: enabled.has(title) })
      const source = books.get(title)!
      source.count++
      if (chosen) source.selected++
    }
    return [...books.values()]
  })
  const visible = computed(() => spells.value.filter(s => !s.sourceTitle || enabled.has(s.sourceTitle)))
  function toggle(title: string) {
    if (enabled.has(title)) enabled.delete(title)
    else enabled.add(title)
  }
  return { sources, visible, toggle }
}
