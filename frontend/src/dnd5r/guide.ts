import { classes, backgrounds, races, labels, skillKeys } from './rules'
import { books, bookOf, bookTitle, spellList } from './books'
import { careers, ranks } from './combat'
import { originHint, pathHint, jobHint } from './guidance'
import { portrait } from './portraits'
import { features, choices, mastery } from './quickReference'
import core from './progression.json'
import { lineagesGuide } from './lineageGuide'
import { stories } from './originStories'
import { speciesGuide, speciesTraits } from './speciesGuide'
import { featUses, everydayChoices } from './choiceGuide'
import { spellUses } from './spellUses'
import spellDescriptions from './spellDescriptions.json'
import data from './guideData.json'

const terms: Record<string, string> = {
  生命骰:
    '由职业决定骰型。短休时可以逐颗消耗，每颗恢复掷骰结果加体质调整值的生命值，最低为零。长休后恢复已用的生命骰。',
  熟练加值: '按角色总等级计算。1 级为 +2，5、9、13、17 级各提高 1。兼职时共用同一加值。',
  专精: '指定的熟练技能在检定时加入双倍熟练加值。',
  豁免: '抵抗某种效果时掷 d20，加对应属性调整值。拥有该豁免的熟练时再加熟练加值。',
  护甲等级: '攻击检定达到或超过目标的护甲等级即可命中。多种基础护甲等级算法只能选一种。',
  先攻: '战斗开始时进行敏捷检定，按结果从高到低行动。',
  被动察觉: '通常为 10 加上感知（察觉）检定加值。优势加 5，劣势减 5。',
  动作: '每回合通常有一个动作，可用来攻击、疾走、撤离、闪避或施展相应法术等。',
  附赠动作: '特性或法术允许时，你可以在自己回合使用一次附赠动作。',
  反应: '满足指定触发条件才能使用。用过后要等到自己下回合开始才能再次使用。',
  专注: '同时只能专注一个效果。受伤时进行体质豁免，难度为 10 与伤害的一半取高，最高 30。失败则失去专注。',
  戏法: '零环法术，施展时无需消耗法术位。',
  法术位: '施展有环阶的法术通常要消耗同环或更高环的法术位。仅有高环位不会自动学会高环法术。',
  仪式: '已准备的仪式法术通常可多花 10 分钟施展，免去法术位消耗。',
  短休: '至少休整一小时，期间可消耗生命骰治疗，并恢复注明短休回复的能力。',
  长休: '通常至少休整八小时。完成后恢复生命值、生命骰和注明长休回复的资源。',
  英雄激励: '掷骰后可以消耗它立即重掷一颗骰子，必须采用新结果。每人同时只能持有一份。',
  武器精通: '在你选定的武器类型上使用其精通属性。具体可选项和数量由职业决定。',
  额外攻击: '在自己回合执行攻击动作时增加攻击次数。多个职业的同名特性不会相加。',
  动作如潮: '在自己回合额外执行一个动作，不能用于魔法动作。短休或长休后恢复。',
  回气: '用附赠动作恢复 1d10 加战士等级的生命值。短休恢复一次使用次数，长休恢复全部。',
  黑暗视觉: '在特性指定的距离内，把微光当作明亮光照，把黑暗当作微光。在黑暗中只能分辨灰度。',
  优势: '掷两颗 d20，取较高结果。有劣势时两者抵消。',
  劣势: '掷两颗 d20，取较低结果。有优势时两者抵消。',
  力量: '影响身体力量、负重、跳跃和多数近战武器攻击。',
  敏捷: '影响先攻、隐匿、远程武器攻击和部分护甲等级。',
  体质: '影响每级生命值和维持专注的豁免。',
  智力: '用于推理、学识和法师、奇械师施法。',
  感知: '用于察觉、洞悉和牧师、德鲁伊、游侠施法。',
  魅力: '用于交涉、表演和吟游诗人、圣武士、术士、魔契师施法。',
}
const skills: Record<string, string> = {
  运动: '攀爬、游泳与跳跃',
  体操: '保持平衡或翻腾落地',
  巧手: '藏匿小物或暗中取物',
  隐匿: '避开视线与听觉',
  奥秘: '辨认魔法与位面知识',
  历史: '回忆人物与历史事件',
  调查: '分析线索，推断机关原理',
  自然: '辨识地形、动植物与天气',
  宗教: '辨认神祇、圣徽与仪式',
  驯兽: '安抚动物，控制坐骑',
  洞悉: '判断意图与情绪',
  医药: '诊断病症，稳定伤者',
  察觉: '发现埋伏或细微声响',
  生存: '追踪、辨向与野外觅食',
  欺瞒: '编造说辞或掩饰真相',
  威吓: '以威胁迫使对方退让',
  表演: '用音乐、舞蹈或戏剧打动观众',
  游说: '以诚恳交涉争取合作',
}
const styles: Record<string, string> = {
  箭术: '远程武器攻击检定 +2。',
  盲斗: '获得 10 尺盲视。',
  防御: '穿着轻甲、中甲或重甲时，护甲等级 +1。',
  对决: '单手持近战武器且未持其他武器时，该武器伤害 +2。',
  巨武器战斗: '双手使用两用或双手近战武器时，可将伤害骰上的 1 或 2 视为 3。',
  拦截: '用反应减轻附近同伴受到的攻击伤害。',
  守护: '持盾时可用反应干扰针对身边同伴的攻击。',
  投掷武器战斗: '以投掷武器进行远程攻击时，伤害 +2。',
  双武器战斗: '轻型武器提供的额外攻击可以加入属性调整值作为伤害加值。',
  徒手战斗: '提高徒手打击伤害，并可伤害正被你擒抱的生物。',
  奥法武斗家: '学习法师戏法，补充武器以外的攻击和辅助手段。',
}
const schools: Record<string, string> = {
  A: '防护',
  C: '咒法',
  D: '预言',
  E: '惑控',
  V: '塑能',
  I: '幻术',
  N: '死灵',
  T: '变化',
}
const stats = (keys: string[]) => keys.map((k) => labels[k]).join('、')
const lines = (...items: string[]) => items.filter(Boolean).join('\n')
const levels = (list: Record<number, string[]>) =>
  Object.entries(list)
    .map(([level, names]) => level + ' 级　' + names.join('、'))
    .join('\n')
