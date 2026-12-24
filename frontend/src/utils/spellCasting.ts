import type { CharacterDetail, SheetSpell, SpellOption } from '../api/types'
import { abilityNames, readFeats } from './feats'
import { spellProgression } from './spellProgression'

type Attack = '近战法术攻击' | '远程法术攻击'
type Save = '力量' | '敏捷' | '体质' | '智力' | '感知' | '魅力'

interface EffectDice {
  count: number
  sides: number
  type: string
  characterScaling?: 'dice' | 'beams'
  upcastDice?: number
  upcastEvery?: number
  maxDice?: number
  modifier?: 'ability' | number
  healing?: boolean
  per?: string
}

interface CastingRule {
  attack?: Attack
  criticalFrom?: number
  criticalDice?: number
  save?: Save
  saveSuccess?: 'none' | 'half'
  noCheck?: boolean
  condition?: string
  range?: string
  area?: string
  dice?: EffectDice
}

const ranged: Attack = '远程法术攻击'
const melee: Attack = '近战法术攻击'

function cantripAttack(attack: Attack, sides: number, type: string, range?: string): CastingRule {
  return { attack, range, dice: { count: 1, sides, type, characterScaling: 'dice' } }
}

function cantripSave(save: Save, sides: number, type: string): CastingRule {
  return { save, saveSuccess: 'none', dice: { count: 1, sides, type, characterScaling: 'dice' } }
}

function slotAttack(attack: Attack, count: number, sides: number, type: string, upcastDice = 1): CastingRule {
  return { attack, dice: { count, sides, type, upcastDice } }
}

function slotSave(save: Save, count: number, sides: number, type: string, success: 'none' | 'half' = 'half'): CastingRule {
  return { save, saveSuccess: success, dice: { count, sides, type, upcastDice: 1 } }
}

function healing(sides: number, count = 1, per?: string): CastingRule {
  return { noCheck: true, dice: { count, sides, type: '治疗', upcastDice: 1, modifier: 'ability', healing: true, per } }
}

