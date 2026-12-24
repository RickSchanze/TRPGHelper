import { isBookSpell, isPrepared } from './wizardSpells'
import type { CharacterDetail, SheetSpell, SpellOption } from '../api/types'
import { splitCareerPicks } from './careerChoices'
import { dualWieldEligible, equipmentWeapon } from './dndEquipment'
import { readFeats } from './feats'
import { compareSpells } from './spellOrder'
import { spellLevelLabel } from './spellProgression'

type Timing = 'action' | 'movement' | 'bonus' | 'reaction'

export interface CardAction {
  name: string
  description?: string
  from?: string
  spell?: SheetSpell
}

const actionLabels: Record<Timing, string> = {
  action: '动作', movement: '移动', bonus: '附赠动作', reaction: '反应',
}

const basicActions: Record<Timing, CardAction[]> = {
  action: [
    { name: '攻击', description: '可用武器或徒手发动攻击。擒抱与推撞可替代攻击动作中的一次攻击。' },
    { name: '疾走', description: '本回合获得等同当前速度的额外移动力。' },
    { name: '撤离', description: '本回合余下的移动通常不会引发借机攻击。' },
    { name: '回避', description: '直到你下回合开始前，可见敌人攻击你时具有劣势，你的敏捷豁免具有优势。失能或速度降为 0 时效果结束。' },
    { name: '协助', description: '可让同伴在一次相关的检定中获得优势，也可协助其攻击你身边 5 尺内的目标。' },
    { name: '躲藏', description: '情境允许躲藏时，进行敏捷（隐匿）检定。' },
    { name: '预备', description: '先指定一个可察觉的触发条件及相应行动，在下回合前触发时可用反应执行。' },
    { name: '搜索', description: '主动搜寻目标，DM 可以要求感知（察觉）或智力（调查）检定。' },
    { name: '使用物件', description: '需要花费动作的物件互动可以用此动作执行。' },
  ],
  movement: [
    { name: '行走', description: '在自己的回合内花费移动力。可以把移动分在动作前后。' },
    { name: '跳跃', description: '跳跃花费移动力。助跑跳远的最大距离等于力量值（尺），立定跳远减半。' },
    { name: '攀爬', description: '没有攀爬速度时，每攀爬 1 尺通常消耗 2 尺移动力。' },
    { name: '游泳', description: '没有游泳速度时，每游 1 尺通常消耗 2 尺移动力。' },
    { name: '匍匐', description: '倒地时可以匍匐，每移动 1 尺通常消耗 2 尺移动力。' },
    { name: '起立', description: '从倒地起身通常花费相当于速度一半的移动力。' },
  ],
  bonus: [],
  reaction: [
    { name: '借机攻击', description: '当你看得见的敌人即将离开你的触及范围时，可用反应发动一次近战攻击。撤离、传送和某些被迫移动可以避免触发。' },
  ],
}

interface ClassAction extends CardAction {
  timing: Timing
  level: number
  subclass?: string
}

