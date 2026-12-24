import type { CharacterDetail } from '../api/types'
import { orderSpellEntries } from './spellOrder'
import { careerChoices, splitCareerPicks } from './careerChoices'
import { abilityNames, readFeats } from './feats'
import { sorceryPointMaximum, spellRankLabel, spellSlotsForClass } from './spellProgression'

export interface CardResource {
  key: string
  spell?: { name: string; level: number }
  label: string
  description: string
  maximum: number | null
  current: number | null
  unit?: string
  sources?: string[]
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

export const classicHitDie = (name: string) => hitDice[classIds[name]]

const descriptions = {
  action: '你在自己回合通常有一个动作，可以用来攻击、施法、疾走、撤离或协助同伴。',
  'bonus-action': '只有写明可用附赠动作的法术、特性或其他规则才可用它。自己回合最多用一次。',
  reaction: '满足触发条件时，可以立刻作出反应，例如发动借机攻击。用过后，要到自己下个回合开始才能再用。',
  movement: '你在自己回合可以移动的距离，通常等于速度。可以将这段距离分在动作前后使用。',
  'hit-points': '记录角色当前能承受多少伤害。受伤时从当前生命值扣除，治疗时恢复，通常不能超过生命上限。',
  'hit-dice': '短休结束时，可以花费生命骰来恢复生命值，每枚骰子的结果加上体质调整值，最低恢复 0 点。长休会恢复已花费的生命骰，最多恢复总数的一半，向下取整且至少一枚。',
  inspiration: 'DM 可以授予你灵感。消耗一次灵感，可让一次攻击检定、属性检定或豁免获得优势，也可以把它交给其他玩家角色。',
  rage: '野蛮人用附赠动作进入狂暴。未穿重甲时，以力量进行的近战武器攻击会造成额外伤害，力量检定和豁免具有优势，并抵抗钝击、穿刺和挥砍伤害。有次数限制时，完成长休后恢复。',
  'bardic-inspiration': '用附赠动作给 60 尺内能听见你的另一个生物一枚激励骰。它能在 10 分钟内把骰值加到一次攻击检定、属性检定或豁免中。',
  'channel-divinity': '消耗一次引导神力，发动职业、神圣领域或誓言赋予的效果，例如牧师的驱散亡灵。各效果共用这些次数，完成短休或长休后恢复。',
  'divine-intervention': '用动作请求神祇出手帮忙。成功后须等七天才能再用，失败后须完成长休才能再试。',
  'warding-flare': '当你能看见的生物在 30 尺内攻击你时，可以用反应使它的攻击检定具有劣势。完成长休后恢复，六级起也可以保护别人。',
  'wrath-of-the-storm': '当你看见 5 尺内的生物命中你时，可以用反应迫使它进行敏捷豁免，造成闪电或雷鸣伤害。完成长休后恢复。',
  'war-priest': '执行攻击动作后，可消耗一次战争祭司，用附赠动作发动一次武器攻击。完成长休后恢复。',
  'corona-of-light': '用动作开启持续 1 分钟的日光光环。处在光环强光中的敌人，对抗造成火焰或光耀伤害的法术时，豁免具有劣势。',
  'wild-shape': '德鲁伊可变成见过的野兽。形态受职业等级和结社限制，有次数限制时，完成短休或长休后恢复。',
  'natural-recovery': '结束短休时可以恢复耗掉的法术位。恢复的环数总和最多是德鲁伊等级的一半，向上取整，且只能恢复五环及以下的法术位。完成长休后才能再用。',
  'second-wind': '用附赠动作给自己恢复 1d10 加战士等级的生命值。完成短休或长休后恢复使用次数。',
  'action-surge': '让你在自己的回合多做一个动作，即使还有剩余次数，同一回合也只能用一次。完成短休或长休后恢复。',
  indomitable: '让你重掷一次失败的豁免，必须采用新结果。完成长休后恢复。',
  'superiority-dice': '发动战技时花费卓越骰，根据战技把骰值用于额外伤害、加值或其他效果。完成短休或长休后恢复。',
  ki: '武僧可消耗气来发动疾风连击、坚强防御、迅步疾风等特性。短休或长休期间至少冥想 30 分钟，休息结束时恢复。',
  'wholeness-of-body': '用动作给自己恢复等于武僧等级三倍的生命值。完成长休后恢复使用次数。',
  'divine-sense': '用动作感知 60 尺内未处于全身掩护中的天族、邪魔或亡灵，也能感知被祝圣或亵渎的地点或物件。完成长休后恢复。',
  'lay-on-hands': '圣武士可用动作触碰生物，从圣疗池分配点数恢复其生命值，也可花费 5 点治愈一种疾病或解除一种毒素。完成长休后补满。',
  'cleansing-touch': '用动作触碰自己或一位自愿的生物，结束其身上的一个法术。次数等于魅力调整值，至少一次，长休后恢复。',
  'undying-sentinel': '当伤害会令你降至 0 点生命值，却没有使你当场死亡时，可改为保留 1 点生命值。完成长休后恢复使用次数。',
  'holy-nimbus': '用动作放出神圣光环，伤害在光中开始回合的敌人，并强化你对邪魔和亡灵法术的豁免。完成长休后恢复使用次数。',
  'elder-champion': '用动作变身一分钟，在每个自己回合开始时恢复生命值，并可加快圣武士法术的施放。完成长休后恢复使用次数。',
  'avenging-angel': '用动作化为复仇天使，获得飞行速度和使敌人恐慌的灵光。完成长休后恢复使用次数。',
  'foe-slayer': '每个自己的回合可用一次，将感知调整值加到对宿敌的一次攻击检定或伤害掷骰上。',
  'sneak-attack': '满足优势或有盟友在目标身旁等条件时，用灵巧武器或远程武器命中可附加偷袭伤害。每个回合最多一次，包括其他生物的回合。',
  'spell-thief': '用反应尝试抵消一道对你施放或将你纳入范围的法术。施法者豁免失败时，该法术对你失效，符合条件的法术还可被你暂时学会。完成长休后恢复。',
  'stroke-of-luck': '把一次射程内的攻击失手改为命中，或把一次失败的属性检定的 d20 结果视作 20。完成短休或长休后恢复。',
  'sorcery-points': '2 级起，术士可以用附赠动作在术法点和法术位之间转换。3 级习得超魔法后，也可用术法点强化法术。完成长休后恢复全部术法点。',
  'tides-of-chaos': '让自己的一次攻击检定、属性检定或豁免获得优势。完成长休后恢复，DM 也可借一次狂野魔法浪涌提前恢复它。',
  'fey-presence': '用动作展现妖精的威仪，让附近未通过感知豁免的生物被魅惑或陷入恐慌。完成短休或长休后恢复使用次数。',
  'misty-escape': '受到伤害时，可以用反应隐形，并传送到 60 尺内可见的空位。完成短休或长休后恢复使用次数。',
  'dark-delirium': '用动作将感知豁免失败的目标拖入幻境，由你选择让它被魅惑或陷入恐慌。完成短休或长休后恢复使用次数。',
  'dark-ones-own-luck': '可在知道成败前，把一枚 d10 加到自己的一次属性检定或豁免上。完成短休或长休后恢复。',
  'hurl-through-hell': '攻击命中时，可以把目标短暂送往下层位面。目标回来时，若它并非邪魔，会受到心灵伤害。完成长休后恢复使用次数。',
  'entropic-ward': '被攻击时，用反应让这次攻击检定具有劣势。若对方失手，你下次对它的攻击可获得优势。完成短休或长休后恢复。',
  'eldritch-master': '花一分钟向宗主祈求，恢复已消耗的全部契约法术位。完成长休后才能再次使用。',
  'arcane-recovery': '每天一次，结束短休时可恢复已消耗的法术位。恢复的环数之和最多是法师等级的一半，向上取整，且只能恢复五环及以下的法术位。',
  'arcane-ward': '这是防护学派护盾剩余的生命值。护盾先替你承受伤害，之后每施展一道一环或更高环的防护法术，都能补充护盾。',
  'benign-transposition': '用动作传送到附近的空位，或和同意换位的小型或中型生物交换位置。完成长休或再施放一道一环及以上的咒法法术后恢复。',
  portent: '长休后预先掷好的 d20。你或可见生物做攻击检定、属性检定或豁免前，可以花费一枚预兆骰替换其掷骰结果。每个回合最多使用一枚。',
  shapechanger: '无需法术位对自身施放变形术，限挑战等级不超过 1 的野兽。短休或长休后恢复。普通施放仍须准备并消耗法术位。',
  'third-eye': '用动作选择一种强化感官，例如黑暗视觉、看见无形物体或读懂文字。效果持续到你失能或完成短休或长休，完成休息后可以重新选择。',
  'illusory-self': '当可见生物攻击你时，用反应制造替身，让这次攻击自动失手。完成短休或长休后恢复。',
  overchannel: '让一道一至五环、能造成伤害的法师法术直接造成最大伤害。每次长休后的首次使用没有反噬，之后再用会使自己受到暗蚀伤害。',
  'breath-weapon': '龙裔可以用动作喷吐血统赋予的能量，伤害范围内未能及时躲避或抵抗的生物。完成短休或长休后恢复。',
  'relentless-endurance': '半兽人被伤害降到 0 点生命值且没有当场死亡时，可改为保留 1 点生命值。完成长休后恢复使用次数。',
  'luck-points': '花费一个幸运点，为自己的一次攻击检定、属性检定或豁免多掷一枚 d20 并选择结果，也可以干预对你的攻击检定。完成长休后恢复。',
} satisfies Record<string, string>

interface FeatureResource {
  key: keyof typeof descriptions
  label: string
  level: number
  subclass?: string
  uses?: (level: number, modifier: (ability: string) => number | undefined) => number | null | undefined
  dice?: (level: number) => string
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
    { key: 'bardic-inspiration', label: '诗人激励', level: 1, uses: (_, mod) => abilityUses(mod('CHA'), 1),
      dice: level => level >= 15 ? 'd12' : level >= 10 ? 'd10' : level >= 5 ? 'd8' : 'd6' },
  ],
  cleric: [
    { key: 'channel-divinity', label: '引导神力', level: 2, uses: level => level >= 18 ? 3 : level >= 6 ? 2 : 1 },
    { key: 'divine-intervention', label: '神圣干预', level: 10 },
    { key: 'warding-flare', label: '守御闪光', subclass: '光明领域', level: 1, uses: (_, mod) => abilityUses(mod('WIS'), 1) },
    { key: 'wrath-of-the-storm', label: '风暴狂怒', subclass: '风暴领域', level: 1, uses: (_, mod) => abilityUses(mod('WIS'), 1) },
    { key: 'war-priest', label: '战争祭司', subclass: '战争领域', level: 1, uses: (_, mod) => abilityUses(mod('WIS'), 1) },
    { key: 'corona-of-light', label: '光冕', subclass: '光明领域', level: 17, uses: () => null },
  ],
  druid: [
    { key: 'wild-shape', label: '荒野变形', level: 2, uses: level => level === 20 ? null : 2 },
    { key: 'natural-recovery', label: '自然恢复', subclass: '大地结社', level: 2 },
  ],
  fighter: [
    { key: 'second-wind', label: '回气', level: 1 },
    { key: 'action-surge', label: '动作如潮', level: 2, uses: level => level >= 17 ? 2 : 1 },
    { key: 'indomitable', label: '不屈', level: 9, uses: level => level >= 17 ? 3 : level >= 13 ? 2 : 1 },
    { key: 'superiority-dice', label: '卓越骰', subclass: '战斗大师', level: 3, uses: level => level >= 15 ? 6 : level >= 7 ? 5 : 4,
      dice: level => level >= 18 ? 'd12' : level >= 10 ? 'd10' : 'd8' },
  ],
  monk: [
    { key: 'ki', label: '气', level: 2, uses: level => level },
    { key: 'wholeness-of-body', label: '混元体', subclass: '散打宗', level: 6 },
  ],
  paladin: [
    { key: 'divine-sense', label: '神圣感知', level: 1, uses: (_, mod) => abilityUses(mod('CHA'), 0, 1) },
    { key: 'lay-on-hands', label: '圣疗', level: 1, uses: level => level * 5 },
    { key: 'channel-divinity', label: '引导神力', level: 3 },
    { key: 'cleansing-touch', label: '净化之触', level: 14, uses: (_, mod) => abilityUses(mod('CHA'), 1) },
    { key: 'undying-sentinel', label: '不灭哨卫', subclass: '古贤之誓', level: 15 },
    { key: 'holy-nimbus', label: '至圣光轮', subclass: '奉献之誓', level: 20 },
    { key: 'elder-champion', label: '上古斗士', subclass: '古贤之誓', level: 20 },
    { key: 'avenging-angel', label: '复仇天使', subclass: '复仇之誓', level: 20 },
  ],
  ranger: [
    { key: 'foe-slayer', label: '屠灭众敌', level: 20 },
  ],
  rogue: [
    { key: 'sneak-attack', label: '偷袭', level: 1, dice: level => `${Math.ceil(level / 2)}d6` },
    { key: 'spell-thief', label: '法术窃贼', subclass: '诡术师', level: 17 },
    { key: 'stroke-of-luck', label: '幸运一击', level: 20 },
  ],
  sorcerer: [
    { key: 'sorcery-points', label: '术法点', level: 2, uses: sorceryPointMaximum },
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
    { key: 'shapechanger', label: '变形生物', subclass: '变化学派', level: 10 },
    { key: 'third-eye', label: '天眼通', subclass: '预言学派', level: 10 },
    { key: 'illusory-self', label: '幻影化形', subclass: '幻术学派', level: 10 },
    { key: 'overchannel', label: '超限导能（安全次数）', subclass: '塑能学派', level: 14 },
  ],
}

