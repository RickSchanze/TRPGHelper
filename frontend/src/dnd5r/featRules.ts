import type { CharacterSheet, SheetSpell } from '../api/types'
import { books, spellList } from './books'

type Feat = (typeof books.feats)[number]
const index = new Map(books.feats.map((f) => [f.name, f]))
export const featNames = (sheet: CharacterSheet) =>
  [
    sheet.backgroundFeatureName || '',
    sheet.featureChoices.人类起源专长,
    ...Object.entries(sheet.featureChoices)
      .filter(([k]) => /^(专长|战斗风格)( · |$)/.test(k))
      .flatMap(([, v]) => v.split('、')),
  ].filter(Boolean)
export const campaignFor = (name: string) => index.get(name)?.conditions[0]?.campaign[0] || ''
export function prerequisite(
  f: Feat,
  owned: string[],
  level: number,
  campaign: string,
  caster: boolean,
  martial: boolean,
  style = false
) {
  if (owned.includes(f.name)) return '已获得'
  const categories = owned.map((n) => index.get(n)?.category)
  const paths = f.conditions.map((c) => {
    const reasons: string[] = []
    if (level < c.level) reasons.push('角色 ' + c.level + ' 级')
    if (c.campaign.length && !c.campaign.some((n) => n === campaign)) reasons.push(c.campaign.join('或') + '战役')
    if (c.exclusive.some((k) => categories.includes(k))) reasons.push('龙纹互斥')
    if (c.category.some((k) => !categories.includes(k))) reasons.push('已有龙纹专长')
    for (const n of c.feats) if (!owned.some((o) => o.split('·')[0] === n)) reasons.push(n)
    if (c.martial && !martial) reasons.push('军用武器熟练')
    if (c.caster && !caster) reasons.push('施法或契约魔法')
    if (c.features.length && !c.features.some((n) => (n === '战斗风格' ? style : caster)))
      reasons.push(c.features.join('或'))
    return reasons.join('、')
  })
  return paths.every(Boolean) ? paths.join(' 或 ') : ''
}
export function expandedList(owned: string[], rank: number) {
  return owned.flatMap(
    (n) =>
      index
        .get(n)
        ?.spells[0]?.rules.filter((r) => r.kind === 'expanded' && Number(r.at.slice(1)) <= rank)
        .map((r) => r.name) || []
  )
}
type Pick = (title: string, items: string[], count: number) => string[]
const abilities: Record<string, string> = { int: '智力', wis: '感知', cha: '魅力', con: '体质' }
export function featSpells(
  owned: string[],
  level: number,
  rank: number,
  choices: Record<string, string>,
  spells: SheetSpell[],
  pick: Pick
) {
  for (const name of new Set(owned)) {
    const blocks = index.get(name)?.spells
    if (!blocks?.length) continue
    function choose(key: string, options: string[], count = 1) {
      const title = name + ' · ' + key
      const saved = choices[title]?.split('、')
      if (saved?.length === count && saved.every((n) => options.includes(n))) return saved
      const selected = pick(title, options, count)
      if (selected.length === count) choices[title] = selected.join('、')
      return selected
    }
    let block = blocks[0]
    if (name === '寒地施法者' || name === '光明使者') {
      if (spells.some((s) => s.name === block.rules[0].name && !s.note?.startsWith(name + ' · '))) block = blocks[1]
    } else if (blocks.length > 1) {
      const options = blocks
        .map((b) => b.name)
        .filter((n) => name !== '魔法行家' || owned.includes('魔法学徒·' + n.replace('法术', '')))
      const selected = options.length === 1 ? options[0] : choose('法术来源', options)[0]
      if (!selected) continue
      block = blocks.find((b) => b.name === selected)!
      if (name === '魔法行家')
        choices[name + ' · 施法属性'] =
          choices['魔法学徒·' + selected.replace('法术', '') + '施法属性'] || '沿用魔法学徒'
    }
    if (block.ability.length && name !== '寒地施法者')
      choose(
        '施法属性',
        block.ability.map((a) => abilities[a])
      )
    if (block.fixed === 'inherit' && name === '尚武魔宠')
      choices[name + ' · 施法属性'] = choices['魔宠密友 · 施法属性'] || '沿用魔宠密友'
    if (abilities[block.fixed]) choices[name + ' · 施法属性'] = abilities[block.fixed]
    for (const [i, r] of block.rules.entries()) {
      if (r.kind === 'expanded' && !owned.includes('强效龙纹')) continue
      if (r.at.startsWith('s') ? Number(r.at.slice(1)) > rank : Number(r.at) > level) continue
      let names = [r.name]
      if (r.choose) {
        const filter = Object.fromEntries(r.choose.split('|').map((part) => part.split('=')))
        const options = spellList.filter(
          (s) =>
            filter.level.split(';').includes(String(s.level)) &&
            (!filter.school || filter.school.split(';').includes(s.school)) &&
            (!filter.class || s.classes.some((c) => filter.class.split(';').includes(c)))
        )
        names = choose(
          (filter.level === '0' ? '戏法' : '法术') + ' ' + (i + 1),
          options.map((s) => s.name),
          r.count
        )
      }
      for (const n of names) {
        const s = spellList.find((x) => x.name === n)
        const note =
          name +
          ' · ' +
          (r.reset === 'rest'
            ? '短休免费'
            : r.reset === 'daily'
              ? '长休免费'
              : r.reset === 'will'
                ? '随意施展'
                : s?.level
                  ? '始终准备'
                  : '戏法')
        if (s && !spells.some((x) => x.name === n && x.note === note)) spells.push({ name: n, level: s.level, note })
      }
    }
  }
}
export const featNote = (note?: string) => note === '仪式施法者' || index.has(note?.split(' · ')[0] || '')