/** 2014《玩家手册》法术的掷骰规则。条件性效果单列。 */
const rules: Record<string, CastingRule> = {
  火焰箭: cantripAttack(ranged, 10, '火焰', '120 尺'),
  冷冻射线: cantripAttack(ranged, 8, '寒冷'),
  颤栗之触: cantripAttack(ranged, 8, '暗蚀'),
  电爪: { ...cantripAttack(melee, 8, '闪电'), condition: '目标穿金属护甲时，攻击检定具有优势。' },
  燃火术: { ...cantripAttack(ranged, 8, '火焰', '自身；投掷 30 尺'), condition: '火焰可立即投掷，也可在后续回合花一个动作投掷。' },
  荆棘之鞭: cantripAttack(melee, 6, '穿刺'),
  魔能爆: { attack: ranged, dice: { count: 1, sides: 10, type: '力场', characterScaling: 'beams', per: '每束' } },
  酸液飞溅: cantripSave('敏捷', 6, '强酸'),
  原初蛮击: cantripAttack(melee, 10, '强酸', '5 尺'),
  创造篝火: cantripSave('敏捷', 8, '火焰'),
  霜噬: { ...cantripSave('体质', 6, '寒冷'), condition: '豁免失败时，目标在其下回合结束前进行的下一次武器攻击检定具有劣势。' },
  鸣雷破: cantripSave('体质', 6, '雷鸣'),
  虫群孳生: cantripSave('体质', 6, '毒素'),
  魔石术: { attack: ranged, dice: { count: 1, sides: 6, type: '钝击', modifier: 'ability' }, range: '投掷 60 尺' },
  治愈之魂: { noCheck: true, dice: { count: 1, sides: 6, type: '治疗', healing: true, upcastDice: 1, per: '每次治疗' } },
  亡者丧钟: cantripSave('感知', 8, '暗蚀'),
  剑刃爆发: { ...cantripSave('敏捷', 6, '力场'), area: '自身周围 5 尺的其他生物' },
  心灵之楔: { ...cantripSave('智力', 6, '心灵'), condition: '豁免失败时，目标在你下回合结束前的下一次豁免还要减 1d4。' },
  闪电牵引: { ...cantripSave('力量', 8, '闪电'), condition: '豁免失败时拉近至多 10 尺。仅在目标被拉到你 5 尺内时结算伤害。' },
  弹射术: slotSave('敏捷', 3, 8, '钝击', 'none'),
  地颤: { ...slotSave('敏捷', 1, 6, '钝击', 'none'), condition: '豁免失败还会倒地。' },
  史尼洛雪球群: { ...slotSave('敏捷', 3, 6, '寒冷'), area:'5 尺半径球形' },
  阿迦纳萨喷火术: { ...slotSave('敏捷', 3, 8, '火焰'), area:'长 30 尺、宽 5 尺的线形区域' },
  心灵尖刺: slotSave('感知',3,8,'心灵'),
  靡叶生华: { ...slotSave('体质', 2, 6, '暗蚀'), area: '半径 10 尺内指定生物', condition: '治疗另选区域内一人，花费未用的生命骰，掷值合计加你的施法属性调整值。' },
  龙息术: { ...slotSave('敏捷', 3, 6, '吐息'), area: '15 尺锥形', condition: '每次喷吐消耗受术生物的动作。伤害类型在施法时指定。' },
  浓酸球: { save: '敏捷', saveSuccess: 'half', dice: { count: 10, sides: 4, type: '强酸', upcastDice: 2 }, area: '半径 20 尺', condition: '豁免失败的生物在其下回合结束时还受 5d4 强酸伤害。' },
  钢风斩: { attack: melee, dice: { count: 6, sides: 10, type: '力场', per: '每名目标 · 至多 5 名' }, condition: '逐个目标掷命中。攻击全部结束后可传送到其中一名目标附近。' },
  负能量洪流: { save: '体质', saveSuccess: 'half', dice: { count: 5, sides: 12, type: '暗蚀' } },
  突触静止: { save: '智力', saveSuccess: 'half', dice: { count: 8, sides: 6, type: '心灵' }, area: '半径 20 尺', condition: '智力低于 3 不受影响。失败时攻击、属性检定及维持专注的体质豁免减 1d6。' },
  汲能术: { save: '敏捷', dice: { count: 4, sides: 8, type: '暗蚀', upcastDice: 1, per: '每次汲取' }, condition: '首次豁免成功则少掷 2d8 并结束。失败后再次汲取要用动作，无需再做豁免。' },
  幻影巨龙: { save: '智力', saveSuccess: 'half', dice: { count: 7, sides: 6, type: '吐息' }, area: '60 尺锥形', condition: '此处结算吐息。初现时对恐慌的感知豁免单独处理。识破幻象者对吐息的豁免有优势。' },
  灾厄之刃: { attack: melee, criticalFrom: 18, criticalDice: 12, dice: { count: 4, sides: 12, type: '力场', per: '每击 · 每次至多两击' } },
  毕格比之手: { ...slotAttack(melee, 4, 8, '力场', 2), condition: '金刚拳，对巨手周围 5 尺内的目标攻击。' },
  魔邓肯之剑: { ...slotAttack(melee, 3, 10, '力场', 0), condition: '攻击剑刃 5 尺内的目标。' },
  汲血之触: slotAttack(melee, 3, 6, '暗蚀'),
  吸血鬼之触: slotAttack(melee, 3, 6, '暗蚀'),
  风暴法球: { ...slotAttack(ranged, 4, 6, '闪电'), condition: '附赠动作，从球心量 60 尺，目标在球内时有优势。' },
  众星冠冕: { ...slotAttack(ranged, 4, 12, '光耀', 0), condition: '附赠动作，消耗一个光点，射程 120 尺。' },
  光墙术: { ...slotAttack(ranged, 4, 8, '光耀'), condition: '用动作从墙壁射出射线，射程 60 尺，墙身缩短 10 尺。' },
  塔莎心灵鞭: { save: '智力', saveSuccess:'half', dice:{count:3,sides:6,type:'心灵'}, condition:'升环增加目标数。豁免失败还会限制反应及下一回合的行动。' },
  冰刃: { ...slotAttack(ranged,1,10,'穿刺',0), condition:'无论命中与否都须另结算范围爆炸，重击不影响爆炸伤害。' },
  火焰刀: { ...slotAttack(melee,3,6,'火焰'), dice:{count:3,sides:6,type:'火焰',upcastEvery:2,upcastDice:1} },
  脆弱诅咒: { noCheck:true, dice:{count:1,sides:6,type:'暗蚀',per:'每次攻击命中'}, condition:'选择一项属性，目标的该属性检定具有劣势，不影响豁免。' },
  警戒箭阵: {save:'敏捷',saveSuccess:'none',dice:{count:1,sides:6,type:'穿刺',per:'每次触发'}},
  箭如雨下: {save:'敏捷',saveSuccess:'half',dice:{count:3,sides:8,type:'与武器或弹药相同'},area:'60 尺锥形'},
  万箭齐发: {save:'敏捷',saveSuccess:'half',dice:{count:8,sides:8,type:'与武器或弹药相同'},area:'半径 40 尺、高 20 尺的柱形区域'},
  光耀祷词: cantripSave('体质', 6, '光耀'),
  圣火术: { ...cantripSave('敏捷', 8, '光耀'), condition: '目标的这次豁免不受掩护增益。' },
  毒气喷涌: cantripSave('体质', 12, '毒素'),
  恶言相加: cantripSave('感知', 4, '心灵'),
  光亮术: { save: '敏捷', condition: '仅在目标物件由敌对生物穿戴或持握时，该生物才需要豁免。' },
  维生术: { noCheck: true, condition: '触碰一个生命值为 0 的活体生物，使其伤势稳定。' },
  神导术: { noCheck: true, condition: '自愿目标可给一次属性检定加入 1d4。' },
  抵抗术: { noCheck: true, condition: '自愿目标可给一次豁免加入 1d4。' },

  光导箭: slotAttack(ranged, 4, 6, '光耀'),
  致伤术: slotAttack(melee, 3, 10, '暗蚀'),
  繁彩球: { ...slotAttack(ranged, 3, 8, '自选能量'), condition: '施法时选择强酸、寒冷、火焰、闪电、毒素或雷鸣伤害。' },
  致病射线: { ...slotAttack(ranged, 2, 8, '毒素'), save: '体质', condition: '命中后目标再作体质豁免，结果决定是否中毒，伤害照常结算。' },
  巫术箭: { ...slotAttack(ranged, 1, 12, '闪电'), condition: '显示初次命中的伤害。维持连接时，后续每次造成 1d12 闪电伤害。' },
  魔法飞弹: {
    noCheck: true, condition: '飞弹自动命中，可分配给一个或多个目标。每升一环多一枚飞弹。',
    dice: { count: 1, sides: 4, type: '力场', modifier: 1, per: '每枚；基础 3 枚' },
  },
  燃烧之手: slotSave('敏捷', 3, 6, '火焰'),
  雷鸣波: slotSave('体质', 2, 8, '雷鸣'),
  不谐低语: slotSave('感知', 3, 6, '心灵'),
  哈达之臂: slotSave('力量', 2, 6, '暗蚀'),
  炼狱叱喝: slotSave('敏捷', 2, 10, '火焰'),
  棘雹术: {
    ...slotSave('敏捷', 1, 10, '穿刺'),
    condition: '下一次远程武器攻击命中后才触发；原目标及距其 5 尺内的生物分别豁免。',
    dice: { count: 1, sides: 10, type: '穿刺', upcastDice: 1, maxDice: 6 },
  },
  捕获打击: {
    save: '力量', condition: '下一次武器攻击命中后目标才须豁免；大型或更大的目标具有优势。骰值是受束缚期间每回合开始时的伤害。',
    dice: { count: 1, sides: 6, type: '穿刺', upcastDice: 1, per: '每次触发' },
  },
  猎人印记: {
    noCheck: true, condition: '标记后对目标的武器攻击须照常判定命中。此处只掷印记的额外伤害。',
    dice: { count: 1, sides: 6, type: '额外伤害', per: '每次武器命中' },
  },
  治疗祷言: healing(8, 2, '每名目标'),
  群体疗伤术: healing(8, 3, '每名目标'),
  疗伤术: healing(8),
  治愈真言: healing(4),
  睡眠术: { noCheck: true, dice: { count: 5, sides: 8, upcastDice: 2, type: '可影响的生命值' }, condition: '骰值是可影响的生命值总量，按目标当前生命值由低到高扣除。' },
  七彩喷射: { noCheck: true, dice: { count: 6, sides: 10, upcastDice: 2, type: '可影响的生命值' }, condition: '骰值是可影响的生命值总量。' },
  虚假生命: { noCheck: true, dice: { count: 1, sides: 4, modifier: 4, type: '临时生命值' }, condition: '升环时每高一环额外获得 5 点临时生命值。' },
  黯冰狱铠: { noCheck: true, condition: '一环时获得 5 点临时生命值；该护甲仍在时，近战命中你的生物受到 5 点寒冷伤害。两项数值每升一环各 +5。' },
  命令术: { save: '感知' },
  魅惑类人: { save: '感知' },
  化兽为友: { save: '感知' },
  塔莎狂笑术: { save: '感知' },
  灾祸术: { save: '魅力' },
  庇护术: { save: '感知', condition: '对受保护目标发动攻击或有害法术的生物须豁免。' },
  强令对决: { save: '感知' },
  妖火: { save: '敏捷' },
  纠缠术: { save: '力量' },
  油腻术: { save: '敏捷' },
  护盾术: { noCheck: true, condition: '被攻击命中或成为魔法飞弹的目标时施展；护甲等级 +5，并免受魔法飞弹的伤害。' },
  祝福术: { noCheck: true, condition: '受益目标可对每次攻击检定和豁免各加 1d4。' },

  粉碎音波: { ...slotSave('体质', 3, 8, '雷鸣'), area: '10 尺半径球形' },
  月华之光: { ...slotSave('体质', 2, 10, '光耀'), condition: '生物在回合内首次进入光柱或在其中开始回合时进行豁免。' },
  炽焰法球: { ...slotSave('敏捷', 2, 6, '火焰'), condition: '目标被法球撞到，或在离法球 5 尺内结束回合时豁免。' },
  匕首之云: { noCheck: true, dice: { count: 4, sides: 4, type: '挥砍', upcastDice: 2 }, condition: '生物在回合内首次进入区域或在其中开始回合时受伤。' },
  灼热射线: { attack: ranged, dice: { count: 2, sides: 6, type: '火焰', per: '每束；基础 3 束' }, condition: '每束分别进行攻击检定。每升一环增加一束。' },
  灵体武器: { attack: melee, dice: { count: 1, sides: 8, type: '力场', modifier: 'ability', upcastDice: 1, upcastEvery: 2 }, condition: '攻击虚幻武器 5 尺内的目标。' },
  定身类人: { save: '感知' },
  暗示术: { save: '感知' },
  魅影之力: { save: '智力' },
  '目盲术/耳聋术': { save: '体质' },
  蛛网术: { save: '敏捷' },

  火球术: { ...slotSave('敏捷', 8, 6, '火焰'), area: '20 尺半径球形' },
  闪电束: slotSave('敏捷', 8, 6, '闪电'),
  召雷术: { ...slotSave('敏捷', 3, 10, '闪电'), condition: '显示通常情况下的伤害。利用户外既有风暴时，伤害额外增加 1d10。' },
  灵体卫士: { ...slotSave('感知', 3, 8, '光耀或暗蚀'), condition: '伤害类型依施法者阵营而定；生物首次进入区域或在其中开始回合时豁免。' },
  群体治愈真言: healing(4, 1, '每名目标'),
  冰风暴: { save: '敏捷', saveSuccess: 'half', condition: '分别造成 2d8 钝击和 4d6 寒冷伤害；升环只增加钝击伤害。' },
  寒冰锥: slotSave('体质', 8, 8, '寒冷'),
  解离术: { save: '敏捷', saveSuccess: 'none', dice: { count: 10, sides: 6, type: '力场', modifier: 40, upcastDice: 3 } },
}

