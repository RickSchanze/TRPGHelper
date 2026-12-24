import { compareNames } from './spellOrder'
import type { SpellOption } from '../api/types'

export const abilityNames: Record<string, string> = {
  STR: '力量', DEX: '敏捷', CON: '体质', INT: '智力', WIS: '感知', CHA: '魅力',
}
export const featCasters: Record<string, string> = {
  bard: '吟游诗人', cleric: '牧师', druid: '德鲁伊', sorcerer: '术士', warlock: '魔契师', wizard: '法师',
}

interface Feat {
  id: string
  name: string
  description: string
  abilities?: string[]
  prerequisite?: 'DEX' | 'STR' | 'CHA' | 'ritual' | 'spell' | 'light' | 'medium' | 'heavy'
  armor?: string[]
}

// 2014《玩家手册》专长。规则摘要用于选择和卡面，数值增益由升级流程应用。
export const feats: Feat[] = [
  { id: 'alert', name: '警觉', description: '先攻 +5。清醒时免于突袭。敌人仅因你看不见它而获得的攻击优势被取消。' },
  { id: 'athlete', name: '运动员', abilities: ['STR', 'DEX'], description: '起身只耗 5 尺移动。攀爬无额外移动消耗。助跑跳跃只需先移动 5 尺。' },
  { id: 'actor', name: '演员', abilities: ['CHA'], description: '冒充他人时的欺瞒及表演检定有优势。听过至少一分钟的声音可以模仿。' },
  { id: 'charger', name: '冲锋手', description: '疾走后可用附赠动作近战攻击或推撞。直线移动至少 10 尺后，命中伤害 +5 或将目标再推远。' },
  { id: 'crossbow-expert', name: '强弩专家', description: '忽略熟练弩的装填属性。贴近敌人时远程攻击不因此有劣势。用单手武器攻击后可附赠动作发射手弩。' },
  { id: 'defensive-duelist', name: '防御式决斗', prerequisite: 'DEX', description: '持用熟练的灵巧武器而被近战攻击命中时，可用反应将熟练加值计入该次攻击的 AC。' },
  { id: 'dual-wielder', name: '双持客', description: '双持两把不同近战武器时 AC +1。双持放宽轻型限制，并可同时取出或收起两把单手武器。' },
  { id: 'dungeon-delver', name: '地城探索者', description: '察觉或调查暗门及抵抗陷阱的相关检定有优势。获得陷阱伤害抗性，快速行进时被动察觉不受减值。' },
  { id: 'durable', name: '耐性', abilities: ['CON'], description: '用生命骰治疗时，每枚骰的恢复量至少为体质调整值的两倍（最低 2）。' },
  { id: 'elemental-adept', name: '元素导师', prerequisite: 'spell', description: '选一种伤害类型。你的法术忽略此类伤害的抗性，且该类法术伤害骰掷出 1 可按 2 计。可选不同类型多次习得。' },
  { id: 'grappler', name: '擒抱者', prerequisite: 'STR', description: '攻击被你擒抱的生物时有优势。可以再尝试擒抱以压制目标，使双方陷入束缚。' },
  { id: 'great-weapon-master', name: '巨武器大师', description: '近战武器重击或击倒目标后，可用附赠动作再攻击。熟练的重型武器近战攻击可选择命中 −5、伤害 +10。' },
  { id: 'healer', name: '医疗师', description: '用医疗包稳定目标时额外恢复 1 生命值。可消耗医疗包一次用量治疗目标，同一目标每次短休或长休间限一次。' },
  { id: 'heavily-armored', name: '重甲运用', prerequisite: 'medium', abilities: ['STR'], armor: ['重甲'], description: '获得重甲熟练。' },
  { id: 'heavy-armor-master', name: '重甲大师', prerequisite: 'heavy', abilities: ['STR'], description: '穿重甲时，非魔法武器造成的钝击、穿刺和挥砍伤害减少 3。' },
  { id: 'inspiring-leader', name: '领袖之证', prerequisite: 'CHA', description: '演讲 10 分钟，让至多六名友方各获得角色等级加魅力调整值的临时生命值。同一目标短休或长休后可再次受益。' },
  { id: 'keen-mind', name: '敏锐心灵', abilities: ['INT'], description: '知道北方、距下次日出或日落的时间，并准确回想近一个月的所见所闻。' },
  { id: 'lightly-armored', name: '轻甲运用', abilities: ['STR', 'DEX'], armor: ['轻甲'], description: '获得轻甲熟练。' },
  { id: 'linguist', name: '语言学家', abilities: ['INT'], description: '学习三种语言。可编写密码，破译者须达到基于智力值与熟练加值的 DC。' },
  { id: 'lucky', name: '幸运', description: '长休恢复 3 点幸运点。可花 1 点为自己的检定、攻击或豁免，或对你的攻击，额外掷 d20 并选用结果。' },
  { id: 'mage-slayer', name: '巫师杀手', description: '邻近生物施法时可用反应近战攻击。被你伤害的施法者维持专注有劣势。抵抗邻近生物的法术豁免有优势。' },
  { id: 'magic-initiate', name: '魔法学徒', description: '从同一职业列表学两项戏法及一项一环法术。一环法术可按最低环阶施展一次，长休恢复。' },
  { id: 'martial-adept', name: '战技专家', description: '学会两项战斗大师战技并获得一枚 d6 卓越骰，短休或长休恢复。' },
  { id: 'medium-armor-master', name: '中甲大师', prerequisite: 'medium', description: '中甲不再使潜行检定具有劣势。穿中甲时，敏捷调整值最多可计到 +3。' },
  { id: 'mobile', name: '灵活移动', description: '速度 +10 尺。疾走时困难地形不消耗额外移动。你近战攻击过的目标本回合不能对你发动借机攻击。' },
  { id: 'moderately-armored', name: '中甲运用', prerequisite: 'light', abilities: ['STR', 'DEX'], armor: ['中甲', '盾'], description: '获得中甲和盾牌熟练。' },
  { id: 'mounted-combatant', name: '骑乘战斗', description: '骑乘时近战攻击更小的非骑乘敌人有优势。可把对坐骑的攻击转给自己，坐骑获得对敏捷半伤效果的保护。' },
  { id: 'observant', name: '观察力', abilities: ['INT', 'WIS'], description: '被动察觉与被动调查 +5。看得见且懂对方语言时，可以读唇。' },
  { id: 'polearm-master', name: '长柄武器大师', description: '使用合适的长柄武器攻击后可用附赠动作以柄端攻击。敌人进入该武器触及时也会触发借机攻击。' },
  { id: 'resilient', name: '强健身心', abilities: Object.keys(abilityNames), description: '选择一项属性提升 1 点，并获得该属性的豁免熟练。' },
  { id: 'ritual-caster', name: '仪式施法者', prerequisite: 'ritual', description: '选一门职业的施法传统。仪式书从该列表记载两项一环仪式，可按仪式施展并抄入满足条件的新仪式。' },
  { id: 'savage-attacker', name: '凶蛮打手', description: '每回合一次，可重掷近战武器攻击的武器伤害骰，再选择一组结果。' },
  { id: 'sentinel', name: '哨兵', description: '借机攻击命中使目标本回合速度归零，撤离也会触发你的借机攻击。近旁敌人攻击他人时可用反应攻击它。' },
  { id: 'sharpshooter', name: '神射手', description: '远射程不产生劣势，且远程武器攻击忽略半身和四分之三掩护。熟练远程武器可选择命中 −5、伤害 +10。' },
  { id: 'shield-master', name: '盾牌大师', description: '攻击后可用附赠动作盾推。仅以你为目标的敏捷豁免可获得盾牌 AC 加值，特定情形下豁免成功可用反应免伤。' },
  { id: 'skilled', name: '熟习', description: '获得三项自选技能或工具熟练。' },
  { id: 'skulker', name: '隐伏者', prerequisite: 'DEX', description: '微光遮蔽下可以尝试躲藏，隐藏时远程失手不会暴露位置，微光不使视觉察觉检定具有劣势。' },
  { id: 'spell-sniper', name: '法术射手', prerequisite: 'spell', description: '须作攻击检定的法术射程翻倍。远程法术攻击忽略半身及四分之三掩护。学会一项需要攻击检定的戏法。' },
  { id: 'tavern-brawler', name: '斗殴高手', abilities: ['STR', 'CON'], description: '获得临时武器熟练。徒手伤害骰为 d4，徒手或临时武器命中后可用附赠动作尝试擒抱。' },
  { id: 'tough', name: '健壮', description: '生命值上限立刻增加当前等级的两倍，以后每升一级再额外增加 2 点。' },
  { id: 'war-caster', name: '战地施法者', prerequisite: 'spell', description: '受伤时用于维持专注的体质豁免有优势。手持武器或盾时仍可作姿势，可对引发借机攻击的单一目标反应施法。' },
  { id: 'weapon-master', name: '武器大师', abilities: ['STR', 'DEX'], description: '选择四种简易或军用武器并获得熟练。' },
]

