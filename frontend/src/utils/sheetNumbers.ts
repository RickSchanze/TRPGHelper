import type { CharacterDetail, EquipmentResponse, SheetAttribute, SheetSkill } from '../api/types'
import { abilityNames, readFeats } from './feats'
import { attributeSourceLines } from './format'
import { classicDefense } from './classicLoadout'
import { classicHitDie } from './cardResources'
import { splitCareerPicks } from './careerChoices'
import { abilityMod, defense } from '../dnd5r/loadout'
import { tracks } from '../dnd5r/multiclass'
import { featNames } from '../dnd5r/featRules'
import { backgrounds, races, skillKeys } from '../dnd5r/rules'
import { hitDie, proficiency } from '../dnd5r/combat'
import { explain, part, signed, total, type StatSource } from './statSources'

export interface SheetNumber {
  key: string
  label: string
  display: string
  sources: string[]
  caption?: string
  bonus?: number
  trained?: boolean
}

function attributeSources(card: CharacterDetail, attribute: SheetAttribute) {
  const lines = attributeSourceLines(attribute.formula)
  const { backgroundName, featureChoices } = card.sheet
  // Early 5R cards saved only "score + background + increase ...".
  const numeric = card.systemCode === 'dnd5r' && /^\d+$/.test(lines[0])
  const upgrades = numeric ? Object.entries(featureChoices).flatMap(([key, value]) => {
    const level = /^(?:专长属性|第一点|第二点) · (.+)$/.exec(key)?.[1]
    if (!level || value !== attribute.label || featureChoices['专长属性上限 · ' + level]) return []
    return [level + (featureChoices['专长 · ' + level] || '属性值提升')]
  }) : []
  const parts: StatSource[] = []
  for (const [i, line] of lines.entries()) {
    const match = /^(?:(.+) )?([+-]?\d+)$/.exec(line)
    if (!match) continue
    const value = Number(match[2])
    if (i && !value) continue
    let label = match[1]
    if (!label && !i) label = '初始'
    if (!label && numeric && i === 1) label = (backgroundName || '') + '背景'
    if (!label) label = upgrades.shift() || '升级提升'
    parts.push(part(label, value, !i))
  }
  if (!parts.some(p => p.base)) {
    const method = lines[0] && !/^[+-]/.test(lines[0]) ? lines[0] : '角色卡记录'
    parts.unshift(part(method, attribute.value - total(parts), true))
  }
  return explain(parts, attribute.value)
}

function hitPointSources(card: CharacterDetail, feats: string[], dragon: number) {
  const { sheet, level, className, raceName, subraceName } = card
  const revised = card.systemCode === 'dnd5r'
  const con = abilityMod(sheet, 'CON')
  const first = revised ? hitDie(className || '') : classicHitDie(className || '')
  if (!first) return explain([], sheet.combat.hitPoints)
  const parts = [part('首级生命骰', first, true)]
  let dice = 1
  for (const [key, value] of Object.entries(sheet.featureChoices)) {
    const at = /^生命骰 · (.+)$/.exec(key)?.[1] || (/^hp:\d+$/.test(key) ? key.slice(3) + '级' : '')
    const roll = /^(固定值|掷骰) (\d+)$/.exec(value)
    if (at && roll) {
      parts.push(part(at + roll[1], Number(roll[2])))
      dice++
    }
  }
  parts.push(part('体质调整值 ×' + level, con * level))
  if (revised && raceName === '矮人') parts.push(part('矮人坚韧', level))
  if (!revised && subraceName === '丘陵矮人') parts.push(part('丘陵矮人', level))
  if (feats.includes(revised ? '健壮' : 'tough')) parts.push(part('健壮', 2 * level))
  if (dragon) parts.push(part(revised ? '龙族术法' : '龙族血脉', dragon))
  if (feats.includes('超凡强韧之恩惠')) parts.push(part('超凡强韧之恩惠', 40))
  return explain(parts, sheet.combat.hitPoints, dice < level ? '升级生命（未记录骰值）' : '未记录调整')
}