const classActions: Record<string, ClassAction[]> = {
  野蛮人: [
    { timing: 'bonus', level: 1, name: '狂暴', description: '在自己回合用附赠动作进入狂暴，须有剩余使用次数。' },
    { timing: 'bonus', level: 3, subclass: '狂战士道途', name: '狂怒', description: '选择进入狂怒后，从后续回合起可用附赠动作发动一次近战武器攻击。' },
    { timing: 'action', level: 10, subclass: '狂战士道途', name: '威吓' },
    { timing: 'reaction', level: 14, subclass: '狂战士道途', name: '报偿' },
  ],
  吟游诗人: [
    { timing: 'bonus', level: 1, name: '诗人激励' },
    { timing: 'reaction', level: 3, subclass: '逸闻学院', name: '语出惊人', description: '60 尺内可见生物进行攻击、属性检定或伤害掷骰时，消耗一枚激励骰扣减结果。目标须能听见你且不免疫魅惑。' },
    { timing: 'action', level: 6, name: '反迷惑' },
    { timing: 'bonus', level: 14, subclass: '勇气学院', name: '战斗魔法', description: '用动作施展吟游诗人法术后，可用附赠动作发动一次武器攻击。' },
  ],
  牧师: [
    { timing: 'action', level: 2, subclass: '知识领域', name: '岁月知识' },
    { timing: 'action', level: 6, subclass: '知识领域', name: '读心' },
    { timing: 'action', level: 2, subclass: '光明领域', name: '黎明曙光' },
    { timing: 'action', level: 17, subclass: '光明领域', name: '光冕' },
    { timing: 'action', level: 2, subclass: '自然领域', name: '魅惑动植物' },
    { timing: 'action', level: 1, subclass: '诡术领域', name: '诡术祝福' },
    { timing: 'action', level: 2, subclass: '诡术领域', name: '召唤分身' },
    { timing: 'action', level: 6, subclass: '诡术领域', name: '幽影斗篷' },
    { timing: 'action', level: 2, name: '驱散亡灵' },
    { timing: 'action', level: 2, subclass: '生命领域', name: '维持生命' },
    { timing: 'reaction', level: 1, subclass: '光明领域', name: '守御闪光' },
    { timing: 'reaction', level: 1, subclass: '风暴领域', name: '风暴狂怒', description: '在 5 尺内看得见的敌人命中你时，可用反应尝试以雷鸣或闪电反击。' },
    { timing: 'bonus', level: 1, subclass: '战争领域', name: '战争祭司', description: '执行攻击动作后，可用附赠动作再进行一次武器攻击，须有剩余使用次数。' },
    { timing: 'reaction', level: 6, subclass: '自然领域', name: '抑制元素' },
    { timing: 'reaction', level: 6, subclass: '战争领域', name: '战神祝福' },
    { timing: 'action', level: 10, name: '神圣干预' },
  ],
  德鲁伊: [
    { timing: 'action', level: 2, name: '荒野变形' },
    { timing: 'bonus', level: 2, name: '解除荒野变形', description: '主动恢复原形。昏迷、生命值降至 0 或死亡时自动恢复。' },
    { timing: 'bonus', level: 10, subclass: '月亮结社', name: '元素荒野变形', description: '同时消耗两次荒野变形，变成气、土、火或水元素。' },
    { timing: 'action', level: 14, subclass: '月亮结社', name: '千面相', description: '可随意施展变身术，无需消耗法术位，仍需专注。' },
    { timing: 'bonus', level: 2, subclass: '月亮结社', name: '战斗荒野变形', description: '可用附赠动作变形。处于兽形时也可用附赠动作消耗一个法术位，每环恢复 1d8 点生命值。' },
  ],
  战士: [
    { timing: 'bonus', level: 1, name: '回气' },
    { timing: 'bonus', level: 3, subclass: '奥法骑士', name: '武器联结', description: '可召回处于同一位面的联结武器。' },
    { timing: 'bonus', level: 7, subclass: '奥法骑士', name: '战争魔法', description: '用动作施展戏法后，可用附赠动作发动一次武器攻击。18 级起也适用于用动作施展的一环及以上法术。' },
  ],
  武僧: [
    { timing: 'bonus', level: 1, name: '武艺', description: '未穿甲且未持盾时，用徒手打击或武僧武器执行攻击动作后，可用附赠动作徒手打击一次。' },
    { timing: 'bonus', level: 2, name: '疾风连击' },
    { timing: 'bonus', level: 2, name: '坚强防御', description: '消耗 1 点气，用附赠动作回避。' },
    { timing: 'bonus', level: 2, name: '飞檐走壁', description: '消耗 1 点气，用附赠动作疾走或撤离，并使本回合的跳跃距离翻倍。' },
    { timing: 'reaction', level: 3, name: '拨挡飞弹', description: '被远程武器攻击命中时，可用反应减伤。满足条件时可接住并掷回飞弹。' },
    { timing: 'reaction', level: 4, name: '轻身坠', description: '坠落时可用反应减免坠落伤害。' },
    { timing: 'bonus', level: 6, subclass: '暗影宗', name: '暗影步' },
  ],
  圣武士: [
    { timing: 'action', level: 1, name: '神圣感知' },
    { timing: 'action', level: 1, name: '圣疗' },
    { timing: 'action', level: 14, name: '净化之触' },
    { timing: 'bonus', level: 3, subclass: '复仇之誓', name: '仇敌誓言' },
    { timing: 'reaction', level: 15, subclass: '复仇之誓', name: '复仇之魂' },
  ],
  游侠: [
    { timing: 'bonus', level: 14, name: '消失无踪', description: '可以用附赠动作躲藏。' },
  ],
  游荡者: [
    { timing: 'bonus', level: 2, name: '灵巧动作', description: '用附赠动作疾走、撤离或躲藏。' },
    { timing: 'bonus', level: 3, subclass: '盗贼', name: '快手', description: '可以用灵巧动作进行巧手、用盗贼工具解除陷阱或开锁，或执行使用物件动作。' },
    { timing: 'reaction', level: 5, name: '直觉闪避', description: '能看见的攻击者命中你时，可用反应将该次攻击的伤害减半。' },
    { timing: 'reaction', level: 17, subclass: '诡术师', name: '法术窃贼' },
  ],
  术士: [
    { timing: 'bonus', level: 2, name: '灵活施法', description: '用附赠动作转换术法点与法术位。' },
    { timing: 'bonus', level: 14, subclass: '龙族血脉', name: '龙翼' },
  ],
  魔契师: [
    { timing: 'action', level: 1, subclass: '至高妖精', name: '妖精仪态', description: '用动作尝试魅惑或恐吓邻近生物，须有剩余使用次数。' },
    { timing: 'reaction', level: 6, subclass: '至高妖精', name: '雾遁' },
    { timing: 'reaction', level: 6, subclass: '旧日支配者', name: '熵光结界' },
  ],
  法师: [
    { timing: 'action', level: 10, subclass: '变化学派', name: '变形生物' },
    { timing: 'action', level: 2, subclass: '惑控学派', name: '催眠凝视' },
    { timing: 'reaction', level: 6, subclass: '惑控学派', name: '直觉魅惑' },
    { timing: 'reaction', level: 6, subclass: '防护学派', name: '投射守御' },
    { timing: 'reaction', level: 10, subclass: '幻术学派', name: '幻影化形' },
  ],
}

