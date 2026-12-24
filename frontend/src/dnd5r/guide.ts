import { classes, backgrounds, races, labels, skillKeys } from './rules'
import { compareSpells, orderSpellEntries } from '../utils/spellOrder'
import { books, bookOf, bookTitle, compareSpellNames, spellList, spellsByName } from './books'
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
import { editionNote } from '../utils/editionNotes'
import data from './guideData.json'
import { baseName } from './loadout'
import { reference, choiceDetails, lineageDetails, termDetails, alignmentExamples, optionSources, equipmentNotes } from './reference'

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
  箭术: '使用远程武器时攻击检定 +2。投掷近战武器不享受此加值。',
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
const levels = (list: Record<number, string[]>, spells = false) => {
  const entries = Object.entries(list)
  if (spells) entries.sort(([a], [b]) => Number(b) - Number(a))
  return entries.map(([level, names]) =>
    level + ' 级　' + (spells ? [...names].sort(compareSpellNames) : names).join('、')
  ).join('\n')
}
function entry(kind: string, name: string, brief: string, meta = '', body = '', imageUrl = '') {
  const [category, owner] = kind.split('/')
  const source = category === '特性' && owner ? bookOf('子职',owner) || bookOf('职业',owner)
    : category === '物种特性' && owner ? bookOf('物种',owner)
    : ['职业', '子职', '物种', '背景', '专长', '法术', '新增方案'].includes(kind) ? bookOf(kind, name) : ''
  const adapted = source && ['XGE','TCE','SCAG','EGW','FTD','GGR','VRGR','DSotDQ','BGG','SCC'].includes(source)
    && (category === '子职' || (owner && category === '特性'))
  return {
    key: '5R/' + kind + '/' + name,
    title: name,
    summary: ['5R', ...kind.split('/'), source && bookTitle(source), adapted && '旧版子职按 5R 成长表获得'].filter(Boolean).join(' · '),
    content: kind === '法术' ? body : lines(brief, kind === '职业' ? '' : meta, body),
    brief,
    meta,
    imageUrl,
  }
}
type Item = ReturnType<typeof entry>
const byKind = new Map<string, Item>(),
  byName = new Map<string, Item>()
export const revisedTerms = () => Array.from(byKind.values())
function add(item: Item) {
  byKind.set(item.key, item)
  byName.set(item.title, item)
}
const featureBodies = new Map<string, string[]>()
for (const [key, body] of Object.entries(reference.特性)) {
  const [owner, name] = key.split('/')
  const item = entry('特性/' + owner, name, '', '', body)
  byKind.set(item.key, item)
  const bodies = featureBodies.get(name) || []
  bodies.push(body)
  featureBodies.set(name, bodies)
}
const traitBodies = new Map<string, string[]>()
for (const [key, body] of Object.entries(reference.物种特性)) {
  const [race, name] = key.split('/')
  const traits = traitBodies.get(name) || []
  traits.push(race + '　' + body)
  traitBodies.set(name, traits)
}
const roles: Record<string, string> = {
  保护者: '牧师/圣职', 奇术使: '牧师/圣职', 卫士: '德鲁伊/原初职能', 术师: '德鲁伊/原初职能',
}
for (const name of new Set([...Object.keys(features), ...featureBodies.keys(), ...traitBodies.keys()])) {
  const body = (featureBodies.get(name) || traitBodies.get(name))?.join('\n\n') || reference.特性[roles[name]] || spellDescriptions[name as keyof typeof spellDescriptions]
  add(entry('特性', name, features[name] || '', '', body))
}
for (const [name, hint] of Object.entries({ ...choices, ...everydayChoices })) {
  const option = core.options.find((x) => x.name === name)
  const requirement = option?.type === 'EI' ? '魔契师 ' + option.level + ' 级' + (option.requires ? ' · 需要' + option.requires : '') : ''
  add(entry('选择', name, hint, requirement, choiceDetails(name) || alignmentExamples[name]))
}
for (const [name, hint] of Object.entries(mastery)) add(entry('精通属性', name, hint, '', reference.精通属性[name]))
for (const [name, [damage, trait, range]] of Object.entries(data.weapons))
  add(entry('武器', name, damage + ' · ' + trait, range, reference.武器[name]))