function combatNumbers(card: CharacterDetail, catalog: EquipmentResponse | undefined, perception: SheetNumber | undefined, jack: number) {
  const { sheet, level, raceName, subraceName, subclassName } = card
  const { combat: stats, featureChoices: choices } = sheet
  if (!stats?.hitPoints) return []
  const revised = card.systemCode === 'dnd5r'
  const jobs = revised ? tracks(card) : []
  const path = (sub: string) => jobs.find(j => j.sub === sub)?.level ?? 0
  const feats = revised ? featNames(sheet) : readFeats(choices).map(f => f.id)
  const dragon = revised ? path('龙族术法') : subclassName === '龙族血脉' ? level : 0
  const gear = revised ? defense(sheet, jobs, raceName) : classicDefense(card, sheet.equipment, catalog)
  const initiative = [part('敏捷调整值', abilityMod(sheet, 'DEX'))]
  const speed: StatSource[] = []
  if (revised) {
    const alert = [sheet.backgroundFeatureName, choices.人类起源专长].includes('警觉')
    if (alert || raceName === '兔人') initiative.push(part(alert ? '警觉（熟练）' : '兔人（熟练）', stats.proficiencyBonus))
    if (path('幽域追踪者')) initiative.push(part('幽域追踪者（感知）', abilityMod(sheet, 'WIS')))
    if (path('战争魔法') || path('时间魔法'))
      initiative.push(part((path('战争魔法') ? '战争魔法' : '时间魔法') + '（智力）', abilityMod(sheet, 'INT')))
    if (path('剑客')) initiative.push(part('剑客（魅力）', abilityMod(sheet, 'CHA')))
    speed.push(part(raceName || '物种基础', races.find(r => r.name === raceName)?.speed || 30, true))
    if (choices.血系与传承 === '木精灵') speed.push(part('木精灵', 5))
    if (path('荣耀之誓') >= 7) speed.push(part('荣耀之誓', 10))
    for (const [name, amount] of Object.entries({ 万化本质: 5, 通行龙纹: 5, 飙速跑者: 10, 神行无拘之恩惠: 30 }))
      if (feats.includes(name)) speed.push(part(name, amount))
  } else {
    if (jack) initiative.push(part('万事通', jack))
    if (feats.includes('alert')) initiative.push(part('警觉', 5))
    speed.push(part(raceName || '种族基础', ['侏儒', '矮人', '半身人'].includes(raceName || '') ? 25 : 30, true))
    if (subraceName === '木精灵') speed.push(part('木精灵', 5))
    if (feats.includes('mobile')) speed.push(part('灵活移动', 10))
  }
  speed.push(...gear.speedSources)
  const perceptionBonus = perception?.bonus ?? abilityMod(sheet, 'WIS') + jack
  const passiveParts = [part('基础', 10, true), part('察觉', perceptionBonus)]
  if (feats.includes('observant')) passiveParts.push(part('观察力', 5))
  const perceptionLines = explain(passiveParts, stats.passivePerception)
  if (perception) perceptionLines.splice(1, 1, ...perception.sources)
  return [
    { key: 'hp', label: '生命上限', display: String(stats.hitPoints), sources: hitPointSources(card, feats, dragon) },
    { key: 'ac', label: 'AC', display: String(stats.armorClass), sources: explain(gear.acSources, stats.armorClass) },
    { key: 'initiative', label: '先攻', display: signed(stats.initiative), bonus: stats.initiative,
      sources: explain(initiative, stats.initiative) },
    { key: 'speed', label: '速度', display: String(stats.speed), sources: explain(speed, stats.speed) },
    { key: 'proficiency', label: '熟练加值', display: signed(stats.proficiencyBonus),
      sources: explain([part('角色 ' + level + ' 级', proficiency(level))], stats.proficiencyBonus) },
    { key: 'perception', label: '被动察觉', display: String(stats.passivePerception), sources: perceptionLines },
  ]
}

