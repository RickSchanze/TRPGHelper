import type { CharacterSheet } from '../api/types'
import type { Recovery } from './combat'
import { featNames } from './featRules'

// Only the player can confirm external facts such as the target, damage type and distance.
type Condition = [
  feat: string,
  title: string,
  when: string,
  result: string,
  count?: '熟练' | '属性' | 1,
  cost?: 'reaction' | 'bonus' | 'action' | 'speed' | '',
  reset?: Recovery,
]
const conditions: Condition[] = [
  ['哨戒龙纹', '警戒哨卫', '5 尺内可见生物被攻击命中', '交换位置并承受攻击', '熟练', 'reaction'],
  ['高等招待龙纹', '宾至如归', '施放净化饮食时替换常规效果', '30 尺内所选生物力竭降低一级并获得临时生命'],
  ['高等畜牧龙纹', '震服万兽', '30 尺内可见的野兽或怪兽', '感知豁免失败则恐慌至你下回合开始', '熟练', 'action'],
  ['奥法艺术家', '激励魔法', '施放幻术，30 尺内盟友能看见你', '该盟友获得英雄激励'],
  ['奥法渗透者', '诡影迷踪', '附赠动作', '执行回避', '熟练', 'bonus'],
  ['奥法预言家', '助人预兆', '自己或 30 尺内可见生物豁免失败', '豁免 +1d4', '熟练', 'reaction'],
  ['奥法超负荷', '能量如潮', '塑能法术造成伤害', '一枚伤害骰加熟练加值'],
  ['奥法护佑者', '迅捷抵抗', '用附赠动作施放抵抗术', '已施放抵抗术', '熟练', 'bonus'],
  ['奥法殡葬师', '晓亡之理', '已用协助动作稳定 0 生命生物', '获得英雄激励'],
  ['咒能爆发之恩惠', '法术过载', '用法术位施放伤害法术，先攻也恢复', '伤害骰 1、2 视为 3，受伤生物倒地', 1, '', '短休'],
  ['命运眷顾之恩惠', '重掷豁免', '豁免失败', '重掷并采用新结果', 1, '', '回合'],
  ['汲魂饮魄之恩惠', '生命虹吸', '120 尺内敌人生命降至 0', '恢复 50 点生命', 1, 'reaction', '短休'],
  ['新晋龙巫教徒', '饮惧为励', '你成为恐惧源且没有英雄激励', '获得英雄激励', 1, '', '短休'],
  ['沉溺痛苦', '坚韧身躯', '受到钝击、穿刺或挥砍伤害后', '抵抗这三类伤害至下回合开始', 1, 'reaction', '短休'],
  ['预言专家', '先见干预', '60 尺内可见生物进行 D20 检定', '令本次检定具有优势或劣势', 1, 'reaction'],
  ['妖精诡术', '惊惶打击', '攻击命中目标', '感知豁免失败则后续豁免有劣势，至你下回合结束', '熟练'],
  ['汇灵低语', '怪谲尖嚎', '被攻击命中', '护甲等级对该攻击加熟练加值', '熟练', 'reaction'],
  ['巨灵魔法', '祈愿魔法', '魔法动作', '施放一道施法时间为动作的术士一环法术', 1, 'action'],
  ['高等守御龙纹', '固若金汤', '自己或 30 尺内可见生物被攻击', '该次攻击具有劣势', '熟练', 'reaction'],
  ['光明使者', '日耀之辉', '施放光亮术', '光照视为阳光'],
  ['活体幽影', '延伸打击', '自己回合以攻击或魔法动作近战攻击', '触及范围 +10 尺', '熟练'],
  ['贵族信念', '执旗者', '60 尺内至多三名可见你的生物', '可用反应起立，并获得信念保护至多 1 分钟', 1, 'bonus'],
  ['吻痕', '甘之如饴', '近战武器或徒手造成伤害后', '目标受到魅惑', 1, 'bonus', '短休'],
  ['迷雾行者', '迷雾行走', '受伤或抵抗受擒、束缚的豁免失败', '传送至多 15 尺', '熟练', 'reaction'],
  ['迷锁触碰', '迷锁守护', '法术攻击命中你或对抗法术豁免失败', '按迷锁触碰魔法表结算', '熟练', 'reaction'],
  ['穿界者', '穿界步', '可见空位，每回合一次，消耗 15 尺移动', '传送至多 15 尺', '熟练', 'speed'],
  ['紫龙新兵', '重整姿态', '掷先攻时未失能，30 尺内可见目标', '至多熟练加值名生物获得英雄激励'],
  ['残尸败蜕', '疽腐蚀骨', '造成暗蚀伤害', '一名受伤目标中毒至你下回合开始', 1, '', '短休'],
  ['咎罪责难', '光耀打击', '造成光耀伤害，目标至多巨型', '目标倒地', 1, '', '短休'],
  ['锐眼', '锐眼', '搜索或研究动作中的属性检定', '检定具有优势', '熟练'],
  ['法术诡计', '覆身法术', '用法术位施放耗费动作的法术后', '同时疾走和躲藏', '属性', 'bonus'],
  ['无休狂宴', '无休狂宴', '60 尺内可见盟友消耗英雄激励且自己没有', '获得英雄激励', '熟练', '', '短休'],
  ['万化本质', '强韧内构', '体质豁免失败', '豁免 +1d4', '熟练', 'reaction'],
  ['吸血鬼玩物', '及时撤退', '附赠动作', '疾走或撤离', '熟练', 'bonus'],
]
export function featModifier(sheet: CharacterSheet, name: string) {
  const key = Object.keys(sheet.featureChoices).find((k) => k.startsWith('专长 · ') && sheet.featureChoices[k] === name)
  const stat =
    key && sheet.attributes.find((a) => a.label === sheet.featureChoices[key.replace('专长 · ', '专长属性 · ')])
  return stat ? Math.floor((stat.value - 10) / 2) : 0
}
export function conditionsFor(sheet: CharacterSheet) {
  const owned = featNames(sheet)
  return conditions
    .filter(([name]) => owned.includes(name))
    .map(([feat, title, when, result, count, cost, reset]) => ({
      key: 'trigger:' + title,
      feat,
      title,
      when,
      result,
      cost,
      reset: reset || '长休',
      max:
        count === '熟练'
          ? sheet.combat.proficiencyBonus
          : count === '属性'
            ? Math.max(0, featModifier(sheet, feat))
            : 1,
    }))
}