for (const p of books.plans) add(entry('新增方案', p.name, '奇械师 ' + p.level + ' 级起可学习仿制方案。', '', reference.新增方案[p.name]))
for (const [name, { story, effect, prompt }] of Object.entries(lineagesGuide))
  add(entry('血系', name, story, effect, lines(lineageDetails(name), '扮演灵感　' + prompt)))
function featureSections(owner: string, names: string[]) {
  const sections: string[] = []
  for (const name of new Set(names)) {
    // Some older subclasses also list the options already expanded under a parent feature.
    if (sections.some((s) => s.includes('【' + name + '】'))) continue
    const body = reference.特性[owner + '/' + name]
    sections.push('【' + name + '】' + body.slice(body.indexOf('\n') + 1))
  }
  return sections.join('\n\n')
}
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
        '技能熟练　任选 ' + job.count + ' 项（' + job.skills.join('、') + '）',
        '护甲训练　' + (job.armor.join('、') || '无'),
        '武器　' + job.weapons.join('、'),
        '子职选择　3 级 · ' + Object.keys(c.paths).join('、'),
        '【职业成长】',
        levels(c.features),
        '一级特性\n' + featureSections(job.name, c.features[1]),
        '起始装备　' + reference.职业[job.name]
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
        lines(reference.子职[name], '【子职成长】', levels(p.levels),
          ...Object.entries(p.grants).map(([key, list]) => (key === 'default' ? '子职法术' : key) + '\n' + levels(list, true)),
          ...Object.entries(p.levels).map(([level, names]) => '\n' + level + ' 级特性\n' + featureSections(name, names))),
        portrait(name)
      )
    )
  }
}
for (const r of races) {
  const descriptions: string[] = []
  for (const [key, body] of Object.entries(reference.物种特性)) {
    if (!key.startsWith(r.name + '/')) continue
    const trait = key.slice(r.name.length + 1)
    const hint = speciesTraits[r.name + '/' + trait] || speciesTraits[trait] || features[trait] || terms[trait]
    const item = { ...entry('物种特性/' + r.name, trait, '', '', body), brief: hint || body.split('\n')[0] }
    byKind.set(item.key, item)
    descriptions.push('【' + trait + '】' + body)
  }
  add(entry('物种', r.name, speciesGuide[r.name], '体型　' + r.sizes.join('或') + '　速度　' + r.speed + ' 尺', descriptions.join('\n\n')))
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
})) add(entry('阵营', name, hint, '', lines(reference.规则.阵营, '扮演示例　' + alignmentExamples[name])))
for (const [name, hint] of Object.entries(skills))
  add(entry('技能', name, hint, labels[skillKeys[name]], lines(
    reference.技能[name === '体操' ? '特技' : name === '生存' ? '求生' : name],
    '通常掷 d20 加' + labels[skillKeys[name]] + '调整值。具有该技能熟练时加上熟练加值，具有专精时改为加上两倍熟练加值。'
  )))
