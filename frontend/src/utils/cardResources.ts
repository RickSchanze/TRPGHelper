import type { CharacterDetail } from '../api/types'
import { splitCareerPicks } from './careerChoices'
import { abilityNames, readFeats } from './feats'
import { spellRankLabel, spellSlotsForClass } from './spellProgression'

export interface CardResource {
  key: string
  label: string
  maximum: number | null
  current: number | null
  unit?: string
}

const classIds: Record<string, string> = {
  野蛮人: 'barbarian', 吟游诗人: 'bard', 牧师: 'cleric', 德鲁伊: 'druid', 战士: 'fighter', 武僧: 'monk',
  圣武士: 'paladin', 游侠: 'ranger', 游荡者: 'rogue', 盗贼: 'rogue', 术士: 'sorcerer',
  魔契师: 'warlock', 邪术师: 'warlock', 法师: 'wizard',
}

const hitDice: Record<string, number> = {
  barbarian: 12, fighter: 10, paladin: 10, ranger: 10, bard: 8, cleric: 8, druid: 8,
  monk: 8, rogue: 8, warlock: 8, sorcerer: 6, wizard: 6,
}

interface FeatureResource {
  key: string
  label: string
  level: number
  subclass?: string
  uses?: (level: number, modifier: (ability: string) => number | undefined) => number | null | undefined
}

function abilityUses(modifier: number | undefined, minimum: number, extra = 0) {
  return modifier === undefined ? undefined : Math.max(minimum, modifier + extra)
}

// 2014 年版职业特性。持续生效的特性，或与其他条目共用的次数，使用同一个计数。
const features: Record<string, FeatureResource[]> = {
  barbarian: [
    { key: 'rage', label: '狂暴', level: 1, uses: level => level === 20 ? null : level >= 17 ? 6 : level >= 12 ? 5 : level >= 6 ? 4 : level >= 3 ? 3 : 2 },
  ],
  bard: [
    { key: 'bardic-inspiration', label: '诗人激励', level: 1, uses: (_, mod) => abilityUses(mod('CHA'), 1) },
  ],
  cleric: [
    { key: 'channel-divinity', label: '引导神力', level: 2, uses: level => level >= 18 ? 3 : level >= 6 ? 2 : 1 },
    { key: 'divine-intervention', label: '神圣干预', level: 10 },
    { key: 'warding-flare', label: '守御闪光', subclass: '光明领域', level: 1, uses: (_, mod) => abilityUses(mod('WIS'), 1) },
    { key: 'wrath-of-the-storm', label: '风暴狂怒', subclass: '风暴领域', level: 1, uses: (_, mod) => abilityUses(mod('WIS'), 1) },
    { key: 'war-priest', label: '战争祭司', subclass: '战争领域', level: 1, uses: (_, mod) => abilityUses(mod('WIS'), 1) },
    { key: 'corona-of-light', label: '光冕', subclass: '光明领域', level: 17 },
  ],
  druid: [
    { key: 'wild-shape', label: '荒野变形', level: 2, uses: level => level === 20 ? null : 2 },
    { key: 'natural-recovery', label: '自然恢复', subclass: '大地结社', level: 2 },
  ],
  fighter: [
    { key: 'second-wind', label: '回气', level: 1 },
    { key: 'action-surge', label: '动作如潮', level: 2, uses: level => level >= 17 ? 2 : 1 },
    { key: 'indomitable', label: '不屈', level: 9, uses: level => level >= 17 ? 3 : level >= 13 ? 2 : 1 },
    { key: 'superiority-dice', label: '卓越骰', subclass: '战斗大师', level: 3, uses: level => level >= 15 ? 6 : level >= 7 ? 5 : 4 },
  ],
  monk: [
    { key: 'ki', label: '气', level: 2, uses: level => level },
    { key: 'wholeness-of-body', label: '混元体', subclass: '散打宗', level: 6 },
  ],
  paladin: [
    { key: 'divine-sense', label: '神圣感知', level: 1, uses: (_, mod) => abilityUses(mod('CHA'), 0, 1) },
    { key: 'lay-on-hands', label: '圣疗', level: 1, uses: level => level * 5 },
    { key: 'channel-divinity', label: '引导神力', level: 3 },
    { key: 'undying-sentinel', label: '不灭哨卫', subclass: '古贤之誓', level: 15 },
    { key: 'holy-nimbus', label: '至圣光轮', subclass: '奉献之誓', level: 20 },
    { key: 'elder-champion', label: '上古斗士', subclass: '古贤之誓', level: 20 },
    { key: 'avenging-angel', label: '复仇天使', subclass: '复仇之誓', level: 20 },
  ],
  ranger: [
    { key: 'foe-slayer', label: '屠灭众敌', level: 20 },
  ],
  rogue: [
    { key: 'sneak-attack', label: '偷袭', level: 1 },
    { key: 'spell-thief', label: '法术窃贼', subclass: '诡术师', level: 17 },
    { key: 'stroke-of-luck', label: '幸运一击', level: 20 },
  ],
  sorcerer: [
    { key: 'sorcery-points', label: '术法点', level: 2, uses: level => level },
    { key: 'tides-of-chaos', label: '混乱之潮', subclass: '狂野魔法', level: 1 },
  ],
  warlock: [
    { key: 'fey-presence', label: '妖精仪态', subclass: '至高妖精', level: 1 },
    { key: 'misty-escape', label: '雾遁', subclass: '至高妖精', level: 6 },
    { key: 'dark-delirium', label: '幻影黑幕', subclass: '至高妖精', level: 14 },
    { key: 'dark-ones-own-luck', label: '黑暗强运', subclass: '邪魔', level: 6 },
    { key: 'hurl-through-hell', label: '直坠噩梦', subclass: '邪魔', level: 14 },
    { key: 'entropic-ward', label: '熵光结界', subclass: '旧日支配者', level: 6 },
    { key: 'eldritch-master', label: '魔能掌控', level: 20 },
  ],
  wizard: [
    { key: 'arcane-recovery', label: '奥术回想', level: 1 },
    { key: 'arcane-ward', label: '奥术守御', subclass: '防护学派', level: 2, uses: (level, mod) => {
      const intelligence = mod('INT')
      return intelligence === undefined ? undefined : Math.max(0, level * 2 + intelligence)
    } },
    { key: 'benign-transposition', label: '王车易位', subclass: '咒法学派', level: 6 },
    { key: 'portent', label: '预兆骰', subclass: '预言学派', level: 2, uses: level => level >= 14 ? 3 : 2 },
    { key: 'third-eye', label: '天眼通', subclass: '预言学派', level: 10 },
    { key: 'illusory-self', label: '幻影化形', subclass: '幻术学派', level: 10 },
    { key: 'overchannel', label: '超限导能（安全次数）', subclass: '塑能学派', level: 14 },
  ],
}