const limitedInvocations = new Set(['惑人低语', '恐惧箴言', '混沌手下', '心灵泥沼', '重塑血肉', '凶兆符记', '五运窃贼'])
const invocationDescriptions = new Map(careerChoices.find(rule => rule.id === 'invocations')?.options
  ?.map(option => [option.name, option.description]))

function inspirationRules(level: number, college?: string | null): string {
  const rules = ['每个生物同时只能持有一枚。', level >= 5 ? '完成短休或长休后恢复。' : '完成长休后恢复。']
  if (level >= 3 && college === '勇气学院') rules.push('战斗激励也可加到武器伤害掷骰，或用反应加到对一次攻击的 AC。')
  if (level >= 3 && college === '逸闻学院') rules.push('语出惊人可用反应扣减敌人的攻击、属性检定或伤害掷骰。')
  if (level >= 14 && college === '逸闻学院') rules.push('超凡技艺可将激励骰加到自己的属性检定。')
  if (level >= 20) rules.push('掷先攻时若没有激励骰，恢复一枚。')
  return rules.join('')
}

function wildShapeRules(level: number, moon: boolean): string {
  const cr = moon ? Math.max(1, Math.floor(level / 3)) : level >= 8 ? 1 : level >= 4 ? '1/2' : '1/4'
  const movement = level < 4 ? '不能有飞行或游泳速度' : level < 8 ? '不能有飞行速度' : '可以有游泳和飞行速度'
  const casting = level < 18 ? '变形后不能施法，但可维持专注。'
    : level < 20 ? '可施展无需材料成分的德鲁伊法术。'
    : '施展德鲁伊法术可忽略言语、姿势和无标价且不消耗的材料成分。'
  return [
    `可变成见过的挑战等级至多 ${cr} 的野兽，${movement}。每次至多持续 ${Math.floor(level / 2)} 小时。`,
    moon ? '可用动作或附赠动作变形。变形中可用附赠动作消耗一个法术位，每环恢复 1d8 点生命值。' : '用动作变形。',
    moon && level >= 6 ? '野兽形态攻击在克服抗性和免疫时视为魔法攻击。' : '',
    moon && level >= 10 ? '可同时消耗两次变为气、土、火或水元素。' : '',
    casting,
  ].join('')
}

