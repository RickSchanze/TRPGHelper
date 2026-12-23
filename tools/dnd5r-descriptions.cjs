// Build only entries referenced by the playable catalog, keeping source and owner distinct.
module.exports = function buildDescriptions({ read, render, dir }) {
  const core = require(dir + '/progression.json')
  const books = require(dir + '/books.json')
  const catalog = require(dir + '/catalog.json')
  const rules = {}
  const put = (kind, name, text) => {
    if (!text || /\{@|undefined|\[object Object\]/.test(text)) throw Error(kind + '/' + name + ': ' + text)
    ;(rules[kind] ??= {})[name] = text
  }
  const modern = (x) => x.source === 'XPHB'
  const feats = read('feats.json').feat
  const options = read('optionalfeatures.json').optionalfeature
  const describe = (x, resolve) => [render(x.entries, resolve), x.translator && '译者　' + x.translator].filter(Boolean).join('\n')
  const ids = 'barbarian bard cleric druid fighter monk paladin ranger rogue sorcerer warlock wizard artificer'
  for (const id of ids.split(' ')) {
    const data = read('class-' + id + '.json')
    const job = data.class.find((x) => modern(x) || x.source === 'EFA')
    const career = core.classes[job.name] || books.career
    function resolve(ref) {
      const [name, source, classSource, fourth, subSource, level] =
        (ref.feat || ref.optionalfeature || ref.classFeature || ref.subclassFeature).split('|')
      const matches = (x) => x.name === name && x.className === source && x.classSource === (classSource || 'PHB')
      let target
      if (ref.feat || ref.optionalfeature) {
        target = (ref.feat ? feats : options).find((x) => x.name === name && x.source === (source || 'PHB'))
      } else if (ref.classFeature) {
        target = data.classFeature.find((x) => matches(x) && x.level === +fourth)
      } else {
        target = data.subclassFeature.find((x) => matches(x) && x.subclassShortName === fourth &&
          x.subclassSource === (subSource || classSource || 'PHB') && x.level === +level)
      }
      if (!target?.entries) throw Error('Unresolved feature: ' + JSON.stringify(ref))
      return '【' + name + '】' + render(target.entries, resolve)
    }
    const tables = job.classTableGroups.map((g) => {
      const rows = g.rows || g.rowsSpellProgression
      return render({ type: 'table', colLabels: [g.rows ? '等级' : '法术位', ...g.colLabels],
        rows: rows.map((row, i) => [i + 1, ...row]) })
    })
    put('职业', job.name, [render(job.startingEquipment.entries || []), ...tables].join('\n\n'))
    function features(owner, levels, candidates) {
      for (const [level, names] of Object.entries(levels)) {
        for (const name of names) {
          const f = candidates.find((x) => x.name === name && (x.subclassSource ? Math.max(3, x.level) : x.level) === +level && x.entries)
          if (!f) throw Error(owner + '/' + name)
          const key = owner + '/' + name
          const body = describe(f, resolve)
          const previous = rules.特性?.[key]
          if (!previous?.includes(body)) put('特性', key, [previous, owner + ' · ' + level + ' 级', body].filter(Boolean).join('\n'))
        }
      }
    }
    features(job.name, career.features, data.classFeature.filter((x) => x.source === job.source))
    const paths = Object.entries(career.paths).map(([name, p]) => ({ name, source: 'XPHB', levels: p.levels }))
    for (const path of [...paths, ...books.paths.filter((x) => x.job === job.name)]) {
      const sub = data.subclass.find((x) => x.source === path.source && x.classSource === job.source && x.name === path.name)
      const entries = data.subclassFeature.filter((x) => x.subclassSource === path.source && x.subclassShortName === sub.shortName)
      features(path.name, path.levels, entries)
      const intro = entries.find((x) => x.name === path.name && x.entries)
      if (intro) put('子职', path.name, describe(intro, () => ''))
    }
  }
  for (const f of feats) {
    if (modern(f) || books.feats.some((x) => x.source === f.source && x.name === f.name)) put('专长', f.name, describe(f))
  }
  for (const o of options.filter(modern)) put('选择', o.name, describe(o))
  const { race, subrace } = read('races.json')
  for (const r of [...catalog.races, ...books.races]) {
    const source = r.source || 'XPHB'
    const variant = subrace.find((x) => x.source === source && x.raceName === '元素裔' && x.name + x.raceName === r.name)
    const raw = race.find((x) => x.name === (variant?.raceName || r.name) && x.source === source)
    const base = race.find((x) => x.name === raw._copy?.name && x.source === raw._copy.source)
    const extra = raw._copy?._mod?.entries?.items || []
    for (const e of (raw.entries || base.entries).concat(extra, variant?.entries || [])) {
      if (e.name) put('物种特性', r.name + '/' + e.name, render(e.entries))
    }
  }
  const backgrounds = read('backgrounds.json').background
  for (const b of [...catalog.backgrounds, ...books.backgrounds]) {
    const raw = backgrounds.find((x) => x.source === (b.source || 'XPHB') && x.name === b.name.replace(/（\w+）$/, ''))
    // The catalog already normalizes ability, tool, skill and feat names.
    const equipment = raw.entries[0].items.find((item) => item.name === '装备：')
    put('背景', b.name, '起始装备　' + render(equipment.entry) + (raw.translator ? '\n译者　' + raw.translator : ''))
  }
  const base = read('items-base.json')
  for (const m of base.itemMastery.filter(modern)) put('精通属性', m.name, describe(m))
  for (const w of base.baseitem.filter((x) => modern(x) && x.weapon)) {
    const properties = (w.property || []).map((p) => {
      const property = base.itemProperty.find((x) => modern(x) && x.abbreviation === (p.uid || p).split('|')[0])
      return (p.note === 'unless mounted' ? '未骑乘时' : '') + render(property.entries)
    })
    put('武器', w.name, [w.weaponCategory === 'martial' ? '军用武器' : '简易武器',
      ...properties, rules.精通属性[w.mastery[0].split('|')[0]]].join('\n'))
  }
  const items = read('items.json').item
  for (const x of base.baseitem.filter((x) => modern(x) && x.ac)) {
    const type = x.type.split('|')[0]
    const ac = { LA: '轻甲　' + x.ac + ' + 敏捷调整值', MA: '中甲　' + x.ac + ' + 敏捷调整值（最多 +2）',
      HA: '重甲　' + x.ac, S: '盾牌　+' + x.ac }[type]
    put('物品', x.name, ['护甲等级　' + ac, x.strength && '力量低于 ' + x.strength + ' 时速度降低 10 尺。',
      x.stealth && '敏捷（隐匿）检定具有劣势。', '重量　' + x.weight + ' 磅　价格　' + x.value / 100 + ' 金币'].filter(Boolean).join('\n'))
  }
  for (const x of [...base.baseitem, ...items].filter((x) => modern(x) && x.entries && !x.weapon)) {
    put('物品', x.name, describe(x))
  }
  // Magic variants are separate from items.json. Values checked against XDMG and EFA.
  const variants = {
    连射武器: '需要同调。使用这把武器进行远程攻击时，攻击检定和伤害掷骰各加 1，忽略装填属性。若没有弹药，武器在攻击时自动生成一发魔法弹药，命中或失手后立即消失。',
    回力武器: '用此武器攻击时，攻击检定和伤害掷骰各加 1。用它进行远程攻击检定后，武器立即返回你的手中。',
    眩目武器: '需要同调。攻击检定和伤害掷骰各加 1。持握时可用附赠动作使其发光或熄灭，明亮光照半径 30 尺，外侧再延伸 30 尺微光。\n武器有 4 发充能。被攻击命中后可立即用反应消耗 1 发，迫使攻击者进行 DC 15 体质豁免，失败则目盲至其下回合结束。每日黎明恢复 1d4 发已消耗的充能。',
    警戒武器: '需要同调。当武器在你触及范围内时，你和你周围 30 尺内的盟友进行先攻检定具有优势。战斗开始时，武器会唤醒其中自然睡眠的生物，魔法造成的睡眠不受影响。',
    抗性护甲: '需要同调。穿戴期间抵抗该护甲对应的一种伤害，受到该类型伤害时将伤害减半。类型从强酸、冷冻、火焰、力场、闪电、暗蚀、毒素、心灵、光耀和雷鸣中确定。',
    精灵链甲: '穿戴时护甲等级额外加 1。即使没有相应的中甲或重甲训练，穿戴者也视为受过这件护甲的训练。',
    焰舌: '需要同调。持握时用附赠动作说出命令语点燃武器，照亮 40 尺半径，外侧再有 40 尺微光。燃烧时命中额外造成 2d6 火焰伤害。用附赠动作再次说出命令语，或丢下、收起武器、将其入鞘时熄灭。',
  }
  for (const bonus of [1, 2]) {
    variants['+' + bonus + ' 武器'] = '用此魔法武器发动攻击时，攻击检定和伤害掷骰各加 ' + bonus + '。武器原有的伤害骰、伤害类型和武器属性保留。'
    for (const type of ['护甲', '盾牌'])
      variants['+' + bonus + ' ' + type] = '装备期间，除' + type + '本身提供的防护外，你的护甲等级再加 ' + bonus + '。'
  }
  for (const plan of books.plans) {
    const x = items.find((x) => x.name === plan.name && ['XDMG', 'EFA'].includes(x.source))
    const category = plan.name.includes('诅咒') && '学习时选定一件符合下列限制的具体物品作为方案，每个方案只对应一种物品。\n' + plan.name
    put('新增方案', plan.name, x?.entries ? (x.reqAttune ? '需要同调\n' : '') + describe(x) : variants[plan.name] || category)
  }
  for (const x of read('languages.json').language.filter(modern)) {
    put('语言', x.name, [x.type === 'rare' ? '稀有语言' : '标准语言', x.origin && '起源　' + x.origin, render(x.entries || [])].filter(Boolean).join('\n'))
  }
  for (const [file, keys] of Object.entries({ skills: ['skill'], actions: ['action'], senses: ['sense'],
    conditionsdiseases: ['condition', 'status'], variantrules: ['variantrule'] })) {
    const data = read(file + '.json')
    for (const key of keys) for (const x of data[key].filter(modern)) put(key === 'skill' ? '技能' : '规则', x.name, describe(x))
  }
  return rules
}