export interface FeatSelection {
  id: string
  choices: Record<string, string[]>
}

export function readFeats(featureChoices: Record<string, string> = {}): FeatSelection[] {
  return Object.entries(featureChoices).flatMap(([key, value]) => {
    if (!key.startsWith('feat:')) return []
    try {
      const selected = JSON.parse(value) as FeatSelection
      return feats.some(feat => feat.id === selected.id) && selected.choices ? [selected] : []
    } catch {
      return []
    }
  })
}

export function featTitle(selection: FeatSelection): string {
  const { spells = [], cantrips = [], ...other } = selection.choices
  const labels = Object.values(other).flat().map(value => abilityNames[value] ?? featCasters[value] ?? value)
  labels.push(...[...spells].sort(compareNames), ...[...cantrips].sort(compareNames))
  const name = feats.find(feat => feat.id === selection.id)?.name ?? selection.id
  return labels.length ? `${name}（${labels.join('、')}）` : name
}

export const featElements = ['强酸', '冷冻', '火焰', '闪电', '雷鸣']
export const featManeuvers = ['指挥官奇袭', '缴械攻击', '扰乱打击', '灵巧步法', '诡诈攻击', '挑衅攻击', '驱离攻击', '突刺攻击', '灵动攻击', '恐吓攻击', '格挡', '精准攻击', '推撞攻击', '重整旗鼓', '反击', '横扫攻击', '摔绊攻击']
export const instruments = ['风笛', '鼓', '扬琴', '长笛', '鲁特琴', '里拉琴', '角号', '排箫', '芦笛', '提琴']
export const featTools = ['炼金工具', '酿酒工具', '书法工具', '木匠工具', '制图工具', '鞋匠工具', '厨师工具', '玻璃匠工具', '珠宝匠工具', '皮匠工具', '石匠工具', '画家工具', '陶匠工具', '铁匠工具', '修补工具', '织布工具', '木雕工具', '易容工具', '文书伪造工具', '草药工具', '领航工具', '制毒工具', '盗贼工具', '整副骰子', '整套龙棋', '整副纸牌', '整副三龙牌', ...instruments, '陆上载具', '水上载具']
export const featWeapons = ['短棒', '匕首', '巨棒', '手斧', '标枪', '轻锤', '硬头锤', '长棍', '镰刀', '矛', '轻弩', '飞镖', '短弓', '投石索', '战斧', '链枷', '长柄刀', '巨斧', '巨剑', '戟', '骑枪', '长剑', '巨锤', '钉头锤', '长矛', '刺剑', '弯刀', '短剑', '三叉戟', '战镐', '战锤', '鞭', '吹箭筒', '手弩', '重弩', '长弓', '捕网']
const attackCantrips = new Set(['火焰箭', '冷冻射线', '电爪', '荆棘之鞭', '燃火术', '魔能爆', '颤栗之触'])

export function isAttackCantrip(spell: SpellOption): boolean {
  return spell.level === 0 && attackCantrips.has(spell.name)
}

export function isFeatSpell(note?: string | null): boolean {
  return Boolean(note?.startsWith('专长 · '))
}