function entry(kind: string, name: string, brief: string, meta = '', body = '', imageUrl = '') {
  const source = ['职业', '子职', '物种', '背景', '专长', '法术', '新增方案'].includes(kind) ? bookOf(kind, name) : ''
  return {
    key: '5R/' + kind + '/' + name,
    title: name,
    summary: ['5R', kind, source && bookTitle(source)].filter(Boolean).join(' · '),
    content: lines(brief, kind === '职业' ? '' : meta, body),
    brief,
    meta,
    imageUrl,
  }
}
type Item = ReturnType<typeof entry>
const byKind = new Map<string, Item>(),
  byName = new Map<string, Item>()
function add(item: Item) {
  byKind.set(item.key, item)
  byName.set(item.title, item)
}
for (const [name, hint] of Object.entries(features)) add(entry('特性', name, hint))
for (const [name, hint] of Object.entries(choices)) add(entry('选择', name, hint))
for (const [name, hint] of Object.entries(everydayChoices)) add(entry('选择', name, hint))
for (const [name, hint] of Object.entries(mastery)) add(entry('精通属性', name, hint))
for (const [name, [damage, trait, range]] of Object.entries(data.weapons))
  add(entry('武器', name, damage + ' · ' + trait, range, mastery[trait]))
for (const p of books.plans) add(entry('新增方案', p.name, '奇械师 ' + p.level + ' 级起可学习仿制方案。'))
for (const [name, { story, effect, prompt }] of Object.entries(lineagesGuide))
  add(entry('血系', name, story, effect, '扮演灵感　' + prompt))
for (const job of classes) {
  const c = careers[job.name]
  add(
    entry(
      '职业',
      job.name,
      jobHint[job.name],
      'd' + job.hd + ' · ' + job.primary.map((k) => labels[k]).join(job.name === '战士' ? ' / ' : ' + '),
      lines(
        '生命骰　d' +
          job.hd +
          '　主要属性　' +
          job.primary.map((k) => labels[k]).join(job.name === '战士' ? '或' : '和'),
        '豁免熟练　' + stats(job.saves),
        '技能选 ' + job.count + ' 项　' + job.skills.join('、'),
        '护甲训练　' + (job.armor.join('、') || '无'),
        '武器　' + job.weapons.join('、'),
        '3 级子职　' + Object.keys(c.paths).join('、'),
        levels(c.features)
      ),
      portrait(job.name)
    )
  )
  for (const [name, p] of Object.entries(c.paths)) {
    add(
      entry(
        '子职',
        name,
        pathHint[name],
        job.name + ' · 3 级',
        lines(levels(p.levels), ...Object.entries(p.grants).map(([key, list]) => key + '\n' + levels(list))),
        portrait(name)
      )
    )
  }
}
for (const r of races) {
  const descriptions: string[] = []
  for (const trait of r.traits) {
    const hint = speciesTraits[r.name + '/' + trait] ||
      (trait === '敏锐感官' && 'fixed' in r ? '获得察觉熟练。' : '') ||
      speciesTraits[trait] || features[trait] || terms[trait]
    if (!hint) continue
    // 不把同名的地方规则注册成全局关键词。
    const item = entry('物种特性/' + r.name, trait, hint)
    byKind.set(item.key, item)
    descriptions.push(trait + '　' + hint)
  }
  add(entry('物种', r.name, speciesGuide[r.name], r.sizes.join('或') + ' · ' + r.speed + ' 尺', lines(...descriptions)))
}
for (const [name, hint] of Object.entries({
  守序善良: '遵循准则，保护弱者。',
  中立善良: '以帮助他人为先。',
  混乱善良: '为善行打破不公的规矩。',
  守序中立: '恪守职责和承诺。',
  绝对中立: '视情况权衡各方立场。',
  混乱中立: '珍视自由，随心而行。',
  守序邪恶: '利用秩序谋取私利。',
  中立邪恶: '为达目的不惜损害他人。',
  混乱邪恶: '放任破坏与暴力的冲动。',
})) add(entry('阵营', name, hint))
for (const [name, hint] of Object.entries(skills))
  add(entry('技能', name, hint, labels[skillKeys[name]], '熟练后，相关检定加上熟练加值。'))
