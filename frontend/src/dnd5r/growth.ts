import type { CharacterDetail, SheetSpell } from '../api/types'
import {
  instruments,
  keys,
  labels,
  languages,
  styles,
  skillKeys,
  artisans,
  classes,
  masteryWeapons,
  weaponName,
} from './rules'
import { featNote, prerequisite, featNames, featSpells, expandedList, campaignFor } from './featRules'
import { sharedSlots, careers, hitDie, modifier, pools, proficiency, ranks, rebase, slots, values } from './combat'
import { classLevel, tracks, jobOptions, hasPath, partition, describe } from './multiclass'
import { books, spellList, bookOf, bookTitle, firstLevelRituals } from './books'
import data from './progression.json'

export interface Selection {
  title: string
  options: string[]
  count: number
  selected: string[]
  hint: string
}
export type Picks = Record<string, string[]>
const list = (s: string) => s.split(' ')
const unique = (a: string[]) => [...new Set(a)]
const allSkills = Object.keys(skillKeys)
const lineage: Record<string, string[]> = {
  卓尔: ['妖火', '黑暗术'],
  高等精灵: ['侦测魔法', '迷踪步'],
  木精灵: ['大步奔行', '行动无踪'],
  深渊: ['致病射线', '定身类人'],
  幽冥: ['虚假生命', '衰弱射线'],
  炼狱: ['炼狱叱喝', '黑暗术'],
}
const schools: Record<string, string> = {
  防护师: 'A',
  预言师: 'D',
  塑能师: 'V',
  幻术师: 'I',
  咒法师: 'C',
  死灵师: 'N',
  惑控师: 'E',
  变化师: 'T',
}
const armorNames: Record<string, string> = { light: '轻甲', medium: '中甲', heavy: '重甲', shield: '盾牌' }
const weapons = masteryWeapons('战士')
const spellsByName = new Map(spellList.map((s) => [s.name, s]))
export const spellLabel = (name: string) =>
  spellsByName.has(name) ? ranks[spellsByName.get(name)!.level] + ' · ' + name : name