const classCasting: Record<string, [id: string, ability: string]> = {
  法师: ['wizard', 'INT'], 术士: ['sorcerer', 'CHA'], 魔契师: ['warlock', 'CHA'], 邪术师: ['warlock', 'CHA'],
  吟游诗人: ['bard', 'CHA'], 牧师: ['cleric', 'WIS'], 德鲁伊: ['druid', 'WIS'],
  圣武士: ['paladin', 'CHA'], 游侠: ['ranger', 'WIS'],
}

const ancestorDamage: Record<string, string> = {
  黑龙: '强酸', 赤铜龙: '强酸', 蓝龙: '闪电', 青铜龙: '闪电',
  黄铜龙: '火焰', 金龙: '火焰', 红龙: '火焰', 绿龙: '毒素', 银龙: '寒冷', 白龙: '寒冷',
}

function spellOrigin(card: CharacterDetail, known: SheetSpell) {
  const note = known.note ?? ''
  const featParts = note.split(' · ')
  if (featParts[0] === '专长') {
    const klass = classCasting[featParts[2]]
    return { ability: klass?.[1], source: featParts.slice(1).join(' · '), fixed: true, casterId: klass?.[0] }
  }
  if (note.includes('高等精灵') || (note.includes('种族') && card.subraceName === '高等精灵')) {
    return { ability: 'INT', source: note, fixed: true }
  }
  if (note.includes('种族') && ['卓尔', '提夫林'].some(name => note.includes(name))) {
    return { ability: 'CHA', source: note, fixed: true }
  }
  if (note.includes('种族')) return { ability: undefined, source: note, fixed: true }
  if (note === '自然侍僧') return { ability: 'WIS', source: note, fixed: true }
  if (card.subclassName === '奥法骑士' || card.subclassName === '诡术师') {
    return { ability: 'INT', source: card.subclassName, fixed: false, casterId: card.subclassName === '奥法骑士' ? 'fighter' : 'rogue' }
  }
  const klass = classCasting[card.className ?? '']
  const ritualOnly = ['链之魔契', '远古奥秘之书'].includes(note) && known.level > 0
  return { ability: klass?.[1], source: note || card.className, fixed: ritualOnly || note === '玄奥秘法', casterId: klass?.[0] }
}