for (const f of [...core.feats, ...books.feats]) {
  const bonus = f.stats.length ? stats(f.stats) + ' 任选一项 +1' : ''
  const effect = 'benefits' in f ? f.benefits.join('、') : data.benefits[f.name as keyof typeof data.benefits]
  const req = 'level' in f ? f.level : f.epic ? 19 : 4
  add(
    entry(
      '专长',
      f.name,
      featUses[f.name] || effect || bonus || '查看选取条件',
      req + ' 级起',
      lines(
        featUses[f.name] ? effect : '',
        effect ? bonus : '',
        f.needs.length ? stats(f.needs) + ' 中一项达到 13' : '',
        'requires' in f ? f.requires.join('、') : ''
      )
    )
  )
}
for (const [name, hint] of Object.entries({ ...originHint, ...styles }))
  add(entry('专长', name, hint, styles[name] ? '战斗风格' : '起源专长'))
for (const name of new Set(backgrounds.map((b) => b.feat)))
  if (name.startsWith('魔法学徒'))
    add(
      entry(
        '专长',
        name,
        '从' + name.split('·')[1] + '法术表选择两道戏法和一道一环法术。',
        '起源专长',
        '一环法术每次长休可免费施展一次，也可以消耗法术位施展。'
      )
    )
add(entry('专长', '黑暗赠礼', '选择一份超自然赠礼，同时承担与其相伴的代价。', '随背景选择'))
for (const b of backgrounds)
  add(entry('背景', b.name, stories[b.name], '专长　' + b.feat, lines(
    byKind.get('5R/专长/' + b.feat)?.brief || '',
    '可加属性　' + stats(b.abilities),
    '技能　' + b.skills.join('、'),
    '工具　' + b.tool
  )))
for (const s of spellList) {
  const [time, range, duration, save, ritual] = data.details[s.name as keyof typeof data.details]
  const casting = [time, range, typeof duration === 'string' && duration.includes('专注') && '专注', ritual && '仪式']
    .filter(Boolean)
    .join(' · ')
  const use = spellUses[s.name]
  add(
    entry(
      '法术',
      s.name,
      use || casting,
      [ranks[s.level], schools[s.school], use && casting].filter(Boolean).join(' · '),
      lines(
        '持续时间　' + duration,
        save ? save + '豁免' : '',
        s.classes.join('、'),
        spellDescriptions[s.name as keyof typeof spellDescriptions]
      )
    )
  )
}
for (const [name, hint] of Object.entries(terms)) add(entry('规则', name, hint))
export function guide(name: string, kind = '') {
  if (kind.startsWith('物种特性/')) return byKind.get('5R/' + kind + '/' + name)
  if (kind === '狗头人遗赠') return byKind.get('5R/选择/' + name)
  const category = /武器精通/.test(kind)
    ? '武器'
    : /专长|战斗风格|黑暗赠礼/.test(kind)
      ? '专长'
      : /法术|戏法|一环|已准备|契约仪式/.test(kind)
        ? '法术'
        : /技能|专精/.test(kind)
          ? '技能'
          : kind
  return byKind.get('5R/' + category + '/' + name) || byName.get(name)
}
// Match the longest name at each position. Keep short ambiguous words out of running prose.
const starts = new Map<string, string[]>()
for (const name of byName.keys()) {
  if (
    name.length < 2 || everydayChoices[name] ||
    ['防御', '自然', '调查', '历史', '表演', '工匠', '幸运', '守护', '拦截', '攻击'].includes(name)
  )
    continue
  const list = starts.get(name[0]) || []
  list.push(name)
  starts.set(name[0], list)
}
for (const list of starts.values()) list.sort((a, b) => b.length - a.length)
export function segments(text: string, skip = '') {
  const seen = new Set([skip])
  const parts: { text: string; item?: Item }[] = []
  let start = 0
  for (let i = 0; i < text.length;) {
    const name = starts.get(text[i])?.find((n) => text.startsWith(n, i))
    if (!name) {
      i++
      continue
    }
    if (!seen.has(name)) {
      if (start < i) parts.push({ text: text.slice(start, i) })
      parts.push({ text: name, item: byKind.get('5R/物种特性/' + skip + '/' + name) || byName.get(name) })
      start = i + name.length
      seen.add(name)
    }
    i += name.length
  }
  if (start < text.length) parts.push({ text: text.slice(start) })
  return parts
}
