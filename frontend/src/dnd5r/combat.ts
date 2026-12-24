import type { CharacterDetail } from '../api/types'
import { conditionsFor } from './conditions'
import { companionPools } from './companions'
import { classes } from './rules'
import data from './progression.json'
import { books } from './books'
import { tracks, classLevel, type Track } from './multiclass'

interface Caster {
  type?: string
  ability?: string
  prepared?: number[]
  cantrips?: number[]
}
type Levels = Record<number, string[]>
interface Path extends Caster {
  levels: Levels
  grants: Record<string, Levels>
}
interface Career extends Caster {
  features: Levels
  paths: Record<string, Path>
  uses: number[]
  masteries?: Record<number, number>
}
export const careers: Record<string, Career> = Object.fromEntries(
  Object.entries({ ...data.classes, 奇械师: books.career }).map(([name, c]) => [name, { ...c, paths: { ...c.paths } }])
)
for (const p of books.paths)
  careers[p.job].paths[p.name] = {
    levels: p.levels as unknown as Levels,
    grants: p.grants as unknown as Record<string, Levels>,
  }
export const castingFor = (t: Track) => (careers[t.name]?.type ? careers[t.name] : careers[t.name]?.paths[t.sub])
export function sharedSlots(card: CharacterDetail) {
  const sources = tracks(card).filter((t) => {
    const type = castingFor(t)?.type
    return type && type !== 'pact'
  })
  if (sources.length === 1) return slots(castingFor(sources[0]).type, sources[0].level)
  const effective = sources.reduce((n, t) => {
    const type = castingFor(t).type
    return n + (type === 'artificer' ? Math.ceil(t.level / 2) : type === '1/3' ? Math.floor(t.level / 3) : t.level)
  }, 0)
  return slots('full', effective)
}
export function slots(type: string | undefined, level: number): number[] {
  return (data.slots as Record<string, number[][]>)[type || '']?.[level - 1] || []
}
export const modifier = (card: CharacterDetail, key: string) =>
  Math.floor(((card.sheet.attributes.find((x) => x.key === key)?.value ?? 10) - 10) / 2)
export const hitDie = (job: string) => classes.find((c) => c.name === job)?.hd || 8
export const die = (card: CharacterDetail) => hitDie(card.className || '')
export const proficiency = (level: number) => 2 + Math.floor((level - 1) / 4)
export const ranks = ['戏法', '一环', '二环', '三环', '四环', '五环', '六环', '七环', '八环', '九环']
export const pickList = (s?: string) => s?.split('、').filter(Boolean) || []
export const values = (card: CharacterDetail, key: string) =>
  Object.entries(card.sheet.featureChoices)
    .filter(([k]) => k === key || k.startsWith(key + ' · '))
    .flatMap(([, v]) => pickList(v))