export function signedSpellValue(value: number): string {
  return value >= 0 ? `+${value}` : String(value)
}

export function spellCasting(card: CharacterDetail, known: SheetSpell, spell: SpellOption | undefined, selectedSlot?: number, wounded = false, storm = false, undead = false) {
  const rule: CastingRule = undead && known.name === '负能量洪流'
    ? { noCheck: true, dice: { count: 5, sides: 12, type: '临时生命值' }, condition: '亡灵无需豁免，获得掷值一半的临时生命值。' }
    : rules[spell?.name ?? known.name]
  const origin = spellOrigin(card, known)
  const abilityLabel = origin.ability ? abilityNames[origin.ability] : undefined
  const ability = origin.ability ? card.sheet.attributes.find(item => item.key === origin.ability || item.label === abilityLabel) : undefined
  const modifier = ability ? Math.floor((ability.value - 10) / 2) : undefined
  const savedProficiency = card.sheet.combat?.proficiencyBonus
  const proficiency = savedProficiency && savedProficiency > 0
    ? savedProficiency : card.level > 0 ? 2 + Math.floor((card.level - 1) / 4) : undefined
  const attackBonus = modifier !== undefined && proficiency !== undefined ? proficiency + modifier : undefined
  const dc = attackBonus !== undefined ? 8 + attackBonus : undefined

  const maxSlot = origin.casterId ? spellProgression(origin.casterId, card.subclassName ?? '', card.level, 1, modifier ?? 0).maxLevel : 0
  const pact = known.level > 0 && !origin.fixed && origin.casterId === 'warlock' && maxSlot >= known.level
  const baseSlot = pact ? maxSlot : known.level
  const canUpcast = known.level > 0 && !origin.fixed && !pact && maxSlot > known.level
  const slots = canUpcast ? Array.from({ length: maxSlot - known.level + 1 }, (_, index) => known.level + index) : [baseSlot]
  const slot = selectedSlot !== undefined && slots.includes(selectedSlot) ? selectedSlot : baseSlot

  const effect = wounded && known.name === '亡者丧钟' && rule?.dice
    ? { ...rule.dice, sides: 12 } : rule?.dice
  const life = effect?.healing && card.subclassName === '生命领域'
  const maximize = life && card.level >= 17
  const selfHealing = life && card.level >= 6 && known.level > 0 ? slot + 2 : 0
  let dice
  if (effect && (effect.modifier !== 'ability' || modifier !== undefined)) {
    const tier = 1 + Number(card.level >= 5) + Number(card.level >= 11) + Number(card.level >= 17)
    const scale = effect.characterScaling === 'dice' ? tier - 1 : 0
    const upcast = Math.floor(Math.max(0, slot - known.level) / (effect.upcastEvery ?? 1))
    const count = Math.min(effect.maxDice ?? Infinity, effect.count + scale + upcast * (effect.upcastDice ?? 0) +
      Number(storm && known.name === '召雷术'))
    const bonuses: { label: string; value: number }[] = []
    if (effect.modifier === 'ability' && modifier !== undefined) bonuses.push({ label: '施法属性调整值', value: modifier })
    if (typeof effect.modifier === 'number') bonuses.push({ label: '法术固定加值', value: effect.modifier })
    if (known.name === '虚假生命' && upcast) bonuses.push({ label: '升环', value: upcast * 5 })
    const invocations = Object.entries(card.sheet.featureChoices ?? {}).filter(([key]) => key.startsWith('invocations:'))
    if (known.name === '魔能爆' && modifier !== undefined &&
      invocations.some(([, choices]) => choices?.split('|').includes('苦痛魔爆'))) {
      bonuses.push({ label: '苦痛魔爆', value: modifier })
    }
    if (!known.level && !origin.fixed && origin.casterId === 'cleric' && !effect.healing &&
      ['光明领域', '知识领域'].includes(card.subclassName ?? '') && card.level >= 8 && (modifier ?? 0) > 0) {
      bonuses.push({ label: '强力施法', value: modifier ?? 0 })
    }
    if (life && known.level > 0) {
      bonuses.push({ label: '生命门徒', value: slot + 2 })
    }
    if (!effect.per && spell?.school === '塑能' && card.subclassName === '塑能学派' &&
      origin.casterId === 'wizard' && !origin.fixed && card.level >= 10 && (modifier ?? 0) > 0 && !effect.healing) {
      bonuses.push({ label: '强效塑能', value: modifier ?? 0 })
    }
    const ancestor = card.sheet.featureChoices?.['draconicAncestor:1'] ?? ''
    if (!effect.per && origin.casterId === 'sorcerer' && card.subclassName === '龙族血脉' &&
      card.level >= 6 && (modifier ?? 0) > 0 && ancestorDamage[ancestor] === effect.type) {
      bonuses.push({ label: '元素亲和', value: modifier ?? 0 })
    }
    const flat = bonuses.reduce((total, bonus) => total + bonus.value, 0)
    const expression = `${count}d${effect.sides}${flat ? signedSpellValue(flat) : ''}`
    let per = effect.per
    if (known.name === '治愈之魂' && modifier != null) per = '每次治疗 · 至多 ' + Math.max(2, modifier + 1) + ' 次'
    if (known.name === '警戒箭阵') per = '每次触发 · 共 ' + (4 + 2 * upcast) + ' 支弹药'
    if (known.name === '塔莎心灵鞭') per = '每名目标 · 至多 ' + (1 + upcast) + ' 名'
    if (known.name === '靡叶生华') per = '可花费至多 ' + (1 + upcast) + ' 颗生命骰'
    if (effect.characterScaling === 'beams') per = `每束；本次 ${tier} 束`
    if (known.name === '魔法飞弹') per = `每枚；本次 ${3 + upcast} 枚`
    if (known.name === '灼热射线') per = `每束；本次 ${3 + upcast} 束`
    dice = { ...effect, count, flat, expression, per, bonuses, min: Math.max(0, (maximize ? count * effect.sides : count) + flat), max: Math.max(0, count * effect.sides + flat) }
  }

  const sniper = rule?.attack && readFeats(card.sheet.featureChoices ?? {}).some(f=>f.id==='spell-sniper')
  const range = rule?.range || spell?.range
  return {
    maximize, selfHealing, rule, origin, ability, abilityLabel, modifier, proficiency, attackBonus, dc, dice, slot, slots, pact,
    range: sniper && range && /^\d+\s*尺$/.test(range) && known.name !== '魔石术' ? (parseInt(range) * 2) + ' 尺（法术射手）' : range,
  }
}