const limitedInvocations = new Set(['惑人低语', '恐惧箴言', '混沌手下', '心灵泥沼', '重塑血肉', '凶兆符记', '五运窃贼'])

export function cardResources(card: CharacterDetail, canUseBonus: boolean): CardResource[] {
  if (card.systemCode !== 'dnd5e') return []

  const resources: CardResource[] = []
  const { sheet, level, raceName, subraceName, subclassName } = card
  const classId = classIds[card.className ?? ''] ?? ''
  const choices = sheet.featureChoices ?? {}
  const add = (key: string, label: string, maximum: number | null, unit?: string, startingValue = maximum) => {
    resources.push({ key, label, maximum, unit, current: sheet.resourceValues?.[key] ?? startingValue })
  }
  const modifier = (ability: string) => {
    const score = sheet.attributes.find(attribute => attribute.key === ability || attribute.label === abilityNames[ability])
    return score ? Math.floor((score.value - 10) / 2) : undefined
  }

  add('action', '动作', 1)
  if (canUseBonus) add('bonus-action', '附赠动作', 1)
  add('reaction', '反应', 1)
  if (sheet.combat?.speed > 0) add('movement', '移动', sheet.combat.speed, '尺')
  if (sheet.combat?.hitPoints > 0) add('hit-points', '生命值', sheet.combat.hitPoints)
  if (hitDice[classId] && level > 0) add('hit-dice', `生命骰 d${hitDice[classId]}`, level)
  add('inspiration', '灵感', 1, undefined, 0)

  spellSlotsForClass(classId, subclassName ?? '', level).forEach((count, index) => {
    if (!count) return
    const rank = index + 1
    if (classId === 'warlock') add('pact-slots', spellRankLabel(rank) + '契约法术位', count)
    else add(`spell-slots:${rank}`, spellRankLabel(rank) + '法术位', count)
  })

  for (const feature of features[classId] ?? []) {
    if (level < feature.level || (feature.subclass && feature.subclass !== subclassName)) continue
    const maximum = feature.uses ? feature.uses(level, modifier) : 1
    if (maximum !== undefined) add(feature.key, feature.label, maximum)
  }

  if (classId === 'warlock') {
    for (let rank = 6; rank <= 9 && level >= rank * 2 - 1; rank++) {
      const spell = sheet.spells?.find(item => item.level === rank && item.note === '玄奥秘法')
      add(`mystic-arcanum:${rank}`, spell?.name ? `玄奥秘法 · ${spell.name}` : `${spellRankLabel(rank)}玄奥秘法`, 1)
    }
    const invocations = new Set(Object.entries(choices).filter(([key]) => key.startsWith('invocations:'))
      .flatMap(([, value]) => splitCareerPicks(value)))
    for (const name of invocations) if (limitedInvocations.has(name)) add(`invocation:${name}`, name, 1)
  }

  if (classId === 'wizard' && level >= 20) {
    const signatures = splitCareerPicks(choices['signatureSpells:20'])
    if (signatures.length) {
      for (const name of signatures) add(`signature:${name}`, `招牌法术 · ${name}`, 1)
    } else {
      add('signature-spells', '招牌法术', 2)
    }
  }

  if (raceName === '龙裔') add('breath-weapon', '吐息武器', 1)
  if (raceName === '半兽人') add('relentless-endurance', '坚韧不屈', 1)
  if (raceName === '提夫林' || ['卓尔', '黑暗精灵', '卓尔精灵'].includes(subraceName ?? '')) {
    if (level >= 3) add('ancestry-spell:3', raceName === '提夫林' ? '炼狱叱喝' : '妖火', 1)
    if (level >= 5) add('ancestry-spell:5', '黑暗术', 1)
  }
  for (const feat of readFeats(choices)) {
    if (feat.id === 'lucky') add('luck-points', '幸运点', 3)
    if (feat.id === 'martial-adept') {
      const die = resources.find(item => item.key === 'superiority-dice')
      if (die && die.maximum !== null) {
        die.maximum++
        die.current = sheet.resourceValues?.[die.key] ?? die.maximum
      } else add('superiority-dice', '卓越骰', 1)
    }
    if (feat.id === 'magic-initiate') {
      const name = feat.choices.spells?.[0]
      add('magic-initiate', name ? `魔法学徒 · ${name}` : '魔法学徒', 1)
    }
  }
  return resources
}