function expansionRequirements(f: (typeof books.feats)[number]) {
  const paths = f.conditions.map(c => [
    c.level > 1 && c.level + ' 级',
    c.campaign.length && c.campaign.join('或') + '战役',
    ...c.feats.map(n => '已获得' + n),
    c.martial && '军用武器熟练',
    c.caster && '施法或契约魔法',
    c.features.length && c.features.join('或'),
    c.category.some(k => k === 'D') && '已有龙纹专长',
    c.exclusive.some(k => k === 'D') && '未获得其他龙纹专长',
  ].filter(Boolean).join('、'))
  if (!paths.length || paths.some(p => !p)) return ''
  return paths.length === 1 ? '先决条件　' + paths[0] : '满足以下任一组条件\n' + paths.map(p => '• ' + p).join('\n')
}
for (const f of [...core.feats, ...books.feats]) {
  const bonus = f.stats.length ? stats(f.stats) + (f.stats.length > 1 ? ' 任选一项' : '') + ' +1，最高 ' + (f.epic ? 30 : 20) : ''
  const effect = 'benefits' in f ? f.benefits.join('、') : data.benefits[f.name as keyof typeof data.benefits]
  const req = 'level' in f ? f.level : f.epic ? 19 : 4
  add(
    entry(
      '专长',
      f.name,
      featUses[f.name] || effect || bonus || '查看选取条件',
      req + ' 级起',
      lines(
        f.needs.length ? '属性要求　' + stats(f.needs) + ' 中一项达到 13' : '',
        'conditions' in f ? expansionRequirements(f) : f.magic ? '施法要求　施法或契约魔法特性' : '',
        'armor' in f && f.armor ? '受训要求　' + ({ light: '轻甲', medium: '中甲', heavy: '重甲', shield: '盾牌' } as Record<string, string>)[f.armor] : '',
        bonus ? '属性提升　' + bonus : '',
        '【效果】',
        reference.专长[f.name]
      )
    )
  )
}
for (const [name, hint] of Object.entries({ ...originHint, ...styles }))
  add(entry('专长', name, hint, styles[name] ? '战斗风格' : '起源专长', reference.专长[name.split('·')[0]]))
for (const name of new Set(backgrounds.map((b) => b.feat)))
  if (name.startsWith('魔法学徒'))
    add(
      entry(
        '专长',
        name,
        '从' + name.split('·')[1] + '法术表选择两道戏法和一道一环法术。',
        '起源专长',
        reference.专长.魔法学徒
      )
    )
add(entry('专长', '黑暗赠礼', '选择一份超自然赠礼，同时承担与其相伴的代价。', '随背景选择',
  '从以下赠礼中选择一项，点名称查看各自的能力与代价。\n' + books.feats.filter((f) => f.category === 'DG').map((f) => f.name).join('、')))
for (const b of backgrounds)
  add(entry('背景', b.name, stories[b.name], '专长　' + b.feat, lines(
    '属性加值　从' + stats(b.abilities) + '中选一项 +2、另一项 +1，或三项各 +1。加值后不能超过 20。',
    '技能　' + b.skills.join('、') + '　工具　' + b.tool,
    reference.背景[b.name],
    '【专长效果】', byKind.get('5R/专长/' + b.feat)?.content || ''
  )))
for (const s of [...spellList].sort(compareSpells)) {
  const [time, range, duration, save, ritual] = data.details[s.name as keyof typeof data.details]
  const casting = [time, range, typeof duration === 'string' && duration.includes('专注') && '专注', ritual && '仪式']
    .filter(Boolean)
    .join(' · ')
  const use = spellUses[s.name]
  const description = spellDescriptions[s.name as keyof typeof spellDescriptions]
  const split = description.indexOf('\n\n')
  const resources = [time, String(duration).includes('专注') && '专注'].filter(Boolean).join('、')
  add(
    entry(
      '法术',
      s.name,
      use || casting,
      [ranks[s.level], schools[s.school], use && casting, bookTitle(bookOf('法术', s.name))].filter(Boolean).join(' · '),
      lines(
        '类型　' + ranks[s.level] + ' · ' + schools[s.school] + '系',
        '资源　' + resources,
        ritual ? '仪式施法　通常需已准备。额外花费 10 分钟，不消耗法术位，不能升环。法师可直接阅读法术书中的这道法术以仪式施展。' : '',
        '施法距离　' + (range || '特殊'),
        '持续时间　' + String(duration).replace(/^专注，至多/, '至多 '),
        description.slice(0, split),
        save ? '豁免　' + save : '',
        s.classes.length ? '职业　' + s.classes.join('、') : '',
        '【效果】',
        description.slice(split + 2),
        editionNote(s.name, true)
      )
    )
  )
}
for (const [name, hint] of Object.entries(terms)) add(entry('规则', name, hint, '', termDetails(name)))
for (const [name, body] of Object.entries(reference.专长))
  if (!byKind.has('5R/专长/' + name)) byKind.set('5R/专长/' + name, entry('专长', name, '', '', body))
