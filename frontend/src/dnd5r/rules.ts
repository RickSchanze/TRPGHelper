// 2024 PHB 一级选项。catalog.json 仅取 https://5e.kiwee.top/ 的 XPHB 数据。
import { featSpells, expandedList, campaignFor } from './featRules'
import { books, spellList, jobs, allBackgrounds, allRaces, bookOf, bookTitle } from './books'
import type { CharacterSheet, CreationStep, SheetSpell } from '../api/types'

export const classes = jobs,
  backgrounds = allBackgrounds,
  races = allRaces
export const labels: Record<string, string> = {
  STR: '力量',
  DEX: '敏捷',
  CON: '体质',
  INT: '智力',
  WIS: '感知',
  CHA: '魅力',
}
export const keys = Object.keys(labels)
export const standard = [15, 14, 13, 12, 10, 8]
export const costs = [0, 1, 2, 3, 4, 5, 7, 9]
export const methods = ['标准数组', '27 点购点', '掷骰']
export function newHero() {
  return {
    job: '',
    campaign: '',
    jobPicks: {} as Record<string, Record<string, string[]>>,
    origin: '',
    species: '',
    name: '',
    story: '',
    method: methods[0],
    pool: [...standard],
    scores: [...standard],
    bonuses: [0, 0, 0, 0, 0, 0],
    picks: {} as Record<string, string[]>,
  }
}
export type Hero = ReturnType<typeof newHero>
export function resetScores(h: Hero, method: string) {
  h.method = method
  h.pool = standard.map((value) => {
    if (method === methods[1]) return 8
    if (method === methods[0]) return value
    const dice = Array.from({ length: 4 }, () => Math.floor(Math.random() * 6) + 1)
    return dice.reduce((a, b) => a + b) - Math.min(...dice)
  })
  h.scores = [...h.pool]
}
const words = (s: string) => s.split(' ')
const oldWeapons: Record<string, string> = { 戟: '长戟', 细剑: '刺剑', 长枪: '长矛', 火枪: '火铳' }
export const weaponName = (name: string) => oldWeapons[name] || name
export function masteryWeapons(job: string) {
  const simple = words('短棒 匕首 巨棒 手斧 标枪 轻锤 硬头锤 长棍 镰刀 矛 飞镖 轻弩 短弓 投石索')
  const martial =
    job === '游荡者'
      ? '刺剑 弯刀 短剑 鞭子 手弩'
      : '战斧 链枷 长柄刀 巨斧 巨剑 长戟 骑枪 长剑 巨锤 钉头锤 长矛 刺剑 弯刀 短剑 三叉戟 战镐 战锤 鞭子 吹箭筒 手弩 重弩 长弓 火铳 手枪'
  return [...simple, ...words(martial)]
}
export const languages = words('通用手语 龙语 矮人语 精灵语 巨人语 侏儒语 地精语 半身人语 兽人语')
const lineages: Record<string, string[]> = {
  龙裔: words('黑龙 蓝龙 黄铜龙 青铜龙 赤铜龙 金龙 绿龙 红龙 银龙 白龙'),
  精灵: words('卓尔 高等精灵 木精灵'),
  侏儒: words('森林侏儒 岩侏儒'),
  歌利亚: words('云巨人 火巨人 霜巨人 山丘巨人 石巨人 风暴巨人'),
  提夫林: words('深渊 幽冥 炼狱'),
}
export const instruments = words('风笛 鼓 扬琴 长笛 鲁特琴 里拉琴 号角 排箫 芦笛 提琴')
export const artisans = words(
  '炼金工具 酿酒工具 书法工具 木匠工具 制图工具 鞋匠工具 厨师工具 玻璃匠工具 珠宝匠工具 皮匠工具 泥瓦匠工具 画师工具 陶匠工具 铁匠工具 修补工具 织工工具 木雕工具'
)
const tools: Record<string, string[]> = { 乐器: instruments, 工匠工具: artisans, 赌具: words('骰子 纸牌 龙棋 三龙牌') }
export const skillKeys: Record<string, string> = {}
;['运动', '体操 巧手 隐匿', '', '奥秘 历史 调查 自然 宗教', '驯兽 洞悉 医药 察觉 生存', '欺瞒 威吓 表演 游说'].forEach(
  (group, i) => group && words(group).forEach((skill) => (skillKeys[skill] = keys[i]))
)
export const styles = words('箭术 盲斗 防御 对决 巨武器战斗 拦截 守护 投掷武器战斗 双武器战斗 徒手战斗 奥法武斗家')
const casting: Record<string, [number, number, string]> = {
  奇械师: [2, 2, 'INT'],
  吟游诗人: [2, 4, 'CHA'],
  牧师: [3, 4, 'WIS'],
  德鲁伊: [2, 4, 'WIS'],
  圣武士: [0, 2, 'CHA'],
  游侠: [0, 2, 'WIS'],
  术士: [4, 2, 'CHA'],
  魔契师: [2, 2, 'CHA'],
  法师: [3, 6, 'INT'],
}
type Group = { step: number; title: string; options: string[]; count: number; selected: string[] }
export function build(h: Hero) {
  const job = classes.find((x) => x.name === h.job)
  const bg = backgrounds.find((x) => x.name === h.origin)
  const race = races.find((x) => x.name === h.species)
  const errors = [job ? '' : '请选择职业', bg ? '' : '请选择背景', '', '', '']
  const speciesError = race ? '' : '请选择物种'
  const groups: Group[] = []
  const choices: Record<string, string> = {}
  function choose(step: number, title: string, options: string[], count = 1) {
    if (!count) return []
    const picked = h.picks[title] || []
    const selected = [...new Set(title === '武器精通' ? picked.map(weaponName) : picked)]
      .filter((x) => options.includes(x))
      .slice(0, count)
    groups.push({ step, title, options, count, selected })
    if (selected.length) choices[title] = selected.join('、')
    return selected
  }
  const one = (step: number, title: string, options: string[]) => choose(step, title, options)[0]
  const lineage = lineages[h.species] ? one(2, '血系与传承', lineages[h.species]) : ''
  if (race) choices.体型 = race.sizes.length === 1 ? race.sizes[0] : one(2, '体型', race.sizes)
  const langs = ['通用语', ...choose(2, '额外标准语言', languages, 2)]
  if (h.job === '游荡者') {
    const options = [...languages, ...words('深渊语 天界语 深潜语 德鲁伊语 炼狱语 原初语 木族语 地底通用语')]
    langs.push(
      '盗贼黑话',
      ...choose(
        2,
        '额外语言',
        options.filter((x) => !langs.includes(x))
      )
    )
  }
  if (h.job === '德鲁伊') langs.push('德鲁伊语')
  const sourceNames = [
    ['职业', h.job],
    ['背景', h.origin],
    ['物种', h.species],
  ]
    .map(([type, name]) => bookOf(type, name))
    .filter(Boolean)
  if (sourceNames.length) choices.扩展来源 = [...new Set(sourceNames)].map(bookTitle).join('、')
  const feats = bg ? [bg.feat] : []
  if (bg?.feat === '黑暗赠礼')
    feats[0] =
      one(
        2,
        '黑暗赠礼',
        books.feats.filter((x) => x.category === 'DG').map((x) => x.name)
      ) || ''
  if (h.species === '人类')
    feats.push(
      ...choose(
        2,
        '人类起源专长',
        words('警觉 工匠 医疗师 幸运 魔法学徒·牧师 魔法学徒·德鲁伊 魔法学徒·法师 音乐家 凶蛮打手 熟习 酒馆斗殴者 健壮')
          .concat(books.feats.filter((x) => x.category === 'O').map((x) => x.name))
          .filter((x) => x === '熟习' || !feats.includes(x))
      )
    )

  const required = campaignFor(feats[0] || '')
  if (h.campaign || required) choices.战役设定 = h.campaign || required
  if (required && choices.战役设定 !== required) errors[1] = '此起源专长需要' + required + '战役，请更换背景或设定。'
  const left = 27 - h.scores.reduce((sum, v) => sum + costs[v - 8], 0)
  const validScores =
    h.scores.length === 6 &&
    h.scores.every((v) => Number.isInteger(v) && v >= 3 && v <= 18) &&
    (h.method === methods[1]
      ? left >= 0
      : [...h.scores].sort().join() === [...(h.method === methods[0] ? standard : h.pool)].sort().join())
  const attributes = keys.map((key, i) => ({
    key,
    label: labels[key],
    value: h.scores[i] + h.bonuses[i],
    formula: h.scores[i] + ' + ' + h.bonuses[i],
  }))
  if (!validScores) errors[2] = '请检查基础属性'
  else if (
    h.bonuses.length !== 6 ||
    h.bonuses.reduce((a, b) => a + b, 0) !== 3 ||
    h.bonuses.some(
      (n, i) => ![0, 1, 2].includes(n) || (n && !bg?.abilities.includes(keys[i])) || attributes[i].value > 20
    )
  )
    errors[2] = '按背景分配 +2、+1 或三项各 +1'
  const mod = (key: string) => Math.floor((attributes[keys.indexOf(key)].value - 10) / 2)
  const alignmentName = one(
    4,
    '阵营',
    words('守序善良 中立善良 混乱善良 守序中立 绝对中立 混乱中立 守序邪恶 中立邪恶 混乱邪恶')
  )
  if (!h.name.trim() || h.name.trim().length > 40) errors[3] = '请填写 1 至 40 字的姓名'

  const trained = [...(bg?.skills || [])]
  const knownTools: string[] = []
  if (bg) knownTools.push(...(tools[bg.tool] ? choose(5, '背景工具', tools[bg.tool]) : [bg.tool]))
  if (job) {
    choices.职业特性 = job.features.join('、')
    trained.push(
      ...choose(
        5,
        '职业技能',
        job.skills.filter((s) => !trained.includes(s)),
        job.count
      )
    )
  }
  if (race) choices.物种特性 = race.traits.join('、')
  const untrained = () => Object.keys(skillKeys).filter((s) => !trained.includes(s))
  const species = books.races.find((x) => x.name === h.species)
  if (species?.fixed.length) {
    const duplicates = species.fixed.filter((x) => trained.includes(x)).length
    trained.push(...species.fixed.filter((x) => !trained.includes(x)))
    if (duplicates) trained.push(...choose(5, '重复技能改选', untrained(), duplicates))
  }
  const kobold = h.species === '狗头人' ? one(5, '狗头人遗赠', words('机智 逆反 龙族术法')) : ''
  if (species?.skills.length && (h.species !== '狗头人' || kobold === '机智')) {
    const available = species.skills.filter((x) => !trained.includes(x))
    trained.push(...choose(5, '物种技能', available.length >= species.count ? available : untrained(), species.count))
  }
  if (h.species === '战俑')
    knownTools.push(
      ...choose(
        5,
        '专业设计工具',
        [...artisans, ...instruments, ...tools.赌具].filter((x) => !knownTools.includes(x))
      )
    )
  if (h.job === '奇械师') {
    knownTools.push('盗贼工具', '修补工具')
    knownTools.push(
      ...choose(
        5,
        '奇械师工具',
        artisans.filter((x) => !knownTools.includes(x))
      )
    )
  }
  if (h.species === '人类') trained.push(...choose(5, '娴熟', untrained()))
  if (h.species === '精灵')
    trained.push(
      ...choose(
        5,
        '敏锐感官',
        words('洞悉 察觉 生存').filter((s) => !trained.includes(s))
      )
    )
  if (h.job === '吟游诗人')
    knownTools.push(
      ...choose(
        5,
        '职业乐器',
        instruments.filter((t) => !knownTools.includes(t)),
        3
      )
    )
  if (h.job === '武僧')
    knownTools.push(
      ...choose(
        5,
        '职业工具',
        [...instruments, ...artisans].filter((t) => !knownTools.includes(t))
      )
    )
  if (h.job === '游荡者') knownTools.push('盗贼工具')
  if (h.job === '德鲁伊') knownTools.push('草药工具')
  if (feats.includes('音乐家'))
    knownTools.push(
      ...choose(
        5,
        '音乐家乐器',
        instruments.filter((t) => !knownTools.includes(t)),
        3
      )
    )
  if (feats.includes('工匠'))
    knownTools.push(
      ...choose(
        5,
        '工匠工具熟练',
        artisans.filter((t) => !knownTools.includes(t)),
        3
      )
    )
  const skilled = choose(
    5,
    '熟习',
    [
      ...untrained(),
      ...[
        ...artisans,
        ...instruments,
        ...tools.赌具,
        ...words('盗贼工具 草药工具 易容工具 伪造工具 领航工具 毒药工具'),
      ].filter((t) => !knownTools.includes(t)),
    ],
    3 * feats.filter((x) => x === '熟习').length
  )
  skilled.forEach((x) => (skillKeys[x] ? trained : knownTools).push(x))
  if (feats.includes('穿界者')) one(5, '异界抗性', words('暗蚀 心灵 光耀'))
  if (feats.includes('紫龙新兵')) {
    const skills = words('洞悉 表演 游说').filter((x) => !trained.includes(x))
    trained.push(...choose(5, '待人接物', skills.length ? skills : untrained()))
  }
  if (feats.includes('竖琴手特工')) {
    if (!langs.includes('盗贼黑话')) langs.push('盗贼黑话')
    knownTools.push(
      ...choose(
        5,
        '乐器训练',
        instruments.filter((x) => !knownTools.includes(x))
      )
    )
  }
  const expert = h.job === '游荡者' ? choose(5, '专精', trained, 2) : []
  const armor = [...(job?.armor || [])]
  const weapons = [...(job?.weapons || [])]
  if (feats.includes('酒馆斗殴者')) weapons.push('临时武器')
  let extra = 0
  if (h.job === '战士') one(5, '战斗风格', styles)
  if (h.job === '牧师') {
    const order = one(5, '圣职', words('保护者 奇术使'))
    if (order === '保护者') {
      armor.push('重甲')
      weapons.push('军用')
    }
    if (order === '奇术使') extra++
  }
  if (h.job === '德鲁伊') {
    const order = one(5, '原初职能', words('卫士 术师'))
    if (order === '卫士') {
      armor.push('中甲')
      weapons.push('军用')
    }
    if (order === '术师') extra++
  }
  if (h.job === '魔契师') one(5, '魔能祈唤', words('刃之魔契 链之魔契 书之魔契 幽影护甲 魔能意志'))
  choose(5, '武器精通', masteryWeapons(h.job), job?.mastery || 0)
  const spells: SheetSpell[] = []
  function add(names: string[], level: number, note: string) {
    for (const name of names) spells.push({ name, level, note })
  }
  const grant = h.job === '游侠' ? '猎人印记' : h.job === '德鲁伊' ? '动物交谈' : ''
  if (grant) add([grant], 1, '始终准备')
  if (h.job === '奇械师') add(['修复术'], 0, '工艺魔法')
  const caster = casting[h.job]
  featSpells([...feats, choices.战斗风格], 1, caster ? 1 : 0, choices, spells, (title, options, count) =>
    choose(5, title, options, count)
  )
  const granted = new Set(spells.map((s) => s.name))
  if (job && caster) {
    const [cantrips, count, key] = caster
    choices.职业施法 = labels[key] + '，豁免 DC ' + (10 + mod(key)) + '，攻击调整值 ' + (2 + mod(key))
    add(
      choose(
        5,
        '职业戏法',
        job.cantrips.filter((s) => !granted.has(s)),
        cantrips + extra
      ),
      0,
      '职业'
    )
    const book = h.job === '法师'
    const list = choose(
      5,
      book ? '法术书' : '准备一环法术',
      [...new Set([...job.spells, ...expandedList(feats, 1)])].filter((s) => !granted.has(s)),
      count
    )
    const prepared = book
      ? choose(
          5,
          '已准备',
          list.filter((s) => !granted.has(s)),
          4
        )
      : list
    for (const spell of list) add([spell], 1, prepared.includes(spell) ? '已准备' : '法术书')
  }
  if (choices.魔能祈唤 === '链之魔契') add(['寻获魔宠'], 1, '链之魔契')
  if (choices.魔能祈唤 === '书之魔契') {
    const available = (name: string) => !spells.some((s) => s.name === name)
    add(choose(5, '契约戏法', [...new Set(classes.flatMap((c) => c.cantrips))].filter(available), 3), 0, '书之魔契')
    const rituals = words(
      '警报术 通晓语言 侦测魔法 侦测毒性和疾病 寻获魔宠 鉴定术 迷幻手稿 净化饮食 动物交谈 谭森浮碟术 隐形仆役'
    )
    add(choose(5, '契约仪式', rituals.filter(available), 2), 1, '书之魔契')
  }
  for (const feat of feats.filter((x) => x.startsWith('魔法学徒'))) {
    const source = classes.find((c) => c.name === feat.split('·')[1])!
    one(5, feat + '施法属性', words('智力 感知 魅力'))
    add(choose(5, feat + '戏法', source.cantrips, 2), 0, feat)
    add(choose(5, feat + '一环', source.spells), 1, feat)
  }
  if (['精灵', '侏儒', '提夫林'].includes(h.species)) one(5, '血系施法属性', words('智力 感知 魅力'))
  if (species?.grants.length || h.species === '科拉瓦' || kobold === '龙族术法')
    one(5, '物种施法属性', words('智力 感知 魅力'))
  for (const g of species?.grants || [])
    if (g.level === 1) add([g.name], spellList.find((s) => s.name === g.name)!.level, '物种')
  if (h.species === '科拉瓦' || kobold === '龙族术法') {
    const sources = h.species === '科拉瓦' ? ['牧师', '德鲁伊', '法师'] : ['术士']
    add(
      choose(
        5,
        '物种戏法',
        spellList.filter((x) => x.level === 0 && x.classes.some((c) => sources.includes(c))).map((x) => x.name)
      ),
      0,
      '物种'
    )
  }
  const innate: Record<string, string[]> = {
    阿斯莫: ['光亮术'],
    提夫林: ['奇术'],
    卓尔: ['舞光术'],
    高等精灵: ['魔法伎俩'],
    木精灵: ['德鲁伊伎俩'],
    森林侏儒: ['次级幻象'],
    岩侏儒: ['修复术', '魔法伎俩'],
    深渊: ['毒气喷涌'],
    幽冥: ['颤栗之触'],
    炼狱: ['火焰箭'],
  }
  add([...(innate[h.species] || []), ...(innate[lineage] || [])], 0, '物种')
  if (lineage === '森林侏儒') add(['动物交谈'], 1, '物种')

  const items = new Map<string, number>()
  function gear(title: string, kits: (string | number)[][][]) {
    const options = kits.map((kit) => kit.map(([name, n]) => name + (n === 1 ? '' : ' × ' + n)).join('、'))
    const pick = one(5, title, options)
    delete choices[title]
    for (const [item, n] of kits[options.indexOf(pick)] || []) {
      const name =
        title === '背景装备' && tools[String(item)]
          ? choices.背景工具 || String(item)
          : item === '乐器或工匠工具'
            ? choices.职业工具 || String(item)
            : item === '乐器'
              ? choices.职业乐器?.split('、')[0] || String(item)
              : String(item)
      items.set(name, (items.get(name) || 0) + Number(n))
    }
  }
  if (job) gear('职业装备', job.kits)
  if (bg) gear('背景装备', bg.kits)
  const dex = mod('DEX')
  const unarmored = h.job === '野蛮人' ? mod('CON') : h.job === '武僧' ? mod('WIS') : 0
  let ac = items.has('链甲')
    ? 16
    : items.has('链甲衫')
      ? 13 + Math.min(2, dex)
      : dex + (items.has('皮甲') ? 11 : items.has('镶钉皮甲') ? 12 : 10 + Math.max(0, unarmored))
  if (h.species === '战俑') ac++
  if (h.species === '龟人') ac = Math.max(17, 10 + dex + unarmored)
  if (h.species === '蜥蜴人') ac = Math.max(ac, 13 + dex)
  if (items.has('盾牌')) ac += 2
  if (choices.战斗风格 === '防御' && armor.length && [...items.keys()].some((x) => /甲衫?$/.test(x))) ac++
  const bonusSkills = choices.圣职 === '奇术使' ? ['奥秘', '宗教'] : choices.原初职能 === '术师' ? ['奥秘', '自然'] : []
  const skills = [...new Set([...trained, ...bonusSkills])].map((name) => {
    const proficiency = expert.includes(name) ? 4 : trained.includes(name) ? 2 : 0
    const bonus = bonusSkills.includes(name) ? Math.max(1, mod('WIS')) : 0
    const note = [proficiency === 4 ? '专精' : proficiency ? '熟练' : '', bonus ? '职业加值 +' + bonus : '']
      .filter(Boolean)
      .join('、')
    return { name, value: mod(skillKeys[name]) + proficiency + bonus, note }
  })
  const combat = {
    hitPoints: (job?.hd || 0) + mod('CON') + (feats.includes('健壮') ? 2 : 0) + (h.species === '矮人' ? 1 : 0),
    armorClass: ac,
    initiative: dex + (feats.includes('警觉') || h.species === '兔人' ? 2 : 0),
    proficiencyBonus: 2,
    speed:
      (race?.speed || 30) +
      ((feats.includes('万化本质') ? 5 : 0) + (feats.includes('通行龙纹') ? 5 : 0)) +
      (lineage === '木精灵' ? 5 : 0) -
      (items.has('链甲') && attributes[0].value < 13 ? 10 : 0),
    passivePerception: 10 + (skills.find((x) => x.name === '察觉')?.value ?? mod('WIS')),
    savingThrows: Object.fromEntries((job?.saves || []).map((key) => [labels[key], mod(key) + 2])),
  }
  const sheet: CharacterSheet = {
    attributes,
    skills,
    combat,
    languages: langs,
    items: [],
    personality: { trait: h.story.trim() },
    equipment: Array.from(items, ([name, quantity]) => ({ name, quantity })),
    proficiencies: { armor, weapons, tools: [...new Set(knownTools)] },
    background: h.origin,
    backgroundName: h.origin,
    backgroundFeatureName: feats[0],
    featureChoices: choices,
    spells,
  }
  const baseErrors = [...errors]
  errors[1] ||= speciesError
  for (const group of groups) errors[group.step - 1] ||= missingChoice(group)
  return {
    baseErrors,
    speciesError,
    errors,
    groups,
    job,
    bg,
    race,
    left,
    sheet,
    payload: {
      systemCode: 'dnd5r',
      level: 1,
      name: h.name.trim(),
      className: h.job,
      raceName: h.species,
      alignmentName,
      sheet,
    },
  }
}

