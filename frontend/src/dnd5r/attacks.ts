import type { CharacterDetail } from '../api/types'
import { signedBonus, type RollMode } from '../utils/combatRoll'
import { rageDamageBonus } from '../utils/weaponAttack'
import { resolveMode, type AttackContext } from '../utils/attackContext'
import { classLevel, hasPath, tracks } from './multiclass'
import { careers, values } from './combat'
import { labels } from './rules'
import { featNames } from './featRules'
import { knownAttacks, spellStrike } from './spellAttacks'
import { activeEffects } from '../utils/spellLedger'
import {
  abilityMod,
  baseName,
  defense,
  enhancement,
  loadout,
  score,
  trainedWith,
  weaponFor,
  type RevisedWeapon,
} from './loadout'
export type AttackOptions = {
  method?: string
  ability?: string
  mode?: RollMode
  distance?: number
  extra?: boolean
  rage?: boolean
  sneak?: boolean
  heavyHit?: boolean
  pact?: boolean
  context?: AttackContext
  curse?: boolean
  hexWeapon?: boolean
  magicWeapon?: boolean
  song?: boolean
  swarm?: boolean
  slayer?: boolean
  planar?: boolean
  mark?: boolean
  hex?: boolean
  reckless?: boolean
  innate?: boolean
  radiantStar?: boolean
  spellName?: string
  rank?: number
}
export function castingAbility(card: CharacterDetail, job: string) {
  const track = tracks(card).find((t) => t.name === job)
  const career = careers[job]
  if (!track || !career) return
  return career.ability || career.paths[track.sub]?.ability
}