export function advance(old: CharacterDetail, picks: Picks = {}, roll = 0, job = old.className || '') {
  const primary = job === old.className
  const prior = tracks(old).find((t) => t.name === job)
  const total = old.level + 1
  const career = careers[job]
  const l = (prior?.level || 0) + 1
  if (
    !career ||
    total > 20 ||
    !jobOptions(old).some((x) => x.name === job && !x.disabled) ||
    old.systemCode !== 'dnd5r'
  )
    throw Error('当前角色不能继续升级')
  const next: CharacterDetail = { ...old, level: total, sheet: JSON.parse(JSON.stringify(old.sheet)) }
  const { sheet } = next
  const { combat, featureChoices: choices, proficiencies: prof } = sheet
  if (!primary) choices['5r:level:' + job] = String(l)
  const groups: Selection[] = []
  const save = (title: string, items: string[]) => {
    if (items.length) choices[title + ' · ' + (primary ? '' : job + ' ') + l + '级'] = items.join('、')
  }
  function select(title: string, options: string[], count = 1, hint = '', defaults: string[] = [], record = true) {
    if (count <= 0) return []
    const selected = unique(picks[title] ?? defaults)
      .filter((x) => options.includes(x))
      .slice(0, count)
    groups.push({ title, options: unique(options), count, selected, hint })
    if (record) save(title, selected)
    return selected
  }
  const one = (title: string, options: string[], hint = '') => select(title, options, 1, hint)[0]
  const sub =
    l === 3
      ? select('子职', Object.keys(career.paths), 1, '选定后，后续等级将沿此子职成长。', [], false)[0] || ''
      : prior?.sub || ''
  if (primary) next.subclassName = sub || undefined
  else if (sub) choices['5r:sub:' + job] = sub
  if (tracks(next).length > 1) choices.职业等级 = describe(next)
  if (l === 3 && bookOf('子职', sub)) save('子职来源', [bookTitle(bookOf('子职', sub))])
  const path = career.paths[sub]
  const features = career.features[l] || []
  const gains = [...features, ...(path?.levels[l] || [])]
  save('获得特性', gains)
  const cast = career.type ? career : path
  const slotCounts = slots(cast?.type, l)
  const rank = slotCounts.reduce((n, v, i) => (v ? i + 1 : n), 0)
  const pb = proficiency(total)
  const addStat = (key: string, n: number, max = 20) => {
    const a = sheet.attributes.find((x) => x.key === key)
    if (!a) return
    const increase = Math.max(0, Math.min(n, max - a.value))
    a.formula = (a.formula || String(a.value)) + ' + ' + increase
    a.value += increase
  }
  const stat = (key: string) => sheet.attributes.find((x) => x.key === key)?.value ?? 10
  const statName = (name: string) => keys.find((k) => labels[k] === name) || ''
  const feats = featNames(old.sheet)
  const locked: { name: string; disabled: boolean; hint: string }[] = []
  let feat = '',
    featKey = ''
  if (features.includes('属性值提升') || features.includes('传奇恩惠')) {
    const caster = tracks(next).some((t) => careers[t.name].type || careers[t.name].paths[t.sub]?.type)
    const options: { name: string; stats: string[]; epic: boolean }[] = data.feats.filter(
      (f) =>
        (!f.epic || total >= 19) &&
        !feats.includes(f.name) &&
        (!f.magic || caster) &&
        (!f.armor || prof.armor.includes(armorNames[f.armor])) &&
        (!f.needs.length || f.needs.some((k) => stat(k) >= 13))
    )
    for (const f of books.feats.filter((f) => ['G', 'EB'].includes(f.category))) {
      const reason = prerequisite(
        f,
        feats,
        total,
        choices.战役设定 || campaignFor(sheet.backgroundFeatureName || ''),
        caster,
        prof.weapons.includes('军用')
      )
      if (reason) locked.push({ name: f.name, disabled: true, hint: reason === '已获得' ? reason : '需要 ' + reason })
      else if (f.name === '强效龙纹') {
        const mark = feats.find((n) => books.feats.some((x) => x.category === 'D' && x.name === n))
        const key = statName(choices[mark + ' · 施法属性'])
        options.push({ ...f, stats: key ? [key] : mark === '异种龙纹' ? ['CON'] : ['INT', 'WIS', 'CHA'] })
      } else options.push(f)
    }
    const choice = one(
      '专长',
      [
        ...(keys.reduce((n, k) => n + Math.max(0, 20 - stat(k)), 0) >= 2 ? ['属性值提升'] : []),
        ...options.map((x) => x.name),
      ],
      total >= 19 ? '可选传奇恩惠，或改选符合条件的专长。' : '选择属性值提升可分配两点，也可以选择一项通用专长。'
    )
    if (choice === '属性值提升') {
      for (const title of ['第一点', '第二点']) {
        const key = statName(
          one(
            title,
            keys.filter((k) => stat(k) < 20).map((k) => labels[k]),
            '每次 +1，可重复选择同一属性，最高 20。'
          )
        )
        if (key) addStat(key, 1)
      }
    } else {
      const f = options.find((x) => x.name === choice)
      if (f) {
        feat = f.name
        const allowed = f.stats.filter((k) => feat !== '强健身心' || !(labels[k] in combat.savingThrows))
        if (allowed.length)
          featKey = statName(
            one(
              '专长属性',
              allowed.map((k) => labels[k]),
              '提升 1 点，最高 ' + (f.epic ? 30 : 20) + '。'
            )
          )
        if (featKey) addStat(featKey, 1, f.epic ? 30 : 20)
      }
    }
  }
  if (l === 20 && ['武僧', '野蛮人'].includes(job))
    for (const k of job === '武僧' ? ['DEX', 'WIS'] : ['STR', 'CON']) addStat(k, 4, 25)
  const mod = (k: string) => modifier(next, k)
  const delta = (k: string) => mod(k) - modifier(old, k)
  const trained = sheet.skills.filter((x) => /熟练|专精/.test(x.note || '')).map((x) => x.name)
  const expert = sheet.skills.filter((x) => x.note?.includes('专精')).map((x) => x.name)
  function train(title: string, count = 1, options = allSkills) {
    const available = options.filter((s) => !trained.includes(s))
    trained.push(...select(title, available, Math.min(count, available.length)))
  }
  if (l === 1) {
    const extra = books.multi[job as keyof typeof books.multi]
    prof.armor.push(...extra.armor)
    prof.weapons.push(...extra.weapons)
    if (extra.skill) train('兼职技能', 1, classes.find((c) => c.name === job)!.skills)
    if (job === '吟游诗人')
      prof.tools.push(
        ...select(
          '兼职乐器',
          instruments.filter((x) => !prof.tools.includes(x))
        )
      )
    if (job === '奇械师') prof.tools.push('修补工具')
    if (job === '游荡者') {
      prof.tools.push('盗贼工具')
      sheet.languages.push(
        '盗贼黑话',
        ...select(
          '额外语言',
          languages.filter((x) => !sheet.languages.includes(x))
        )
      )
    }
    if (job === '牧师') {
      choices.圣职 = one('圣职', list('保护者 奇术使')) || ''
      if (choices.圣职 === '保护者') {
        prof.armor.push('重甲')
        prof.weapons.push('军用')
      }
    }
    if (job === '德鲁伊') {
      sheet.languages.push('德鲁伊语')
      choices.原初职能 = one('原初职能', list('卫士 术师')) || ''
      if (choices.原初职能 === '卫士') {
        prof.armor.push('中甲')
        prof.weapons.push('军用')
      }
    }
    save('兼职训练', [...extra.armor, ...extra.weapons])
  }
  if (job === '奇械师' && l >= 2) {
    const known = values(old, '已知方案')
    const replace = known.length
      ? select('替换方案', ['保留全部', ...known], 1, '每次提升奇械师等级可替换一个已知方案。', ['保留全部'], false)[0]
      : ''
    const kept = known.filter((n) => n !== replace)
    const learned = select(
      '新增方案',
      books.plans.filter((x) => x.level <= l && !known.includes(x.name)).map((x) => x.name),
      books.planCount[l - 1] - kept.length,
      '长休后按已知方案仿制。通用或奇物类别的具体物品请与主持人确认。',
      [],
      false
    )
    choices.已知方案 = [...kept, ...learned].join('、')
    if (l === 3) {
      const tools: Record<string, string[]> = {
        炼金师: ['炼金工具', '草药工具'],
        装甲师: ['铁匠工具'],
        战地匠师: ['铁匠工具'],
        魔炮师: ['木雕工具'],
        制图师: ['书法工具', '制图工具'],
      }
      const gained = tools[sub] || []
      const duplicate = gained.filter((t) => prof.tools.includes(t)).length
      prof.tools.push(...gained)
      if (duplicate)
        prof.tools.push(
          ...select(
            '行业工具',
            artisans.filter((t) => !prof.tools.includes(t)),
            duplicate
          )
        )
      if (sub === '装甲师') {
        prof.armor.push('重甲')
        one('装甲型号', list('无畏者 守护者 渗透者'))
      }
      if (sub === '魔炮师') prof.weapons.push('军用远程武器')
      if (sub === '战地匠师') prof.weapons.push('军用')
    }
  }
  if (job === '野蛮人' && l === 3) train('原初学识', 1, classes.find((c) => c.name === job)!.skills)
  if (l === 3) {
    if (sub === '剑咏者') {
      prof.weapons.push('近战军用（不含双手或重型）')
      train('战歌训练', 1, list('体操 运动 表演 游说'))
    }
    if (sub === '剑舞学院') {
      prof.armor.push('中甲')
      prof.weapons.push('弯刀')
      const available = list('对决 双武器战斗').filter((x) => !values(old, '战斗风格').includes(x))
      if (available.length) one('战斗风格', available)
    }
    if (sub === '武士') train('武士附赠熟练', 1, list('历史 洞悉 表演 游说'))
    if (sub === '咒剑宗主') {
      prof.weapons.push('军用')
      prof.armor.push('中甲', '盾牌')
    }
    if (sub === '暮光领域') {
      prof.weapons.push('军用')
      prof.armor.push('重甲')
    }
    if (sub === '锻造领域') {
      prof.tools.push('铁匠工具')
      prof.armor.push('重甲')
    }
    if (sub === '秩序领域') {
      prof.armor.push('重甲')
      train('秩序领域附赠熟练', 1, list('威吓 游说'))
    }
    if (sub === '和平领域') train('和平执行', 1, list('洞悉 表演 游说'))
    if (sub === '逸闻学院') train('附赠熟练', 3)
    if (sub === '勇气学院') {
      prof.armor.push('中甲', '盾牌')
      prof.weapons.push('军用')
    }
    if (sub === '战斗大师') {
      train('战争学徒技能', 1, classes.find((c) => c.name === '战士')!.skills)
      prof.tools.push(
        ...select(
          '战争学徒工具',
          artisans.filter((x) => !prof.tools.includes(x))
        )
      )
    }
    if (sub === '命流武者') {
      trained.push('洞悉', '医药')
      prof.tools.push('草药工具')
    }
    if (sub === '刺客') prof.tools.push('易容工具', '毒药工具')
    if (sub === '妖精漫游者') train('妖冶娴都', 1, list('欺瞒 表演 游说'))
    if (sub === '契灵宗主') one('契灵类型', list('天族 邪魔 亡灵'))
    if (sub === '龙兽守卫') one('龙兽精华', list('强酸 寒冷 火焰 闪电 毒素'))
    if (sub === '驯兽师') one('原初伴侣', list('大地野兽 海洋野兽 天空野兽'))
    if (sub === '猎人') one('猎杀技艺', list('巨像屠夫 灭族者'))
  }
  if (l === 7 && sub === '猎人') one('防守战术', list('冲出重围 多重防御'))
  if (l === 6 && sub === '兽心道途') one('兽之形貌', list('枭 豹 鲑'))
  if (l === 6 && sub === '龙族术法') one('元素亲和', list('强酸 冷冻 火焰 闪电 毒素'))
  if (l === 7 && job === '牧师') one('受祝击', list('神圣打击 强力施法'))
  if (l === 7 && job === '德鲁伊') one('元素之怒', list('原初打击 强力施法'))
  if (l === 2 && job === '游侠')
    sheet.languages.push(
      ...select(
        '熟练探险家语言',
        languages.filter((x) => !sheet.languages.includes(x)),
        2
      )
    )
  if (feat === '高等招待龙纹') one('宾至如归属性', list('智力 感知 魅力'))
  if (feat === '龙之瘢') one('伤害抗性', list('强酸 寒冷 火焰 闪电 毒素'))
  if (feat === '观察力' || feat === '敏锐心灵') {
    const possible = feat === '观察力' ? list('洞悉 调查 察觉') : list('奥秘 历史 调查 自然 宗教')
    const skill = one('专长技能', possible, '已有熟练则改为获得专精。')
    if (skill) (trained.includes(skill) ? expert : trained).push(skill)
  }
  if (feat === '技艺专家') train('技艺专家技能')
  if (feat === '博学多才之恩惠') trained.push(...allSkills)
  if (['轻甲运用', '中甲运用', '重甲运用', '盾牌大师'].includes(feat)) {
    prof.armor.push(
      ...({ 轻甲运用: ['轻甲', '盾牌'], 中甲运用: ['中甲'], 重甲运用: ['重甲'], 盾牌大师: ['盾牌'] }[feat] || [])
    )
  }
  if (feat === '军用武器训练') prof.weapons.push('军用')
  function expertise(title: string, count: number, options = trained) {
    const possible = unique(options).filter((x) => !expert.includes(x))
    expert.push(...select(title, possible, Math.min(count, possible.length)))
  }
  if (features.includes('专精')) expertise('专精', 2)
  if (job === '游侠' && l === 2) expertise('熟练探险家专精', 1)
  if (feat === '技艺专家' || feat === '博学多才之恩惠') expertise('专长专精', 1)
  if (job === '法师' && l === 2)
    expertise(
      '学者',
      1,
      trained.filter((x) => list('奥秘 历史 调查 医药 自然 宗教').includes(x))
    )
  for (const key of ['tools', 'armor', 'weapons'] as const) prof[key] = unique(prof[key])
  const bonus = choices.圣职 === '奇术使' ? ['奥秘', '宗教'] : []
  if (choices.原初职能 === '术师') bonus.push('奥秘', '自然')
  const jack = classLevel(next, '吟游诗人') >= 2
  sheet.skills = unique([...trained, ...bonus, ...(jack ? allSkills : [])]).map((name) => {
    const multi = expert.includes(name) ? 2 : trained.includes(name) ? 1 : 0
    const extra = bonus.filter((x) => x === name).length * Math.max(1, mod('WIS'))
    const note = [multi === 2 ? '专精' : multi ? '熟练' : jack ? '万事通' : '', extra ? '职业加值 +' + extra : '']
      .filter(Boolean)
      .join('、')
    return { name, note, value: mod(skillKeys[name]) + (multi ? multi * pb : jack ? Math.floor(pb / 2) : 0) + extra }
  })
  const oldSaves = Object.keys(old.sheet.combat.savingThrows)
  const saves = new Set(oldSaves)
  if (feat === '强健身心' && featKey) saves.add(labels[featKey])
  if (job === '武僧' && l >= 14) keys.forEach((k) => saves.add(labels[k]))
  if (job === '游荡者' && l >= 15) {
    saves.add('感知')
    saves.add('魅力')
  }
  if (sub === '幽域追踪者' && l === 7) {
    if (saves.has('感知')) select('钢铁意志', ['智力', '魅力']).forEach((x) => saves.add(x))
    else saves.add('感知')
  }
  combat.savingThrows = Object.fromEntries([...saves].map((name) => [name, mod(statName(name)) + pb]))
  combat.proficiencyBonus = pb
  combat.passivePerception = 10 + (sheet.skills.find((x) => x.name === '察觉')?.value ?? mod('WIS'))
  const origin = [sheet.backgroundFeatureName, choices.人类起源专长]
  combat.initiative =
    mod('DEX') +
    (origin.includes('警觉') || old.raceName === '兔人' ? pb : 0) +
    (hasPath(next, '幽域追踪者') ? mod('WIS') : 0) +
    (hasPath(next, '战争魔法') || hasPath(next, '时间魔法') ? mod('INT') : 0) +
    (hasPath(next, '剑客') ? mod('CHA') : 0)
  const fixed = hitDie(job) / 2 + 1
  const hpRoll = Number.isInteger(roll) && roll >= 1 && roll <= hitDie(job) ? roll : fixed
  const hpGain =
    Math.max(1, hpRoll + mod('CON')) +
    old.level * delta('CON') +
    (origin.includes('健壮') ? 2 : 0) +
    (old.raceName === '矮人' ? 1 : 0) +
    (sub === '龙族术法' ? (l === 3 ? 3 : 1) : 0) +
    (feat === '超凡强韧之恩惠' ? 40 : 0)
  combat.hitPoints += hpGain
  save('生命骰', [(roll ? '掷骰 ' : '固定值 ') + hpRoll])
  if ((l === 5 && job === '野蛮人') || (l === 6 && job === '游侠')) combat.speed += 10
  if (feat === '飙速跑者') combat.speed += 10
  if (l === 7 && sub === '荣耀之誓') combat.speed += 10
  if (feat === '神行无拘之恩惠') combat.speed += 30
  if (
    job === '武僧' &&
    !sheet.equipment.some((x) => ['链甲', '链甲衫', '皮甲', '镶钉皮甲', '盾牌'].includes(x.name)) &&
    [2, 6, 10, 14, 18].includes(l)
  )
    combat.speed += l === 2 ? 10 : 5
  const equipped = (name: string) => sheet.equipment.some((x) => x.name === name)
  if (equipped('链甲') && stat('STR') >= 13 && old.sheet.attributes.find((a) => a.key === 'STR')!.value < 13)
    combat.speed += 10
  if ((l === 1 && job === '战士') || (l === 2 && ['圣武士', '游侠'].includes(job)) || (l === 7 && sub === '勇士')) {
    const options = styles.filter((x) => !values(old, '战斗风格').includes(x))
    if (job !== '战士') options.push(job === '圣武士' ? '受祝福的勇士' : '德鲁伊教战士')
    one('战斗风格', options)
  }
  const armored = ['皮甲', '镶钉皮甲', '链甲衫', '链甲'].some(equipped)
  const dex = mod('DEX')
  const natural = Math.max(
    classLevel(next, '野蛮人') ? mod('CON') : 0,
    classLevel(next, '武僧') && !equipped('盾牌') ? mod('WIS') : 0,
    hasPath(next, '龙族术法') ? 3 + mod('CHA') : 0,
    hasPath(next, '舞蹈学院') && !equipped('盾牌') ? mod('CHA') : 0
  )
  const ac = equipped('链甲')
    ? 16
    : equipped('链甲衫')
      ? 13 + Math.min(dex, feat === '中甲大师' || feats.includes('中甲大师') ? 3 : 2)
      : dex + (equipped('镶钉皮甲') ? 12 : equipped('皮甲') ? 11 : 10 + Math.max(0, natural))
  combat.armorClass =
    (old.raceName === '龟人'
      ? Math.max(17, 10 + dex + natural)
      : old.raceName === '蜥蜴人'
        ? Math.max(ac, 13 + dex)
        : ac) +
    (old.raceName === '战俑' ? 1 : 0) +
    (equipped('盾牌') ? 2 : 0) +
    (armored && values(next, '战斗风格').includes('防御') ? 1 : 0)
  const previousMastery = Math.max(
    0,
    ...Object.entries(career.masteries || {})
      .filter(([at]) => Number(at) < l)
      .map(([, n]) => n)
  )
  const mastery = (career.masteries?.[l] ?? previousMastery) - previousMastery
  select(
    '武器精通',
    masteryWeapons(job).filter((x) => !values(old, '武器精通').map(weaponName).includes(x)),
    mastery
  )
  if (feat === '武器大师')
    one(
      '专长武器精通',
      weapons.filter((x) => !values(next, '武器精通').map(weaponName).includes(x))
    )
  function options(title: string, type: string, count: number) {
    const taken = values(old, title)
    select(
      title,
      data.options.filter((x) => x.type === type && !taken.includes(x.name)).map((x) => x.name),
      count
    )
  }
  if (sub === '战斗大师' && [3, 7, 10, 15].includes(l)) options('战技', 'MV:B', l === 3 ? 3 : 2)
  if (features.includes('超魔法')) options('超魔法', 'MM', 2)
  const highest = Math.max(
    sharedSlots(next).filter(Boolean).length,
    slots('pact', classLevel(next, '魔契师')).findIndex((n) => n > 0) + 1
  )
  featSpells(featNames(sheet), total, highest, choices, (sheet.spells ??= []), (title, options, count) =>
    select(title, options, count, '', [], false)
  )
  const split = partition(next, job)
  const spells = split.own
  function grant(names: string[], note: string) {
    for (const name of names) {
      const spell = spellsByName.get(name)
      if (spell && !spells.some((x) => x.name === name && x.note === note))
        spells.push({ name, level: spell.level, note })
    }
  }
  if (feat === '念动力') grant(['法师之手'], feat)
  if (feat === '心灵感应') grant(['侦测思想'], feat)
  if (feat === '妖精触碰' || feat === '影界触碰') {
    const fey = feat === '妖精触碰'
    const choices = spellList.filter((s) => s.level === 1 && (fey ? ['E', 'D'] : ['I', 'N']).includes(s.school))
    grant(
      [
        fey ? '迷踪步' : '隐形术',
        ...select(
          '专长一环法术',
          choices.map((s) => s.name)
        ),
      ],
      feat
    )
  }
  if (feat === '仪式施法者' || feats.includes('仪式施法者')) {
    const known = (sheet.spells || []).filter((s) => s.note === '仪式施法者').map((s) => s.name)
    grant(
      select(
        '仪式施法者法术',
        firstLevelRituals.filter((x) => !known.includes(x)),
        pb - known.length
      ),
      '仪式施法者'
    )
  }
  if (l === 1) {
    if (job === '德鲁伊') grant(['动物交谈'], '始终准备')
    if (job === '游侠') grant(['猎人印记'], '始终准备')
    if (job === '奇械师') grant(['修复术'], '工艺魔法')
  }
  const species = books.races.find((r) => r.name === old.raceName)
  if (species)
    grant(
      species.grants.filter((g) => g.level === total).map((g) => g.name),
      '物种'
    )
  if (total === 3 || total === 5)
    grant(lineage[choices.血系与传承]?.slice(total === 3 ? 0 : 1, total === 3 ? 1 : 2) || [], '物种')
  if (job === '圣武士' && l === 2) grant(['至圣斩'], '始终准备')
  if (job === '圣武士' && l === 5) grant(['寻获坐骑'], '始终准备')
  if (job === '魔契师' && l === 9) grant(['异界探知'], '始终准备')
  if (sub === '兽心道途' && l === 3) grant(['野兽感官', '动物交谈'], '仪式')
  if (sub === '兽心道途' && l === 10) grant(['问道自然'], '仪式')
  if (sub === '大地结社' && l === 3) one('结社地形', Object.keys(path.grants))
  const land = values(next, '结社地形')[0] || 'default'
  grant(path?.grants[land]?.[l] || [], '子职')
  const style = picks.战斗风格?.[0]
  if (l === 2 && (style === '受祝福的勇士' || style === '德鲁伊教战士')) {
    const source = style === '受祝福的勇士' ? '牧师' : '德鲁伊'
    grant(select('风格戏法', classes.find((x) => x.name === source)!.cantrips, 2), '战斗风格')
  }
  const fixedByFeat = new Set([...sheet.spells, ...spells].filter((s) => featNote(s.note)).map((s) => s.name))
  if (cast?.type && cast.ability) {
    const from = cast.type === '1/3' ? '法师' : job
    const sources = job === '吟游诗人' && l >= 10 ? [job, '牧师', '德鲁伊', '法师'] : [from]
    const expanded = expandedList(feats, rank)
    const eligible = spellList.filter(
      (s) => s.level <= rank && (expanded.includes(s.name) || s.classes.some((c) => sources.includes(c)))
    )
    const known = (name: string) => spells.some((x) => x.name === name)
    // A swap is optional and independent of this level's new spell allowance.
    function swap(kind: '法术' | '戏法', current: string[], options: string[]) {
      if (l === 1 || !current.length || !options.length) return current
      const oldName = select('替换旧' + kind, ['保留全部', ...current], 1, '', ['保留全部'], false)[0]
      if (!oldName || oldName === '保留全部') return current
      const [replacement] = select('换入' + kind, options, 1, '替换「' + oldName + '」，不占本级新增名额。', [], false)
      return replacement ? current.map((name) => name === oldName ? replacement : name) : current
    }
    const original = spells.filter((s) => !s.level && s.note === '职业')
    const availableCantrips = eligible.filter((s) => !s.level && !known(s.name))
    if (job === '术士' && l > 1) {
      const names = swap('戏法', original.map((s) => s.name),
        availableCantrips.filter((s) => s.classes.includes(job)).map((s) => s.name))
      original.forEach((s, i) => { s.name = names[i] })
    }
    const cantrips =
      (cast.cantrips?.[l - 1] || 0) +
      Number((job === '牧师' && choices.圣职 === '奇术使') || (job === '德鲁伊' && choices.原初职能 === '术师'))
    grant(
      select(
        '新增戏法',
        availableCantrips.filter((s) => !known(s.name)).map((s) => s.name),
        cantrips - spells.filter((s) => s.note === '职业' && !s.level).length,
        '',
        [],
        false
      ),
      '职业'
    )
    if (job === '魔契师') {
      const invocations = values(old, '魔能祈唤')
      const pool = data.options.filter(
        (x) =>
          x.type === 'EI' &&
          x.level <= l &&
          (!x.requires || invocations.includes(x.requires)) &&
          !invocations.includes(x.name)
      )
      const targets = (name: string) =>
        spells
          .filter(
            (s) =>
              s.note === '职业' &&
              !s.level &&
              spellsByName.get(s.name)?.damage &&
              (name !== '斥力魔爆' || spellsByName.get(s.name)?.attack)
          )
          .map((s) => s.name)
      const enhance = ['苦痛魔爆', '魔能长枪', '斥力魔爆']
      const learned = select(
        '魔能祈唤',
        pool.filter((x) => !enhance.includes(x.name) || targets(x.name).length).map((x) => x.name),
        career.uses[l - 1] - invocations.length
      )
      for (const name of learned.filter((x) => enhance.includes(x))) one(name + '戏法', targets(name))
      if (learned.includes('链之魔契')) grant(['寻获魔宠'], '链之魔契')
      if (learned.includes('书之魔契')) {
        grant(
          select(
            '契约戏法',
            spellList.filter((s) => !s.level && !known(s.name)).map((s) => s.name),
            3
          ),
          '书之魔契'
        )
        grant(
          select(
            '契约仪式',
            firstLevelRituals.filter((s) => !known(s)),
            2
          ),
          '书之魔契'
        )
      }
      if ([11, 13, 15, 17].includes(l))
        grant(
          select(
            '玄奥秘法',
            spellList.filter((s) => s.level === (l + 1) / 2 && s.classes.includes(job)).map((s) => s.name)
          ),
          '玄奥秘法'
        )
    }
    const needed = cast.prepared?.[l - 1] || 0
    const isBook = (s: SheetSpell) => ['已准备', '法术书', '招牌法术', '法术精通'].includes(s.note || '') && s.level > 0
    const granted = (name: string) =>
      fixedByFeat.has(name) ||
      spells.some((x) => x.name === name && ['子职', '始终准备', '招牌法术', '法术精通'].includes(x.note || ''))
    if (job === '法师') {
      const school = schools[sub]
      if (school && l % 2 === 1 && l <= 17) {
        const schoolList = eligible
          .filter((s) => s.school === school && s.level > 0 && !known(s.name))
          .map((s) => s.name)
        grant(
          select('学派法术', schoolList, Math.min(l === 3 ? 2 : 1, schoolList.length), '免费加入法术书。', [], false),
          '法术书'
        )
      }
      grant(
        select(
          '抄录法术',
          eligible.filter((s) => s.level && !spells.some((x) => x.name === s.name && isBook(x))).map((s) => s.name),
          l === 1 ? 6 : 2,
          l === 1
            ? '首次获得法术书，选择六道一环法术。'
            : l === 18
              ? '精通需要一道一环及一道二环动作法术，书中缺少时请先抄录。'
              : l === 20
                ? '招牌法术需要两道三环法术，书中缺少时请先抄录。'
                : '升级免费抄录两道法术。',
          [],
          false
        ),
        '法术书'
      )
      if (l === 18 || l === 20) {
        for (const n of l === 18 ? [1, 2] : [3]) {
          const names = spells
            .filter((s) => isBook(s) && s.level === n && (l === 20 || spellsByName.get(s.name)?.action))
            .map((s) => s.name)
          const selected = select((l === 18 ? '法术精通' : '招牌法术') + ' · ' + ranks[n], names, l === 18 ? 1 : 2)
          spells
            .filter((s) => isBook(s) && selected.includes(s.name))
            .forEach((s) => (s.note = l === 18 ? '法术精通' : '招牌法术'))
        }
      }
      const book = spells.filter((s) => isBook(s) && !granted(s.name))
      const prepared = select(
        '准备法术',
        book.map((s) => s.name),
        needed,
        '已保留上级准备，可点击取消并替换。',
        book.filter((x) => x.note === '已准备').map((x) => x.name),
        false
      )
      book.forEach((x) => (x.note = prepared.includes(x.name) ? '已准备' : '法术书'))
    } else {
      const current = spells.filter((s) => s.note === '已准备' && !granted(s.name)).map((s) => s.name)
      const freely = ['牧师', '德鲁伊', '奇械师'].includes(job)
      const pool = eligible.filter((s) => s.level && !granted(s.name)).map((s) => s.name)
      const kept = freely ? [] : ['圣武士', '游侠'].includes(job) ? current
        : swap('法术', current, pool.filter((name) => !current.includes(name)))
      const available = pool.filter((name) => !kept.includes(name) && (freely || !current.includes(name)))
      const chosen = select(
        freely ? '准备法术' : '新增法术',
        available,
        needed - kept.length,
        '始终准备的法术不占名额。',
        freely ? current : [],
        false
      )
      for (let i = spells.length - 1; i >= 0; i--) if (spells[i].note === '已准备') spells.splice(i, 1)
      grant([...kept, ...chosen], '已准备')
    }
    if (l === 6 && sub === '逸闻学院')
      grant(
        select(
          '魔法探秘',
          spellList
            .filter(
              (s) => s.level <= rank && s.classes.some((c) => ['牧师', '德鲁伊', '法师'].includes(c)) && !known(s.name)
            )
            .map((s) => s.name),
          2
        ),
        '魔法探秘'
      )
  }
  // A spell granted by a path no longer needs to occupy a prepared slot.
  if (job === '法师')
    for (const spell of spells) {
      if (
        spell.note === '已准备' &&
        (fixedByFeat.has(spell.name) || spells.some((x) => x.name === spell.name && x.note === '子职'))
      )
        spell.note = '法术书'
    }
  sheet.spells = split.combine(spells)
  // Species and feat spells belong to the character, independent of the class just raised.
  if (!primary)
    for (const s of sheet.spells) {
      const note = s.note?.split(' · ')
      if (note?.[0] === job && ['物种', '念动力', '心灵感应', '妖精触碰', '影界触碰', '仪式施法者'].includes(note[1]))
        s.note = note[1]
    }
  for (const t of tracks(next)) {
    const c = careers[t.name]
    const a = c.ability || c.paths[t.sub]?.ability
    if (a)
      choices[t.name === next.className ? '职业施法' : t.name + '施法'] =
        labels[a] + '，豁免 DC ' + (8 + pb + mod(a)) + '，攻击调整值 ' + (pb + mod(a))
  }

  const missing = groups.filter((g) => g.selected.length !== g.count)
  const previous = pools(old)
  const increases = pools(next)
    .filter((p) => !p.key.startsWith('extra'))
    .filter((p) => !previous.some((x) => x.key === p.key && x.max === p.max && x.label === p.label))
  const resourceChanges = rebase(old, next)
  return {
    next,
    gains,
    groups,
    missing,
    increases,
    hpGain,
    fixed,
    rank,
    resourceChanges,
    locked,
    ready: !missing.length && (l < 3 || !!path),
  }
}