export type Recovery = '回合' | '短休' | '短休 +1' | '长休' | '手动' | '长休清零'
export interface Pool {
  key: string
  spell?: { name: string; level: number }
  label: string
  max: number
  current: number
  recovery: Recovery
  group: string
}
export function pools(card: CharacterDetail) {
  const { level: l, sheet, className: job = '', subclassName: sub = '', raceName: race } = card
  const career = careers[job]
  const rows: Pool[] = []
  if (!career) return rows
  const pb = proficiency(l)
  const wis = Math.max(1, modifier(card, 'WIS')),
    cha = Math.max(1, modifier(card, 'CHA'))
  const choices = sheet.featureChoices
  const feats = [sheet.backgroundFeatureName, choices.人类起源专长, ...values(card, '专长')]
  let group = '战斗'
  function add(key: string, label: string, max = 1, recovery: Recovery = '长休', initial = max, spell?: Pool['spell']) {
    if (max < 1 && key !== 'speed') return
    const current = Math.min(max, Math.max(0, sheet.resourceValues?.[key] ?? initial))
    const existing = rows.find((x) => x.key === key)
    if (existing) {
      if (max > existing.max) {
        existing.max = max
        existing.current = Math.min(max, sheet.resourceValues?.[key] ?? max)
      }
      return
    }
    rows.push({ key, label, max, current, recovery, group, spell })
  }
  add('hp', '生命值', sheet.combat.hitPoints)
  add('temp', '临时生命', 9999, '长休清零', 0)
  const progress = tracks(card)
  const dice = new Map<number, number>()
  for (const t of progress) dice.set(hitDie(t.name), (dice.get(hitDie(t.name)) || 0) + t.level)
  for (const [sides, count] of dice) add(sides === die(card) ? 'dice' : 'dice:' + sides, '生命骰 d' + sides, count)
  add('inspiration', '英雄激励', 1, race === '人类' ? '长休' : '手动', 0)
  add('action', '动作', 1, '回合')
  add('bonus', '附赠动作', 1, '回合')
  add('reaction', '反应', 1, '回合')
  const speed = Math.max(0, sheet.combat.speed - 5 * (sheet.resourceValues?.exhaustion || 0))
  add('speed', '移动（尺）', speed, '回合')
  add('focus', '维持专注', 1, '长休清零', 0)
  add('exhaustion', '力竭等级', 6, '手动', 0)
  add('death-ok', '死亡豁免成功', 3, '长休清零', 0)
  add('death-fail', '死亡豁免失败', 3, '长休清零', 0)
  group = '施法'
  sharedSlots(card).forEach((n, i) =>
    add('slot' + (i + 1), ranks[i + 1] + '法术位', n, '长休', n, { level: i + 1, name: '' }))
  slots('pact', classLevel(card, '魔契师')).forEach((n, i) =>
    add('pact', ranks[i + 1] + '契约位', n, '短休', n, { level: i + 1, name: '' }))
  const sorcerer = classLevel(card, '术士'),
    druid = classLevel(card, '德鲁伊')
  if (sorcerer >= 2 || druid >= 5) {
    const maxRank = Math.max([2, 3, 5, 7, 9].filter((n) => n <= sorcerer).length, druid === 20 ? 8 : druid >= 5 ? 1 : 0)
    for (let n = 1; n <= maxRank; n++) add('extra' + n, ranks[n] + '额外法术位', 9999, '长休清零', 0, { level: n, name: '' })
  }
  for (const entry of sheet.spells || []) {
    if (entry.note?.endsWith('休免费'))
      add(
        'free:' + entry.note + entry.name,
        entry.name + ' · ' + entry.note.split(' · ')[0],
        entry.name === '疗伤术' && entry.note.startsWith('医疗龙纹') && feats.includes('高等医疗龙纹') ? pb : 1,
        entry.note.endsWith('短休免费') ? '短休' : '长休',
        undefined,
        entry
      )
    const spell = { ...entry, note: entry.note?.split(' · ').at(-1) }
    if (
      spell.level &&
      (spell.note?.startsWith('魔法学徒') ||
        ['物种', '妖精触碰', '影界触碰', '心灵感应'].includes(spell.note || '') ||
        spell.note === '玄奥秘法' ||
        spell.note === '招牌法术')
    ) {
      add(
        spell.note + '-' + spell.name,
        spell.name + ' · ' + spell.note,
        spell.note === '物种' && choices.血系与传承 === '森林侏儒' ? pb : 1,
        spell.note === '招牌法术' ? '短休' : '长休',
        undefined,
        spell
      )
    }
  }
  for (const { name: job, level: l, sub } of progress) {
    group = '职业'
    const uses = careers[job].uses[l - 1]
    switch (job) {
      case '野蛮人':
        add('rage', '狂暴', uses, '短休 +1')
        if (l >= 15) add('persistent', '持久狂暴 · 恢复次数')
        break
      case '战士':
        add('wind', '回气', uses, '短休 +1')
        if (l >= 2) add('surge', '动作如潮', l >= 17 ? 2 : 1, '短休')
        if (l >= 9) add('indomitable', '不屈', l >= 17 ? 3 : l >= 13 ? 2 : 1)
        break
      case '吟游诗人':
        add('bard', '吟游诗人激励 d' + (l >= 15 ? 12 : l >= 10 ? 10 : l >= 5 ? 8 : 6), cha, l >= 5 ? '短休' : '长休')
        break
      case '牧师': {
        const dual = classLevel(card, '牧师') >= 2 && classLevel(card, '圣武士') >= 3
        add(dual ? 'channel:' + job : 'channel', dual ? job + ' · 引导神力' : '引导神力', uses, '短休 +1')
        if (l >= 10) add('divine', '神圣干预')
        break
      }
      case '德鲁伊':
        add('wild', '荒野形态', uses, '短休 +1')
        if (l >= 5) add('wild-slot', '荒野复苏 · 返还法术位')
        if (l >= 20) add('archdruid', '大德鲁伊 · 返还法术位')
        break
      case '武僧':
        if (l >= 2) {
          add('ki', '功力', l, '短休')
          add('metabolism', '运转周天')
        }
        break
      case '圣武士': {
        add('hands', '圣疗池', 5 * l)
        const dual = classLevel(card, '牧师') >= 2 && classLevel(card, '圣武士') >= 3
        add(dual ? 'channel:' + job : 'channel', dual ? job + ' · 引导神力' : '引导神力', uses, '短休 +1')
        if (l >= 2) add('smite', '至圣斩 · 免费')
        if (l >= 5) add('steed', '寻获坐骑 · 免费')
        break
      }
      case '游侠':
        add('mark', '猎人印记 · 免费', uses)
        if (l >= 10) add('tireless', '不知疲倦', wis)
        if (l >= 14) add('veil', '自然面纱', wis)
        break
      case '游荡者':
        if (l === 20) add('luck', '幸运一击', 1, '短休')
        break
      case '术士':
        add('innate', '先天术法', 2)
        add('sorcery', '术法点', uses)
        if (l >= 5) add('restore', '术法复苏')
        break
      case '魔契师':
        if (l >= 2) add('cunning', '秘法回流')
        if (l >= 9) add('contact', '异界探知 · 免费')
        if (values(card, '魔能祈唤').includes('守护馈赠')) add('protect', '守护馈赠')
        break
      case '奇械师':
        add('replica', '仿制魔法物品', uses, '手动')
        if (l >= 7) add('genius', '灵光一闪', Math.max(1, modifier(card, 'INT')))
        if (l >= 11) add('stored', '储法物品', Math.max(2, 2 * modifier(card, 'INT')))
        break
      case '法师':
        add('arcane', '奥术回想')
        break
    }
    group = '子职'
    function feature(at: number, name: string, max = 1, recovery: Recovery = '长休') {
      if (l >= at) add('sub-' + name, name, max, recovery)
    }
    switch (sub) {
      case '狂战士道途':
        feature(14, '威慑之姿')
        break
      case '狂热者道途':
        feature(3, '神之勇者 d12', l >= 17 ? 7 : l >= 12 ? 6 : l >= 6 ? 5 : 4)
        feature(10, '狂热威仪')
        feature(14, '神之狂暴')
        break
      case '魅心学院':
        feature(3, '惑心魔法')
        feature(6, '威仪作锦')
        feature(14, '不破威仪', 1, '短休')
        break
      case '光明领域':
        feature(3, '守御闪光', wis, l >= 6 ? '短休' : '长休')
        feature(17, '光冕', wis)
        break
      case '战争领域':
        feature(3, '战争祭司', wis, '短休')
        break
      case '大地结社':
        feature(6, '自然恢复')
        feature(6, '结社法术 · 免费')
        break
      case '月亮结社':
        feature(10, '月光飞步', wis)
        break
      case '星辰结社':
        feature(3, '光导箭 · 免费', wis)
        feature(6, '宇宙预兆', wis)
        break
      case '战斗大师':
        feature(3, '卓越骰 d' + (l >= 18 ? 12 : l >= 10 ? 10 : 8), l >= 15 ? 6 : l >= 7 ? 5 : 4, '短休')
        feature(7, '料敌机先')
        break
      case '灵能武士':
      case '魂刃':
        feature(3, '灵能骰 d' + (l >= 17 ? 12 : l >= 11 ? 10 : l >= 5 ? 8 : 6), pb * 2, '短休 +1')
        if (sub === '灵能武士') {
          feature(3, '念力控物', 1, '短休')
          feature(7, '灵力跃动', 1, '短休')
          feature(15, '力场壁垒')
          feature(18, '念力宗师')
        } else {
          feature(3, '心灵低语 · 免费')
          feature(13, '灵能面纱')
          feature(17, '撕裂心智')
        }
        break
      case '散打武者':
        feature(6, '混元体', wis)
        break
      case '命流武者':
        feature(11, '生杀予夺', wis)
        feature(17, '命极之手')
        break
      case '荣耀之誓':
        feature(15, '辉煌防御', cha)
        feature(20, '现世传说')
        break
      case '古贤之誓':
        feature(15, '不灭哨卫')
        feature(20, '上古斗士')
        break
      case '奉献之誓':
        feature(20, '至圣光轮')
        break
      case '复仇之誓':
        feature(20, '复仇天使')
        break
      case '妖精漫游者':
        feature(11, '精宸所与')
        feature(15, '雾行漫游', wis)
        break
      case '幽域追踪者':
        feature(3, '恐惧伏击', wis)
        break
      case '诡术师':
        feature(17, '法术窃贼')
        break
      case '畸变术法':
        feature(18, '扭曲爆裂')
        break
      case '时械术法':
        feature(3, '归复平衡', cha)
        feature(14, '序列意识')
        feature(18, '时械矩阵')
        break
      case '龙族术法':
        feature(14, '龙翼')
        feature(18, '龙伴')
        break
      case '狂野术法':
        feature(3, '混沌之潮')
        feature(18, '驯服浪涌')
        break
      case '至高妖精宗主':
        feature(3, '妖精步伐', cha)
        feature(10, '斗转星移')
        break
      case '天界宗主':
        feature(3, '治愈之光 d6', l + 1)
        feature(14, '灼光复仇')
        break
      case '邪魔宗主':
        feature(6, '黑暗强运', cha)
        feature(14, '直坠噩梦')
        break
      case '旧日支配者宗主':
        feature(6, '锐眼斗士', 1, '短休')
        break
      case '防护师':
        feature(3, '奥术守御', l * 2 + modifier(card, 'INT'))
        feature(3, '创建结界')
        break
      case '预言师':
        feature(3, '预兆', l >= 14 ? 3 : 2)
        feature(10, '天眼通', 1, '短休')
        break
      case '塑能师':
        feature(14, '超限导能 · 安全使用')
        break
      case '幻术师':
        feature(6, '魅影生物 · 野兽')
        feature(6, '魅影生物 · 妖精')
        feature(10, '幻影化形', 1, '短休')
        break
    }
    const intelligence = Math.max(1, modifier(card, 'INT'))
    switch (sub) {
      case '野兽道途':
        feature(10, '感染之怒', pb)
        feature(14, '狩猎之唤', pb)
        break
      case '狂野魔法道途':
        feature(3, '魔法察觉', pb)
        feature(6, '振奋魔法', pb)
        break
      case '雄辩学院':
        feature(6, '统一言说 · 免费')
        feature(14, '传播鼓舞', cha)
        break
      case '坟墓领域':
        feature(6, '死门哨卫', wis)
        break
      case '梦境结社':
        feature(3, '夏之王庭的芬馥 d6', l)
        feature(10, '隐匿通途', wis)
        break
      case '牧人结社':
        feature(3, '精魂图腾', 1, '短休')
        break
      case '魔射手':
        feature(3, '奥术射击', intelligence, '短休')
        break
      case '符文骑士':
        feature(3, '巨人之力', pb)
        break
      case '骁骑士':
        feature(7, '守护战技', Math.max(1, modifier(card, 'CON')))
        break
      case '边界行者':
        feature(3, '侦测传送门', 1, '短休')
        feature(7, '以太漫步', 1, '短休')
        break
      case '怪物杀手':
        feature(3, '猎手感知', wis)
        break
      case '集群守卫':
        feature(7, '翻腾浪涌', pb)
        break
      case '龙兽守卫':
        feature(3, '龙兽伙伴 · 免费')
        feature(11, '龙兽吐息 · 免费')
        break
      case '鬼魅':
        feature(3, '墓冢哀嚎', Math.max(1, modifier(card, 'DEX')))
        break
      case '死灵宗主':
        feature(3, '战栗形态', cha)
        break
      case '深海意志宗主':
        feature(3, '深海触手', pb)
        break
      case '巨灵宗主':
        feature(6, '元素赐福', pb)
        break
      case '制图师':
        feature(3, '地图魔法', intelligence)
        break
      case '剑咏者':
        feature(3, '剑歌', intelligence)
        break
      case '炼金师':
        feature(9, '复原药剂', intelligence)
        feature(3, '实验性灵药', l >= 15 ? 5 : l >= 9 ? 4 : l >= 5 ? 3 : 2)
        break
      case '魔炮师':
        feature(3, '魔能炮台 · 免费')
        break
      case '战地匠师':
        feature(9, '奥能震荡', intelligence)
        break
      case '武士':
        feature(3, '斗战之魂', 3)
        break

      case '咒剑宗主':
        feature(3, '咒剑诅咒', 1, '短休')
        break
      case '回音骑士':
        feature(3, '释放化身', Math.max(1, modifier(card, 'CON')))
        break
      case '和平领域':
        feature(3, '勇气联结', pb)
        break
      case '暮光领域':
        feature(3, '黑夜明目 · 分享')
        feature(6, '午夜飞步', pb)
        break
      case '时间魔法':
        feature(3, '时间变幻', 2)
        break
    }
  }
  group = '物种与专长'
  if (race === '兔人') add('hop', '兔子跳', pb)
  if (race === '地精') add('fury', '以小博大', pb)
  if (race === '狗头人') add('cry', '龙吼', pb)
  if (race === '蜥蜴人') add('jaws', '饥渴之喉', pb)
  if (race === '雅灵') add('step', '妖精步伐', pb)
  if (race === '影灵') add('raven', '鸦后祝福', pb)
  if (race === '费尔伯格人') add('hidden', '神隐步', pb)
  if (race === '天狗') add('recall', '天狗回想', pb)
  if (race === '化兽者') add('shift', '化形', pb)
  if (race === '龙裔') {
    add('breath', '吐息武器', pb)
    if (l >= 5) add('flight', '龙族飞翼')
  }
  if (race === '阿斯莫') {
    add('healing', '治愈之手')
    if (l >= 3) add('revelation', '天界启示')
  }
  if (race === '兽人') {
    add('rush', '激昂冲锋', pb, '短休')
    add('endure', '坚韧不屈')
  }
  if (race === '矮人') add('stone', '石中精妙', pb)
  if (race === '歌利亚') {
    add('giant', '巨人先祖', pb)
    if (l >= 5) add('large', '大型形态')
  }
  if (feats.includes('幸运')) add('lucky', '幸运点', pb)
  if (feats.includes('巫师杀手')) add('slayer', '巫师杀手', 1, '短休')
  if (feats.includes('强力恢复之恩惠')) {
    add('boon', '背水一战')
    add('boon-dice', '恩惠治疗池 d10', 10)
  }
  if (feats.includes('扭曲命运之恩惠')) add('fate', '扭曲命运之恩惠', 1, '短休')
  if (feats.includes('仪式施法者')) add('ritual', '快速仪式')
  if (feats.includes('大厨')) add('snacks', '大厨点心', pb, '手动', 0)
  for (const c of conditionsFor(sheet)) add(c.key, c.title, c.max, c.reset)
  if (feats.includes('穿界者')) add('stepTurn', '穿界步 · 本回合', 1, '回合')
  if (feats.includes('光明使者')) add('sunHeal', '日之疗愈', 1, '短休')
  if (feats.includes('共生存在')) add('symbiote', '恒久共生', pb)
  if (feats.includes('强效龙纹')) add('markSlot', '龙纹专用 · ' + ranks[Math.min(5, Math.ceil(l / 2))], 1, '短休')
  if (feats.includes('异种龙纹')) add('fortitude', '异种坚韧', 1, feats.includes('高等异种龙纹') ? '短休' : '长休')
  if (feats.includes('高等异种龙纹')) add('markHit', '灵感龙纹', pb)
  if (feats.includes('咒火火花')) {
    add('absorb', '魔法吸收', 1, '回合')
    add('spark', '咒火之焰', pb)
  }
  if (feats.includes('咒火专家')) add('fuel', '咒火燎原', 1, '回合')
  if (feats.includes('嗜血')) {
    add('feast', '血腥饕宴', pb)
    add('feastTurn', '饕宴 · 本回合', 1, '回合')
  }
  if (feats.includes('魔宠密友')) add('friend', '魔宠协助', pb)
  if (feats.includes('尚武魔宠') || feats.includes('元素魔宠')) add('petReaction', '魔宠反应', 1, '回合')
  if (feats.includes('紫龙指挥官')) add('encourage', '鼓励盟友', pb)
  if (feats.includes('法术抗性')) add('resist', '法术抗性', pb)
  if (feats.includes('生还者')) add('iron', '我心如铁')
  if (feats.includes('吸血鬼猎人')) add('ward', '活力守御', 1, '短休')
  if (feats.includes('寒地施法者')) add('chill', '寒冷命中', 1, '回合')
  group = '子职'
  if (progress.some((t) => t.sub === '战地匠师')) {
    add('repair', '钢铁守卫 · 修理', 3)
    add('guardReaction', '钢铁守卫 · 反应', 1, '回合')
  }
  if (progress.some((t) => t.sub === '苏生师')) add('createReborn', '苏生伴兵 · 免费')
  if (progress.some((t) => t.sub === '创造学院' && t.level >= 6)) add('danceItem', '活化表演 · 免费')
  rows.push(...companionPools(card))
  group = '自定义'
  for (const [key, entry] of Object.entries(choices)) {
    if (!key.startsWith('pool:')) continue
    const [cap, mode] = entry.split('|')
    if (!Number.isInteger(Number(cap)) || Number(cap) < 1 || Number(cap) > 9999) continue
    if (['回合', '短休', '短休 +1', '长休', '手动'].includes(mode))
      add(key, key.slice(5), Number(cap), mode as Recovery)
  }
  return rows
}