export function sheetNumbers(card: CharacterDetail, catalog?: EquipmentResponse) {
  const { sheet, systemCode } = card
  const { combat: stats, featureChoices: choices } = sheet
  const classic = systemCode === 'dnd5e'
  const revised = systemCode === 'dnd5r'
  const pb = stats?.proficiencyBonus ?? proficiency(card.level)
  const jack = classic && card.className === '吟游诗人' && card.level >= 2 ? Math.floor(pb / 2) : 0
  const mod = (key: string) => abilityMod(sheet, key)
  const modifier = (key: string) => part(abilityNames[key] + '调整值', mod(key))
  const attributes = sheet.attributes.map(a => ({
    key: 'attribute-' + a.key, label: a.label, display: String(a.value),
    caption: signed(mod(a.key)), bonus: mod(a.key) + jack, sources: attributeSources(card, a),
  }))
  const bg = revised && backgrounds.find(b => b.name === sheet.backgroundName)
  const expert = new Set(classic ? Object.entries(choices)
    .filter(([k]) => /^(bardExpertise|rogueExpertise|knowledgeSkills):/.test(k))
    .flatMap(([, v]) => splitCareerPicks(v)) : [])
  const skillName = (name: string) => name === '说服' ? '游说' : name
  function skillNumber(skill: SheetSkill): SheetNumber {
    const { name, value } = skill
    const note = skill.note?.trim() || ''
    const ability = skillKeys[skillName(name)] || Object.keys(abilityNames).find(k => note.startsWith(abilityNames[k] + '熟练'))
    const parts = ability ? [modifier(ability)] : []
    const double = note.includes('专精') || expert.has(name)
    const trained = double || (note.includes('熟练') && !note.includes('未熟练'))
    if (trained) {
      let from = '熟练加值'
      if ((bg && bg.skills.includes(name)) || note.endsWith(' · 背景')) from = '背景熟练'
      else if (choices.职业技能?.split('、').includes(name)) from = '职业熟练'
      else if (note.endsWith(' · 种族')) from = '种族熟练'
      else if (note.includes('诱导话术')) from = '诱导话术（熟练）'
      parts.push(part(from, pb))
      if (double) parts.push(part('专精', pb))
    } else if (note.includes('万事通')) parts.push(part('万事通', Math.floor(pb / 2)))
    const extra = Number(note.match(/职业加值 \+(\d+)/)?.[1])
    if (extra) {
      const from: StatSource[] = []
      const wisdom = Math.max(1, mod('WIS'))
      if (choices.圣职 === '奇术使' && ['奥秘', '宗教'].includes(name)) from.push(part('奇术使（感知）', wisdom))
      if (choices.原初职能 === '术师' && ['奥秘', '自然'].includes(name)) from.push(part('术师（感知）', wisdom))
      if (total(from) === extra) parts.push(...from)
      else parts.push(part('职业加值', extra))
    }
    const sources = explain(parts, value)
    if (note && !/熟练|专精|万事通|职业加值/.test(note)) sources.push(note)
    return { key: 'skill-' + name, label: name, display: signed(value), bonus: value, sources, trained }
  }
  const skills = sheet.skills.map(skillNumber)
  // Display-only. Advancement treats saved skills as acquired proficiencies.
  const otherSkills = Object.entries(classic || revised ? skillKeys : {}).flatMap(([name, ability]) => {
    if (!sheet.attributes.some(a => a.key === ability) || skills.some(s => skillName(s.label) === name)) return []
    const label = classic && name === '游说' ? '说服' : name
    return [skillNumber({ name: label, value: mod(ability) + jack, note: jack ? '万事通' : '' })]
  })
  const equipment = sheet.equipment.map((item, index) => ({
    key: 'equipment-' + index, label: item.name, display: '×' + item.quantity,
    sources: item.note?.trim() ? [item.note] : [],
  }))
  const perception = [...skills, ...otherSkills].find(s => s.label === '察觉')
  const combat: SheetNumber[] = classic || revised ? combatNumbers(card, catalog, perception, jack) : []
  const stored = stats?.savingThrows ?? {}
  const saves: SheetNumber[] = sheet.attributes.filter(a => abilityNames[a.key]).map(a => {
    const label = abilityNames[a.key]
    const recorded = stored[label] ?? stored[a.key]
    const value = recorded ?? mod(a.key)
    const parts = [modifier(a.key)]
    if (recorded != null) {
      const resilient = classic
        ? readFeats(choices).some(f => f.id === 'resilient' && f.choices.ability?.includes(a.key))
        : Object.entries(choices).some(([k, v]) =>
            k.startsWith('专长属性 · ') && v === label && choices[k.replace('专长属性', '专长')] === '强健身心')
      parts.push(part(resilient ? '强健身心（熟练）' : '熟练加值', pb))
    }
    return {
      key: 'save-' + a.key, label: label + '豁免', display: signed(value), bonus: value,
      caption: recorded != null ? '熟练' : '', sources: explain(parts, value),
    }
  })
  for (const [name, value] of Object.entries(stored)) {
    const label = (abilityNames[name] ?? name) + '豁免'
    if (!saves.some(s => s.label === label))
      saves.push({ key: 'save-' + name, label, display: signed(value), bonus: value, sources: explain([], value) })
  }
  return { attributes, skills, otherSkills, combat, saves, equipment }
}