export function attackPlan(card: CharacterDetail, source: string, options: AttackOptions = {}) {
  const sheet = card.sheet
  const gear = loadout(sheet, card.raceName)
  const def = defense(sheet, tracks(card), card.raceName, gear)
  const hand = source === '主手' || source === '副手' ? source : undefined
  const item = hand ? gear[hand] : ''
  const w = weaponFor(item)
  const other = gear[hand === '副手' ? '主手' : '副手']
  const spell = castingAbility(card, source)
  const casting =
    spell && options.spellName && knownAttacks(card, source).some((s) => s.name === options.spellName)
      ? spellStrike(options.spellName, card.level, options.rank)
      : undefined
  const unarmed = source === '徒手'
  const feats = featNames(sheet)
  const has = (name: string) => feats.includes(name)
  const props = w?.properties || []
  const two = props.includes('双手')
  const melee = !!w && !w.ranged
  const light = props.includes('轻型')
  const thrown = props.includes('投掷')
  const methods = spell
    ? ['法术攻击']
    : w?.ranged
      ? ['远程']
      : [
          ...(two ? ['双手近战'] : ['近战']),
          ...(w?.versatile && !other ? ['双手近战'] : []),
          ...(w?.name === '骑枪' ? ['骑乘单手'] : []),
          ...(thrown ? ['投掷'] : []),
        ]
  const method = methods.find((s) => s === options.method) || methods[0]
  const ranged = method === '远程' || method === '投掷'
  const double = method === '双手近战'
  const range = ranged ? w?.range : undefined
  const reach = casting
    ? casting.range +
      (has('法术射手') && !casting.fromEffect && casting.range >= 10 && !['燃火术', '魔石术'].includes(casting.name) ? 60 : 0)
    : ranged || spell
      ? undefined
      : props.includes('触及')
        ? 10
        : 5
  const monk = classLevel(card, '武僧')
  const monkWeapon = (weapon?: RevisedWeapon) =>
    weapon && !weapon.ranged && (weapon.category === '简易武器' || weapon.properties.includes('轻型'))
  const martialArts =
    monk &&
    !gear.护甲 &&
    !def.shield &&
    (unarmed || monkWeapon(w)) &&
    [gear.主手, gear.副手].every((n) => !n || monkWeapon(weaponFor(n)))
  const canMagic =
    !!w && !enhancement(item) && (hasPath(card, '战地匠师') || values(card, '魔能祈唤').includes('刃之魔契'))
  const magical = enhancement(item) > 0 || (canMagic && options.magicWeapon)
  const canPact = !!w && values(card, '魔能祈唤').includes('刃之魔契') && (melee || magical)
  const bound = !!canPact && options.pact
  const trained = !w || trainedWith(sheet.proficiencies.weapons, w)
  const canHexWeapon = !!w && trained && !two && hasPath(card, '咒剑宗主')
  const canSong = !!w && trained && !gear.护甲 && !def.shield && !double && !two && hasPath(card, '剑咏者')
  const canCurse = hasPath(card, '咒剑宗主')
  const cursed = canCurse && options.curse
  const abilities = spell
    ? [spell]
    : props.includes('灵巧') || martialArts
      ? ['STR', 'DEX']
      : [w?.ranged ? 'DEX' : 'STR']
  if (bound || (canHexWeapon && options.hexWeapon)) abilities.push('CHA')
  if ((canSong && options.song) || (w && magical && hasPath(card, '战地匠师'))) abilities.push('INT')
  const mod = (key: string) => abilityMod(sheet, key)
  const ability =
    abilities.find((key) => key === options.ability) || abilities.reduce((a, b) => (mod(a) >= mod(b) ? a : b))
  const modifier = mod(ability)
  const proficient = trained || bound
  const pb = sheet.combat.proficiencyBonus
  const magic = enhancement(item)
  const attackParts: [string, number][] = [
    [labels[ability], modifier],
    [proficient ? '熟练' : '未熟练', proficient ? pb : 0],
  ]
  if (magic) attackParts.push(['武器', magic])
  if (w?.ranged && has('箭术')) attackParts.push(['箭术', 2])
  const exhaustion = sheet.resourceValues?.exhaustion || 0
  if (exhaustion) attackParts.push(['力竭', -2 * exhaustion])
  const heavy = props.includes('重型')
  const distance = options.distance
  const reasons: string[] = []
  if (heavy && score(sheet, w?.ranged ? 'DEX' : 'STR') < 13)
    reasons.push('重型武器所需' + (w?.ranged ? '敏捷' : '力量') + '不足 13')
  if (def.untrained && ['STR', 'DEX'].includes(ability)) reasons.push('未受训护甲')
  if (range && distance != null && distance > range[0] && !(w?.ranged && has('神射手'))) reasons.push('超出正常射程')
  const context = options.context
  const remote = casting ? !casting.melee : !!(ranged || (spell && context?.rangedSpell))
  const ignoreCover = spell ? has('法术射手') || casting?.name === '咒火闪焰' : ranged && has('神射手')
  const ignoreEnemy = spell
    ? has('法术射手')
    : (w?.ranged && has('神射手')) || (w?.name.endsWith('弩') && has('强弩专家'))
  if (context?.enemy && remote && !ignoreEnemy) reasons.push('近身敌人干扰远程攻击')
  const ranger = classLevel(card, '游侠')
  const barbarian = classLevel(card, '野蛮人')
  const canReckless = barbarian >= 2 && !spell && ability === 'STR'
  const canInnate = source === '术士' && !!spell
  const innate = canInnate && options.innate
  const canMark = ranger > 0 || !!sheet.spells?.some((s) => s.name === '猎人印记')
  const canHex = !!sheet.spells?.some((s) => s.name === '脆弱诅咒')
  const marked = canMark && options.mark
  const advantages = [
    canReckless && options.reckless && '鲁莽攻击',
    marked && ranger >= 17 && '致命猎杀',
    innate && '先天术法',
  ].filter(Boolean)
  const mode = resolveMode(options.mode || 'normal', !!advantages.length, !!reasons.length)
  let blocked = ''
  if (spell && def.untrained) blocked = '穿着未受训的护甲时无法施法。'
  if (double && other) blocked = '双手攻击前请先腾出另一只手。'
  if (props.includes('弹药') && other && !(w?.name === '手弩' && has('强弩专家')))
    blocked = '装填弹药需要空出另一只手。'
  if (distance != null && distance > (reach ?? range?.[1] ?? Infinity)) blocked = '目标超出本次攻击范围。'
  const canExtra = w && weaponFor(other)?.properties.includes('轻型') && (light || (has('双持客') && melee && !two))
  const extra = !!canExtra && options.extra
  if (context?.cover === 3) blocked = '全身掩护，无法直接指定目标。'
  const canRage = !spell && barbarian > 0 && ability === 'STR' && !def.heavy
  const canHeavy = heavy && has('巨武器大师') && !extra
  const rogue = classLevel(card, '游荡者')
  const canSneak = rogue > 0 && (w?.ranged || props.includes('灵巧')) && mode !== 'disadvantage'
  const mastery =
    w && [...values(card, '武器精通'), ...values(card, '专长武器精通')].map(baseName).includes(w.name)
      ? w.mastery
      : ''
  const fighter = classLevel(card, '战士')
  const criticalFrom = casting?.name === '灾厄之刃' ? 18
    : !spell && hasPath(card, '勇士') ? (fighter >= 15 ? 18 : 19) : cursed ? 19 : 20
  const damageParts: [string, number][] = []
  const omit = extra && !has('双武器战斗') && modifier > 0 && !(has('强弩专家') && w?.name === '手弩')
  if (!spell || casting?.addMod) damageParts.push([omit ? '轻型额外攻击' : labels[ability], omit ? 0 : modifier])
  if (magic) damageParts.push(['武器', magic])
  if (melee && !double && !weaponFor(other) && has('对决')) damageParts.push(['对决', 2])
  if (thrown && ranged && has('投掷武器战斗')) damageParts.push(['投掷武器战斗', 2])
  if (canRage && options.rage) damageParts.push(['狂暴', rageDamageBonus(barbarian)])
  if (canHeavy && options.heavyHit) damageParts.push(['巨武器大师', pb])
  if (cursed) damageParts.push(['咒剑诅咒', pb])
  const canPlanar = !!w && hasPath(card, '边界行者')
  const canSlayer = !!w && hasPath(card, '怪物杀手')
  const canSwarm = hasPath(card, '集群守卫')
  const planar = canPlanar && options.planar
  const damageType = casting?.name === '密斯特拉圣星' && options.radiantStar ? '光耀'
    : planar ? '力场' : casting?.type || w?.damageType || '钝击'
  const riders: { name: string; type: string; count: number; sides: number }[] = []
  if (classLevel(card, '圣武士') >= 11 && (melee || unarmed))
    riders.push({ name: '光耀打击', type: '光耀', count: 1, sides: 8 })
  if (marked) riders.push({ name: '猎人印记', type: '力场', count: 1, sides: ranger >= 20 ? 10 : 6 })
  if (w && activeEffects(card).some(e => e.name === '神恩'))
    riders.push({ name: '神恩', type: '光耀', count: 1, sides: 4 })
  if (canHex && options.hex && !marked) riders.push({ name: '脆弱诅咒', type: '暗蚀', count: 1, sides: 6 })
  if (planar) riders.push({ name: '位面战士', type: '力场', count: ranger >= 11 ? 2 : 1, sides: 8 })
  if (canSlayer && options.slayer) riders.push({ name: '狩猎开始', type: damageType, count: 1, sides: 6 })
  if (canSwarm && options.swarm)
    riders.push({ name: '蜂聚集群', type: '穿刺', count: 1, sides: ranger >= 11 ? 8 : 6 })
  const addedDamage = (critical: boolean) =>
    riders.map((r) => ({
      ...r,
      expression: r.count * (critical ? 2 : 1) + 'd' + r.sides,
    }))
  let base = casting?.expression || (unarmed ? '1' : (double && w?.versatile ? w.versatile : w?.damage) || '')
  const dice = (s: string) => Number(s.split('d')[1]) || 0
  if (unarmed && has('徒手战斗')) base = gear.主手 || gear.副手 ? '1d6' : '1d8'
  if (unarmed && has('酒馆斗殴者') && dice(base) < 4) base = '1d4'
  const martialDie = monk >= 17 ? 12 : monk >= 11 ? 10 : monk >= 5 ? 8 : 6
  if (martialArts && dice(base) < martialDie) base = '1d' + martialDie
  const total = (parts: [string, number][]) => parts.reduce((s, [, n]) => s + n, 0)
  const line = (parts: [string, number][]) => parts.map(([k, n]) => k + ' ' + signedBonus(n)).join(' · ')
  const damage = (critical: boolean) => {
    const times = critical ? 2 : 1
    const main = base.replace(/^(\d+)d/, (_, count) => Number(count) * times + 'd')
    const sneak = canSneak && options.sneak ? '+' + Math.ceil(rogue / 2) * times + 'd6' : ''
    const same = addedDamage(critical)
      .filter((r) => r.type === damageType)
      .map((r) => '+' + r.expression)
      .join('')
    return main + sneak + same + (total(damageParts) ? signedBonus(total(damageParts)) : '')
  }
  return {
    title: item || (spell ? source + '法术攻击' : '徒手打击'),
    ability,
    abilities,
    methods,
    method,
    mode,
    reasons,
    blocked,
    attackBonus: total(attackParts),
    attackLine: line(attackParts),
    range,
    reach,
    spell,
    casting,
    swashbuckler: hasPath(card, '剑客'),
    dc: 8 + pb + modifier + Number(!!innate),
    remote,
    ignoreCover,
    advantages,
    canReckless,
    canInnate,
    canMagic,
    canHexWeapon,
    canCurse,
    cursed,
    canSong,
    canMark,
    canHex,
    canSlayer,
    canPlanar,
    canSwarm,
    addedDamage,
    mastery,
    criticalFrom,
    canRage,
    canSneak,
    canHeavy,
    canExtra,
    canPact,
    damage,
    damageLine: line(damageParts),
    greatWeapon: double && has('巨武器战斗') && (two || !!w?.versatile),
    damageType,
  }
}
