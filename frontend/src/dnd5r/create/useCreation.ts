import { computed, inject, type ComputedRef, type InjectionKey } from 'vue'
import type { Hero, Group, build, creationPages } from '../rules'
import { classes, races, backgrounds } from '../rules'
import { bookOf, bookTitle, type Choice } from '../books'
import { guide, orderedSpellGroups } from '../guide'
import { openKeyword } from '../../stores/keywords'

type Context = {
  h: ComputedRef<Hero>
  model: ComputedRef<ReturnType<typeof build>>
  page: ComputedRef<ReturnType<typeof creationPages>[number]>
}
export const creationKey: InjectionKey<Context> = Symbol('5R creation')

export function useCreation() {
  const ctx = inject(creationKey)
  if (!ctx) throw new Error('缺少 5R 车卡上下文')
  const { h, page } = ctx
  const groups = computed(() => orderedSpellGroups(page.value.groups))
  function pick(g: Group, option: string) {
    const { selected, count, title } = g
    if (count === 1) h.value.picks[title] = [option]
    else if (selected.includes(option)) h.value.picks[title] = selected.filter(x => x !== option)
    else if (selected.length < count) h.value.picks[title] = [...selected, option]
    else uni.showToast({ title: '已选满，请先取消一项', icon: 'none' })
  }
  return { ...ctx, groups, pick }
}

export function details(name: string, kind: string) {
  const entry = guide(name, kind)
  if (entry) openKeyword(entry.key, entry)
}

function catalog<T extends Choice>(kind: string, items: T[]) {
  const sections = new Map<string, T[]>()
  for (const item of items) {
    const id = bookOf(kind, item.name)
    if (!sections.has(id)) sections.set(id, [])
    sections.get(id)!.push(item)
  }
  return Array.from(sections, ([id, rows]) => ({ id, title: bookTitle(id), rows }))
}
export const classBooks = catalog('职业', classes)
export const speciesBooks = catalog('物种', races)
export const backgroundBooks = catalog('背景', backgrounds)
export const railClasses = classBooks.find(b => !b.id)!.rows.map(x => ({ name: x.name, code: x.name }))
export const railSpecies = speciesBooks.find(b => !b.id)!.rows.map(x => ({ name: x.name, code: x.name }))

export function selectedCount(items: Choice[], name: string) {
  return Number(items.some(item => item.name === name))
}