for (const [name, body] of Object.entries({ ...reference.物品, ...equipmentNotes })) {
  const item = entry('物品', name, '', '', body)
  byKind.set(item.key, item)
  if (!byName.has(name) && name.length >= 3) byName.set(name, item)
}
for (const [name, body] of Object.entries(reference.规则))
  if (!byName.has(name)) add(entry('规则', name, body))
for (const [name, body] of Object.entries(reference.语言))
  if (!byName.has(name)) add(entry('语言', name, body))
export function guide(name: string, kind = '') {
  if (kind.startsWith('物种特性/') || kind.startsWith('特性/')) return byKind.get('5R/' + kind + '/' + name)
  if (kind === '狗头人遗赠') return byKind.get('5R/选择/' + name)
  if (kind === '装备') {
    const base = baseName(name)
    return byKind.get('5R/武器/' + base) || byKind.get('5R/物品/' + base) ||
      byKind.get('5R/物品/' + name) || byName.get(name)
  }
  if (optionSources[kind]) {
    const body = reference.特性[optionSources[kind]]
    const benefit = body.split('\n').find((line) => line.startsWith('【' + name + '】'))
    return entry('选择/' + kind, name, benefit?.slice(name.length + 2) || features[name] || '', '', body)
  }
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
type ChoiceGroup = { title: string; options: string[]; selected: string[] }

export function isSpellGroup(group: ChoiceGroup) {
  return group.options.length > 0 && group.options.every(name => guide(name, group.title)?.key.startsWith('5R/法术/'))
}

// 按每个选项组可选的最高环位排列。同环保留流程顺序，例如先抄录再准备。
export function orderedSpellGroups<T extends ChoiceGroup>(groups: T[], review = false) {
  return orderSpellEntries(groups, group => {
    if (!group.options.length && group.title === '已准备') return { level: 1, name: '' }
    if (!group.title.startsWith('替换旧') && !isSpellGroup(group)) return
    const names = review ? group.selected : group.options
    const level = Math.max(...names.map(name => spellsByName.get(name)?.level ?? -1))
    return { level, name: '' }
  })
}

// Match the longest name at each position. Keep short ambiguous words out of running prose.
const starts = new Map<string, string[]>()
const contextual = new Set<string>()
for (const name of byName.keys()) {
  if (
    name.length < 2 || everydayChoices[name] ||
    ['防御', '自然', '调查', '历史', '表演', '工匠', '幸运', '守护', '拦截', '攻击'].includes(name)
  ) {
    if (!traitBodies.has(name) && !featureBodies.has(name)) continue
    contextual.add(name)
  }
  const list = starts.get(name[0]) || []
  list.push(name)
  starts.set(name[0], list)
}
for (const list of starts.values()) list.sort((a, b) => b.length - a.length)
export function segments(text: string, skip = '', owners: string[] = []) {
  const scoped = owners.length ? owners : skip ? [skip] : []
  // 升级和已保存的获得特性按职业、子职顺序排列。同一级可能有两项同名的引导神力。
  const used = new Set<string>()
  function localEntry(name: string) {
    for (const owner of scoped) {
      const item = byKind.get('5R/特性/' + owner + '/' + name) || byKind.get('5R/物种特性/' + owner + '/' + name)
      if (item && !used.has(item.key)) return item
    }
  }
  const seen = new Set([skip])
  const parts: { text: string; item?: Item }[] = []
  let start = 0
  for (let i = 0; i < text.length;) {
    const name = starts.get(text[i])?.find((n) => text.startsWith(n, i) && (!contextual.has(n) || localEntry(n)))
    if (!name) {
      i++
      continue
    }
    const local = localEntry(name)
    if (!seen.has(name) || (local && name !== skip)) {
      if (start < i) parts.push({ text: text.slice(start, i) })
      parts.push({ text: name, item: local || byName.get(name) })
      if (local && owners.length > 1) used.add(local.key)
      start = i + name.length
      seen.add(name)
    }
    i += name.length
  }
  if (start < text.length) parts.push({ text: text.slice(start) })
  return parts
}
