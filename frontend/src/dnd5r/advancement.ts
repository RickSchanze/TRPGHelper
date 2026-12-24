import type { CharacterDetail } from '../api/types'
import { careers } from './combat'
import { tracks } from './multiclass'

export function advancement(card: CharacterDetail) {
  const choices = card.sheet.featureChoices
  const grouped = new Set<string>()
  const feats = Object.entries(choices).flatMap(([key, name]) => {
    const match = key.match(/^专长 · (.+)$/)
    if (!match || !name) return []
    const level = match[1]
    grouped.add(key)
    const details: string[] = []
    function collect(label: string, prefix = '', suffix = '') {
      const field = label + ' · ' + level
      if (!choices[field]) return
      grouped.add(field)
      details.push(prefix + choices[field] + suffix)
    }
    const cap = '专长属性上限 · ' + level
    if (choices[cap]) grouped.add(cap)
    collect('专长属性', '', choices[cap] ? '（已达上限）' : ' +1')
    for (const attr of ['第一点', '第二点']) collect(attr, '', ' +1')
    if (name === '元素掌控') {
      if (choices['能量掌控 · ' + level]) collect('能量掌控', '能量掌控 · ')
      else details.push('能量掌控 · 未记录')
    }
    for (const label of [
      '专长技能',
      '技艺专家技能',
      '专长专精',
      '专长武器精通',
      '专长一环法术',
      '宾至如归属性',
      '伤害抗性',
    ])
      collect(label, label + ' · ')
    return [{ name, level: /^\d/.test(level) ? card.className + ' ' + level : level, details }]
  })
  const paths = tracks(card)
    .filter((t) => t.sub)
    .map((t) => {
      const levels = careers[t.name]?.paths[t.sub]?.levels || {}
      const features = Object.entries(levels)
        .filter(([level]) => Number(level) <= t.level)
        .flatMap(([, names]) => names)
      return { ...t, features }
    })
  return { feats, paths, grouped }
}