export function cardResources(card: CharacterDetail, canUseBonus: boolean): CardResource[] {
  if (card.systemCode !== 'dnd5e') return []

  const resources: CardResource[] = []
  const { sheet, level, raceName, subraceName, subclassName } = card
  const classId = classIds[card.className ?? ''] ?? ''
  const choices = sheet.featureChoices ?? {}
  const add = (key: string, label: string, maximum: number | null, description: string, unit?: string, startingValue = maximum) => {
    resources.push({ key, label, maximum, description, unit, current: sheet.resourceValues?.[key] ?? startingValue })
  }
  const addSpell = (level: number, name: string, key: string, label: string, maximum: number, description: string) => {
    resources.push({ key, label, maximum, description, current: sheet.resourceValues?.[key] ?? maximum, spell: { name, level } })
  }
  const modifier = (ability: string) => {
    const score = sheet.attributes.find(attribute => attribute.key === ability || attribute.label === abilityNames[ability])
    return score ? Math.floor((score.value - 10) / 2) : undefined
  }

  add('action', '动作', 1, descriptions.action)
  if (canUseBonus) add('bonus-action', '附赠动作', 1, descriptions['bonus-action'])
  add('reaction', '反应', 1, descriptions.reaction)
  if (sheet.combat?.speed > 0) add('movement', '移动', sheet.combat.speed, descriptions.movement, '尺')
  if (sheet.combat?.hitPoints > 0) add('hit-points', '生命值', sheet.combat.hitPoints, descriptions['hit-points'])
  if (hitDice[classId] && level > 0) add('hit-dice', `生命骰 d${hitDice[classId]}`, level, descriptions['hit-dice'])
  add('inspiration', '灵感', 1, descriptions.inspiration, undefined, 0)

  spellSlotsForClass(classId, subclassName ?? '', level).forEach((count, index) => {
    if (!count) return
    const rank = spellRankLabel(index + 1)
    if (classId === 'warlock') {
      addSpell(index + 1, '', 'pact-slots', rank + '契约法术位', count, `魔契师通过契约魔法获得的施法额度。这些法术位都是${rank}，用来施放${rank}或更低环的法术。完成短休或长休后恢复。`)
    } else {
      const spells = index === 0 ? '一环法术' : `${rank}或更低环的法术`
      addSpell(index + 1, '', `spell-slots:${index + 1}`, rank + '法术位', count, `${rank}的施法额度。施放需要法术位的${spells}时，可以消耗一格。用较高环的法术位施放时，部分法术会增强。完成长休后全部恢复。`)
    }
  })

  for (const feature of features[classId] ?? []) {
    if (level < feature.level || (feature.subclass && feature.subclass !== subclassName)) continue
    const maximum = feature.uses ? feature.uses(level, modifier) : 1
    if (maximum === undefined) continue
    const description = descriptions[feature.key] + (feature.key === 'wild-shape'
      ? wildShapeRules(level, subclassName === '月亮结社')
      : feature.key === 'natural-recovery' ? `本级可恢复合计至多 ${Math.ceil(level / 2)} 环。`
      : feature.key === 'bardic-inspiration' ? inspirationRules(level, subclassName) : '')
    const label = feature.dice ? `${feature.label} ${feature.dice(level)}` : feature.label
    add(feature.key, label, maximum, description)
  }

  if (classId === 'warlock') {
    for (let rank = 6; rank <= 9 && level >= rank * 2 - 1; rank++) {
      const spell = sheet.spells?.find(item => item.level === rank && item.note === '玄奥秘法')
      const name = spell?.name ?? `选定的${spellRankLabel(rank)}法术`
      addSpell(rank, name, `mystic-arcanum:${rank}`, spell?.name ? `玄奥秘法 · ${spell.name}` : `${spellRankLabel(rank)}玄奥秘法`, 1,
        `宗主赐予你的一次施法机会。可以用于施放${name}，不消耗法术位，完成长休后恢复。`)
    }
    const invocations = new Set(Object.entries(choices).filter(([key]) => key.startsWith('invocations:'))
      .flatMap(([, value]) => splitCareerPicks(value)))
    for (const name of invocations) {
      const description = invocationDescriptions.get(name)
      if (limitedInvocations.has(name) && description) add(`invocation:${name}`, name, 1, description)
    }
  }

  if (classId === 'wizard' && level >= 20) {
    const signatures = splitCareerPicks(choices['signatureSpells:20'])
    if (signatures.length) {
      for (const name of signatures) {
        addSpell(3, name, `signature:${name}`, `招牌法术 · ${name}`, 1, `可以按三环施放${name}一次，不消耗法术位。完成短休或长休后恢复。`)
      }
    } else {
      addSpell(3, '', 'signature-spells', '招牌法术', 2, '法师选定的两道三环招牌法术各有一次免费施放机会。完成短休或长休后，各自恢复一次。')
    }
  }

  if (raceName === '龙裔') add('breath-weapon', '吐息武器', 1, descriptions['breath-weapon'])
  if (raceName === '半兽人') add('relentless-endurance', '坚韧不屈', 1, descriptions['relentless-endurance'])
  if (raceName === '提夫林' || ['卓尔', '黑暗精灵', '卓尔精灵'].includes(subraceName ?? '')) {
    if (level >= 3) {
      const name = raceName === '提夫林' ? '炼狱叱喝' : '妖火'
      addSpell(1, name, 'ancestry-spell:3', name, 1, `种族特性提供的一次施法机会，可免费施放${name}。完成长休后恢复。`)
    }
    if (level >= 5) addSpell(2, '黑暗术', 'ancestry-spell:5', '黑暗术', 1, '种族特性提供的一次施法机会，可免费施放黑暗术。完成长休后恢复。')
  }
  for (const feat of readFeats(choices)) {
    if (feat.id === 'lucky') add('luck-points', '幸运点', 3, descriptions['luck-points'])
    if (feat.id === 'martial-adept') {
      const die = resources.find(item => item.key === 'superiority-dice')
      if (die && die.maximum !== null) {
        die.maximum++
        die.current = sheet.resourceValues?.[die.key] ?? die.maximum
      } else add('superiority-dice', '卓越骰', 1, descriptions['superiority-dice'])
    }
    if (feat.id === 'magic-initiate') {
      const name = feat.choices.spells?.[0]
      addSpell(1, name ?? '', 'magic-initiate', name ? `魔法学徒 · ${name}` : '魔法学徒', 1,
        `魔法学徒专长提供的一次施法机会。可按一环施放${name ?? '该专长选定的一环法术'}，不消耗法术位，完成长休后恢复。`)
    }
  }
  return resources
}

/** 比较资源上限；玩家手动记录的剩余量与升级预览无关。 */
export function resourceGains(before: CharacterDetail, after: CharacterDetail) {
  const previous = new Map(cardResources(before, false).map(resource => [resource.key, resource]))
  return orderSpellEntries(cardResources(after, false), row => row.spell).flatMap(resource => {
    const old = previous.get(resource.key)
    if (old?.label === resource.label && old.maximum === resource.maximum) return []
    const maximum = resource.maximum ?? '不限'
    let text = old ? `${resource.label}上限 ${old.maximum ?? '不限'} → ${maximum}` : `获得${resource.label}（上限 ${maximum}）`
    if (old && old.label !== resource.label) {
      text = `${old.label}（${old.maximum ?? '不限'}） → ${resource.label}（${maximum}）`
    }
    if (!old && resource.key === 'sorcery-points') {
      text = `习得魔力泉涌，获得 ${maximum} 点术法点。可用附赠动作在术法点和法术位之间转换，长休后恢复全部术法点。`
    }
    return [{ key: resource.key, label: resource.label, description: resource.description, text }]
  })
}
