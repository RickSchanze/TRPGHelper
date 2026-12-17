/** 2014《玩家手册》中需写入卡面的职业选择。战斗中临时选择目标的特性不列于此。 */
export interface ChoiceOption {
  name: string
  description: string
  minLevel?: number
  pact?: string
  needsBlast?: boolean
}

interface ChoiceRule {
  id: string
  label: string
  classId: string
  subclass?: string
  picks: Record<number, number>
  options?: ChoiceOption[]
  source?: 'instruments' | 'expertise' | 'skills' | 'tools' | 'languages' | 'druidCantrip' | 'illusionCantrip' | 'tomeCantrip' | 'wizard1' | 'wizard2' | 'wizard3'
}

function options(rows: Array<[string, string]>): ChoiceOption[] {
  return rows.map(([name, description]) => ({ name, description }))
}

const hunter = (id: string, label: string, level: number, rows: Array<[string, string]>): ChoiceRule =>
  ({ id, label, classId: 'ranger', subclass: 'hunter', picks: { [level]: 1 }, options: options(rows) })

const totem = (id: string, label: string, level: number, rows: Array<[string, string]>): ChoiceRule =>
  ({ id, label, classId: 'barbarian', subclass: 'totem-warrior', picks: { [level]: 1 }, options: options(rows) })

const maneuvers = options([
  ['指挥官奇袭', '放弃一次攻击并用附赠动作，让同伴用反应攻击并加卓越骰伤害。'],
  ['缴械攻击', '武器命中时加伤害并迫使目标作力量豁免，失败则放下指定物品。'],
  ['扰乱打击', '武器命中时加伤害，并使下一名盟友对目标的攻击具有优势。'],
  ['灵巧步法', '移动时将卓越骰结果加入 AC，直到这次移动结束。'],
  ['诡诈攻击', '用附赠动作虚晃，使本回合对邻近目标的下一次攻击获得优势，命中时加伤害。'],
  ['挑衅攻击', '命中时加伤害，目标感知豁免失败后，对其他目标的攻击具有劣势。'],
  ['突刺攻击', '进行近战武器攻击时，本次触及增加 5 尺，命中时加伤害。'],
  ['灵动攻击', '命中时加伤害，让盟友用反应移动而避开目标的借机攻击。'],
  ['恐吓攻击', '命中时加伤害，目标感知豁免失败则恐慌至你的下个回合结束。'],
  ['格挡', '被近战攻击伤害时，用反应减少卓越骰加敏捷调整值的伤害。'],
  ['精准攻击', '将卓越骰结果加到一次武器攻击检定。'],
  ['推撞攻击', '命中时加伤害，并尝试将不超过大型的目标推开至多 15 尺。'],
  ['重整旗鼓', '用附赠动作使盟友获得卓越骰加魅力调整值的临时生命值。'],
  ['反击', '敌人近战攻击失手时可用反应攻击，命中时增加卓越骰伤害。'],
  ['横扫攻击', '近战命中时可波及目标身边 5 尺内的另一个生物。'],
  ['摔绊攻击', '命中时加伤害，目标不超过大型且力量豁免失败时倒地。'],
])