const spellAliases: Record<string, string> = {
  '人类定身术': '定身类人',
  '怪物定身术': '定身怪物',
  '浮碟术': '谭森浮碟术',
}

export function catalogSpellName(name: string): string {
  return spellAliases[name] ?? name
}

export function actionSpellNames(card: CharacterDetail): string[] {
  return [...new Set((card.sheet.spells ?? []).map(spell => catalogSpellName(spell.name)))]
}

export function cardActionGroups(card: CharacterDetail, catalog: SpellOption[]) {
  if (card.systemCode !== 'dnd5e') return []

  const groups = {
    action: [...basicActions.action], movement: [...basicActions.movement],
    bonus: [...basicActions.bonus], reaction: [...basicActions.reaction],
  }
  const className = card.className === '邪术师' ? '魔契师' : card.className
  const subclass = card.subclassName
  const choices = card.sheet.featureChoices ?? {}
  const selected = new Set(Object.entries(choices)
    .filter(([key]) => !key.startsWith('feat:'))
    .flatMap(([, value]) => splitCareerPicks(value)))
  const feats = new Set(readFeats(choices).map(feat => feat.id))
  const dualWielder = feats.has('dual-wielder')
  const offhandWeapons = (card.sheet.equipment ?? []).reduce((count, item) => {
    const weapon = equipmentWeapon(item)
    return weapon && dualWieldEligible(weapon, dualWielder) ? count + item.quantity : count
  }, 0)
  if (offhandWeapons >= 2) {
    groups.bonus.push({ name: '双武器战斗', description: '用单手近战武器执行攻击后，满足持握条件时可用附赠动作以另一把武器攻击。' })
  }

  for (const rule of classActions[className ?? ''] ?? []) {
    if (rule.level > card.level || (rule.subclass && rule.subclass !== subclass)) continue
    groups[rule.timing].push({ name: rule.name, description: rule.description, from: `${rule.subclass ?? className} ${rule.level} 级` })
  }
  if (className === '术士' && card.level >= 3 && selected.has('瞬发法术')) {
    groups.bonus.push({ name: '瞬发法术', from: '已选超魔法', description: '消耗 2 点术法点，将一次施法时间为一个动作的法术改用附赠动作施展。' })
  }
  if (className === '游侠' && subclass === '猎人') {
    if (card.level >= 3 && selected.has('巨人杀手')) groups.reaction.push({ name: '巨人杀手', from: '猎物' })
    if (card.level >= 11) {
      for (const name of ['箭雨', '剑刃风暴']) {
        if (selected.has(name)) groups.action.push({ name, from: '多重攻击' })
      }
    }
    if (card.level >= 15) {
      for (const name of ['逆流而上', '直觉闪避']) {
        if (selected.has(name)) groups.reaction.push({ name, from: '高效猎人防术' })
      }
    }
  }
  if (selected.has('守护') || selected.has('保护')) {
    groups.reaction.push({ name: '守护', from: '战斗风格', description: '持盾时，可以用反应干扰你看得见的生物对你身旁另一目标的攻击。' })
  }
  if (feats.has('sentinel')) groups.reaction.push({ name: '哨兵', from: '专长' })
  if (feats.has('defensive-duelist')) groups.reaction.push({ name: '防御式决斗', from: '专长' })
  if (feats.has('war-caster')) groups.reaction.push({ name: '战地施法者', from: '专长' })
  if (feats.has('shield-master')) {
    groups.bonus.push({ name: '盾牌大师', from: '专长', description: '持盾并执行攻击动作后，可用附赠动作以盾牌尝试推撞身旁生物。' })
    groups.reaction.push({ name: '盾牌大师', from: '专长', description: '持盾时，若对本可用敏捷豁免减半的效果豁免成功，可用反应改为免伤。' })
  }

  const spellMetadata = new Map(catalog.map(spell => [spell.name, spell]))
  let hasActionSpell = false
  const listedSpells = new Set<string>()
  for (const known of [...(card.sheet.spells ?? [])].sort(compareSpells)) {
    const spell = spellMetadata.get(catalogSpellName(known.name))
    if (!spell || listedSpells.has(spell.name)) continue
    if (className === '法师' && isBookSpell(known) && !isPrepared(card, known)) continue
    if (known.note?.includes('仪式施法者') || ['链之魔契', '远古奥秘之书'].includes(known.note ?? '')) continue
    listedSpells.add(spell.name)
    const time = spell.castingTime.trim()
    const timing = /^(?:1\s*(?:个\s*)?|一(?:个\s*)?)附赠动作/.test(time) ? 'bonus'
      : /^(?:1\s*(?:个\s*|次\s*)?|一(?:个\s*|次\s*)?)反应/.test(time) ? 'reaction' : null
    if (timing) groups[timing].push({ name: known.name, from: spellLevelLabel(spell.level), spell: known })
    else if (/^(?:1\s*(?:个\s*)?|一(?:个\s*)?)动作/.test(time)) hasActionSpell = true
  }
  if (hasActionSpell) groups.action.push({ name: '施展法术', description: '本卡记录了以一个动作为施法时间的法术。具体法术见下方的法术区。' })

  return (Object.keys(groups) as Timing[])
    .filter(key => groups[key].length > 0)
    .map(key => ({ key, label: actionLabels[key], actions: groups[key] }))
}