export type State = Record<string, number>
export function recover(rows: Pool[], mode: '回合' | '短休' | '长休'): State {
  const changes: State = {}
  for (const r of rows) {
    if (mode === '长休' && r.key === 'exhaustion') changes[r.key] = Math.max(0, r.current - 1)
    if (r.recovery === '手动') continue
    if (mode === '长休') changes[r.key] = r.recovery === '长休清零' ? 0 : r.max
    else if (r.recovery === '回合' || r.recovery === mode) changes[r.key] = r.max
    else if (mode === '短休' && r.recovery === '短休 +1') changes[r.key] = Math.min(r.max, r.current + 1)
  }
  return changes
}
export function changeHp(rows: Pool[], amount: number): State {
  const hp = rows.find((r) => r.key === 'hp')!
  const temp = rows.find((r) => r.key === 'temp')!.current
  const absorbed = Math.min(temp, Math.max(0, -amount))
  const value = Math.max(0, Math.min(hp.max, hp.current + amount + absorbed))
  return { hp: value, temp: temp - absorbed, ...(value ? { 'death-ok': 0, 'death-fail': 0 } : {}) }
}
// Retain spent uses when a maximum increases, including a pact slot's change of rank.
export function rebase(old: CharacterDetail, next: CharacterDetail): State {
  const changes: State = {}
  const before = pools(old)
  for (const pool of pools(next)) {
    const prev = before.find((x) => x.key === pool.key)
    if (!prev && pool.key.startsWith('channel:')) {
      const single = before.find((x) => x.key === 'channel')
      const source = classLevel(old, '牧师') >= 2 ? '牧师' : '圣武士'
      if (single && pool.key === 'channel:' + source) changes[pool.key] = single.current
    }
    if (pool.key.startsWith('pet:') && !prev?.current) continue
    if (prev && prev.max !== pool.max && old.sheet.resourceValues?.[pool.key] != null)
      changes[pool.key] = Math.max(0, prev.current + pool.max - prev.max)
  }
  return changes
}