function missingChoice(group: Group) {
  const remaining = group.count - group.selected.length
  return remaining ? '「' + group.title + '」还需选 ' + remaining + ' 项' : ''
}

// 接口返回五个固定阶段。把随角色变化的选项拆成独立页面，用选项名定位草稿。
export function heroPages(stages: CreationStep[], model: ReturnType<typeof build>) {
  const pages: (CreationStep & { groups: Group[]; error: string })[] = []
  function add(step: CreationStep, error = '', groups: Group[] = []) {
    pages.push({ ...step, groups, error: error || groups.map(missingChoice).find(Boolean) || '' })
  }
  function choices(group: Group) {
    const id = '5r-pick-' + group.title
    add({ id, kind: id, title: group.title }, '', [group])
  }
  const origin = model.groups.filter(g => g.step === 2)
  const details = model.groups.filter(g => g.step === 5)
  for (const stage of stages) {
    switch (stage.kind) {
      case 'revisedClass':
        add(stage, model.baseErrors[0])
        break
      case 'revisedOrigin':
        add({ ...stage, title: '选择背景' }, model.baseErrors[1])
        origin.filter(g => g.title === '黑暗赠礼').forEach(choices)
        add({ id: '5r-species', kind: 'revisedSpecies', title: '选择物种' }, model.speciesError)
        for (const g of origin) {
          if (g.title !== '黑暗赠礼' && !g.title.includes('语言')) choices(g)
        }
        add({ id: '5r-languages', kind: 'revisedLanguages', title: '选择语言' }, '',
          origin.filter(g => g.title.includes('语言')))
        break
      case 'revisedScores':
        add(stage, model.baseErrors[2])
        break
      case 'revisedAlignment':
        add(stage, model.baseErrors[3], model.groups.filter(g => g.step === 4))
        break
      case 'revisedDetails':
        details.filter(g => !g.title.endsWith('装备')).forEach(choices)
        add({ id: '5r-gear', kind: 'revisedGear', title: '起始装备' }, model.baseErrors[0] || model.baseErrors[1],
          details.filter(g => g.title.endsWith('装备')))
        add({ ...stage, title: '核对角色' }, model.errors.find(Boolean))
        break
    }
  }
  return pages
}