const invocations: ChoiceOption[] = [
  { name: '苦痛魔爆', description: '魔能爆每次命中时，伤害加入魅力调整值。', needsBlast: true },
  { name: '幽影护甲', description: '可随意对自身施展法师护甲。' },
  { name: '星移步法', description: '可随意对自身施展浮空术。', minLevel: 9 },
  { name: '野兽之语', description: '可随意施展动物交谈。' },
  { name: '诱导话术', description: '获得欺瞒和游说熟练。' },
  { name: '惑人低语', description: '用契约法术位施展强迫术，每次长休限一次。', minLevel: 7 },
  { name: '远古奥秘之书', description: '影之书可记载并施展仪式，习得时收录两个一环仪式。', pact: '书之魔契' },
  { name: '卡瑟利之链', description: '可对天族、邪魔或元素生物施展定身怪物，同一目标长休前只能选一次。', minLevel: 15, pact: '链之魔契' },
  { name: '魔鬼视界', description: '在普通和魔法黑暗中均可看到 120 尺。' },
  { name: '恐惧箴言', description: '用契约法术位施展困惑术，每次长休限一次。', minLevel: 7 },
  { name: '魔能视界', description: '可随意施展侦测魔法。' },
  { name: '魔能长枪', description: '魔能爆的射程增至 300 尺。', needsBlast: true },
  { name: '符文守护者之眼', description: '能够阅读任何文字。' },
  { name: '邪魔活力', description: '可随意对自身施展一环虚假生命。' },
  { name: '共视感官', description: '可以接入自愿类人生物的感官。' },
  { name: '饮命者', description: '契约武器命中时附加等同魅力调整值的暗蚀伤害，至少 1 点。', minLevel: 12, pact: '刃之魔契' },
  { name: '千面之脸', description: '可随意施展易容术。' },
  { name: '万形之主', description: '可随意施展变身术。', minLevel: 15 },
  { name: '混沌手下', description: '用契约法术位施展咒唤元素，每次长休限一次。', minLevel: 9 },
  { name: '心灵泥沼', description: '用契约法术位施展缓慢术，每次长休限一次。', minLevel: 5 },
  { name: '迷雾幻影', description: '可随意施展无声幻影。' },
  { name: '融身入影', description: '在微光或黑暗中可用动作隐形，移动、动作或反应会终止效果。', minLevel: 5 },
  { name: '超凡跳跃', description: '可随意对自身施展跳跃术。', minLevel: 9 },
  { name: '斥力魔爆', description: '魔能爆命中时，可将目标向远离你的方向推开至多 10 尺。', needsBlast: true },
  { name: '重塑血肉', description: '用契约法术位施展变形术，每次长休限一次。', minLevel: 7 },
  { name: '凶兆符记', description: '用契约法术位施展降咒，每次长休限一次。', minLevel: 5 },
  { name: '五运窃贼', description: '用契约法术位施展灾祸术，每次长休限一次。' },
  { name: '饥渴魔刃', description: '用契约武器执行攻击动作时，可攻击两次。', minLevel: 5, pact: '刃之魔契' },
  { name: '穹宇尽视', description: '可随意施展秘法眼。', minLevel: 15 },
  { name: '缚主之音', description: '与魔宠同处一个位面时，可共享感官、交流并借它发声。', pact: '链之魔契' },
  { name: '坟墓低语', description: '可随意施展死者交谈。', minLevel: 9 },
  { name: '巫术视界', description: '可看穿 30 尺内的特定幻术与变化伪装。', minLevel: 15 },
]

const disciplines: ChoiceOption[] = [
  ...options([
    ['火蛇利牙', '消耗气，使本回合的徒手打击获得额外触及并改为火焰伤害。'],
    ['四雷拳', '消耗 2 点气施展雷鸣波。'],
    ['凝气刚拳', '消耗气冲击生物，可能把目标推开并击倒。'],
    ['风灵突进', '消耗 2 点气施展造风术。'],
    ['身化长流', '消耗 1 点气改变一定区域内水与冰的形态。'],
    ['飞炎击', '消耗 2 点气施展燃烧之手。'],
    ['清流鞭', '消耗气造出水鞭，可能拉近目标或使其倒地。'],
  ]),
  { name: '北风之握', description: '消耗 3 点气施展定身类人。', minLevel: 6 },
  { name: '狮吼功', description: '消耗 3 点气施展粉碎音波。', minLevel: 6 },
  { name: '凤凰烈焰', description: '消耗 4 点气施展火球术。', minLevel: 11 },
  { name: '云雾势', description: '消耗 4 点气对自身施展气化形体。', minLevel: 11 },
  { name: '攀云步', description: '消耗 4 点气对自身施展飞行术。', minLevel: 11 },
  { name: '寒冬之息', description: '消耗 6 点气施展寒冰锥。', minLevel: 17 },
  { name: '苍山庇佑', description: '消耗 5 点气对自身施展石肤术。', minLevel: 17 },
  { name: '噬焰流', description: '消耗 5 点气施展火墙术。', minLevel: 17 },
  { name: '滚石流', description: '消耗 6 点气施展石墙术。', minLevel: 17 },
]

export const careerChoices: ChoiceRule[] = [
  { id: 'enemyLanguage', label: '宿敌语言', classId: 'ranger', picks: { 1: 1, 6: 1, 14: 1 }, source: 'languages' },
  hunter('hunterPrey', '猎物', 3, [
    ['巨像屠夫', '用武器命中生命值低于上限的生物时，额外造成 1d8 伤害。每回合最多一次。'],
    ['巨人杀手', '看得见的敌人若为大型或更大，在你 5 尺内攻击你后，你可用反应攻击它。'],
    ['灭族者', '在自己的回合进行武器攻击时，可额外攻击原目标 5 尺内且在武器射程内的另一生物。每个自己的回合最多一次。'],
  ]),
  hunter('hunterTactics', '防守战术', 7, [
    ['冲出重围', '以你为目标的借机攻击具有劣势。'],
    ['多重防御', '被生物命中后，本回合抵抗该生物后续攻击的 AC +4。'],
    ['钢铁意志', '对抗恐慌的豁免具有优势。'],
  ]),
  hunter('hunterMultiattack', '多重攻击', 11, [
    ['箭雨', '以动作为射程内可见的一个点周围 10 尺内的多个生物分别进行远程攻击。'],
    ['剑刃风暴', '以动作对身边 5 尺内的多个生物分别进行近战攻击。'],
  ]),
  hunter('hunterDefense', '高效猎人防术', 15, [
    ['反射闪避', '可用敏捷豁免减半的范围伤害，豁免成功时免伤，失败时只受一半伤害。'],
    ['逆流而上', '敌人近战攻击你而失手时，可用反应令它改对另一生物发动攻击。'],
    ['直觉闪避', '看得见的敌人命中你时，可以用反应将此次攻击伤害减半。'],
  ]),
  { id: 'rangerCompanion', label: '游侠伴侣', classId: 'ranger', subclass: 'beast-master', picks: { 3: 1 },
    options: options(['狼', '黑豹', '巨獾', '巨蟹', '巨毒蛇', '巨狼蛛', '鹰', '獒犬', '骡', '野猪', '巨鼬', '巨蛙', '巨猫头鹰', '翼龙'].map(name =>
      [name, '选择挑战等级不超过 1/4、体型不超过中型的野兽作为伴侣。具体数据由 DM 确认。'])) },
  totem('totemSpirit', '图腾精魄', 3, [
    ['熊', '狂暴时对心灵伤害以外的伤害有抗性。'],
    ['雕', '狂暴且未穿重甲时，针对你的借机攻击有劣势，你可用附赠动作疾走。'],
    ['狼', '狂暴时，盟友近战攻击距你 5 尺内的敌人具有优势。'],
  ]),
  totem('totemAspect', '兽之形', 6, [
    ['熊', '载重翻倍，推、拉、举起或打破物体相关的力量检定获优势。'],
    ['雕', '能清楚看见远处的细节，微光不会妨碍视觉察觉。'],
    ['狼', '正常速度可追踪，快速移动也能潜行。'],
  ]),
  totem('totemAttunement', '图腾同调', 14, [
    ['熊', '狂暴时，身旁敌人攻击你以外的目标时通常有劣势。'],
    ['雕', '狂暴时获得等同移动速度的短时飞行。'],
    ['狼', '狂暴时近战命中不超过大型的生物，可用附赠动作使其倒地。'],
  ]),
  { id: 'bardInstruments', label: '乐器熟练', classId: 'bard', picks: { 1: 3 }, source: 'instruments' },
  { id: 'bardExpertise', label: '专精', classId: 'bard', picks: { 3: 2, 10: 2 }, source: 'expertise' },
  { id: 'loreSkills', label: '逸闻学院：附赠熟练项', classId: 'bard', subclass: 'lore', picks: { 3: 3 }, source: 'skills' },
  { id: 'rogueExpertise', label: '专精', classId: 'rogue', picks: { 1: 2, 6: 2 }, source: 'expertise' },
  { id: 'studentOfWar', label: '战争学徒：工匠工具', classId: 'fighter', subclass: 'battle-master', picks: { 3: 1 }, source: 'tools' },
  { id: 'maneuvers', label: '战技', classId: 'fighter', subclass: 'battle-master', picks: { 3: 3, 7: 2, 10: 2, 15: 2 }, options: maneuvers },
  { id: 'elementalDisciplines', label: '四象法门', classId: 'monk', subclass: 'four-elements', picks: { 3: 1, 6: 1, 11: 1, 17: 1 }, options: disciplines },
  { id: 'metamagic', label: '超魔法', classId: 'sorcerer', picks: { 3: 2, 10: 1, 17: 1 }, options: options([
    ['谨慎法术', '花 1 点术法点，让所选生物自动通过本次法术的豁免。'],
    ['远程法术', '花 1 点术法点增加法术射程。'],
    ['强效法术', '花 1 点术法点重掷若干法术伤害骰。'],
    ['延效法术', '花 1 点术法点将符合条件的法术持续时间翻倍，至多 24 小时。'],
    ['升阶法术', '花 3 点术法点，使首个受影响的目标第一次豁免有劣势。'],
    ['瞬发法术', '花 2 点术法点，将一个动作施放的法术改为附赠动作。'],
    ['精妙法术', '花 1 点术法点，省去言语和姿势成分。'],
    ['孪生法术', '消耗对应术法点，把符合条件的单体法术施加给另一个目标。'],
  ]) },
  { id: 'pactBoon', label: '魔契恩泽', classId: 'warlock', picks: { 3: 1 }, options: options([
    ['链之魔契', '学会寻找魔宠，可用仪式施展，并可选择特殊魔宠形态。'],
    ['刃之魔契', '召唤一把契约武器，或与已有魔法武器缔结契约。'],
    ['书之魔契', '获得影之书，并选择任意职业列表的三项戏法。'],
  ]) },
  { id: 'invocations', label: '魔能祈唤', classId: 'warlock', picks: { 2: 2, 5: 1, 7: 1, 9: 1, 12: 1, 15: 1, 18: 1 }, options: invocations },
  { id: 'tomeCantrips', label: '书之魔契：戏法', classId: 'warlock', picks: { 3: 3 }, source: 'tomeCantrip' },
  { id: 'natureSkill', label: '自然侍僧：技能熟练', classId: 'cleric', subclass: 'nature', picks: { 1: 1 },
    options: options(['驯兽', '自然', '生存'].map(name => [name, '获得此项技能熟练。'])) },
  { id: 'natureCantrip', label: '自然侍僧：德鲁伊戏法', classId: 'cleric', subclass: 'nature', picks: { 1: 1 }, source: 'druidCantrip' },
  { id: 'knowledgeSkills', label: '知识祝福：技能专精', classId: 'cleric', subclass: 'knowledge', picks: { 1: 2 },
    options: options(['奥秘', '历史', '自然', '宗教'].map(name => [name, '获得熟练，检定采用双倍熟练加值。'])) },
  { id: 'knowledgeLanguages', label: '知识祝福：语言', classId: 'cleric', subclass: 'knowledge', picks: { 1: 2 }, source: 'languages' },
  { id: 'illusionCantrip', label: '幻术学派：额外戏法', classId: 'wizard', subclass: 'illusion', picks: { 2: 1 }, source: 'illusionCantrip' },
  { id: 'spellMastery1', label: '法术精通：一环', classId: 'wizard', picks: { 18: 1 }, source: 'wizard1' },
  { id: 'spellMastery2', label: '法术精通：二环', classId: 'wizard', picks: { 18: 1 }, source: 'wizard2' },
  { id: 'signatureSpells', label: '招牌法术：三环', classId: 'wizard', picks: { 20: 2 }, source: 'wizard3' },
  { id: 'draconicAncestor', label: '龙族先祖', classId: 'sorcerer', subclass: 'draconic', picks: { 1: 1 },
    options: options([['黑龙', '强酸'], ['蓝龙', '闪电'], ['黄铜龙', '火焰'], ['青铜龙', '闪电'], ['赤铜龙', '强酸'],
      ['金龙', '火焰'], ['绿龙', '毒素'], ['红龙', '火焰'], ['银龙', '冷冻'], ['白龙', '冷冻']]) },
]

export function careerChoiceLabel(key: string): string | undefined {
  const [id, level] = key.split(':')
  const rule = careerChoices.find(item => item.id === id)
  return rule && level ? `${rule.label}（${level} 级）` : undefined
}

export function splitCareerPicks(value?: string): string[] {
  return value ? value.split('|') : []
}
