// Run after build-dnd5r.cjs with the same flattened kiwee data directory.
// Extract factual options only. Prefer 2024 reprints, including revised spell lists.
const fs = require('node:fs')
const path = require('node:path')
const read = (f) => JSON.parse(fs.readFileSync(path.join(process.argv[2], f + '.json'), 'utf8'))
const core = require('../frontend/src/dnd5r/progression.json')
const catalog = require('../frontend/src/dnd5r/catalog.json')
const modern = 'FRHoF EFA RHW AU ABH PL LFL'.split(' ')
const compatible = 'XGE TCE FTD SCC BMT AAG AI SatO IDRotF LLK AitFR-AVT EGW GGR BGG VRGR DSotDQ SCAG MPMM'.split(' ')
const sources = [...modern, ...compatible]
const books = Object.fromEntries(
  read('books')
    .book.filter((x) => sources.includes(x.id))
    .map((x) => [x.id, x.name])
)
const names = '运动 体操 巧手 隐匿 奥秘 历史 调查 自然 宗教 驯兽 洞悉 医药 察觉 生存 欺瞒 威吓 表演 游说'.split(' ')
const skills = Object.fromEntries(
  'athletics,acrobatics,sleight of hand,stealth,arcana,history,investigation,nature,religion,animal handling,insight,medicine,perception,survival,deception,intimidation,performance,persuasion'
    .split(',')
    .map((x, i) => [x, names[i]])
)
const tools = Object.fromEntries(
  "disguise kit,thieves' tools,cartographer's tools,gaming set,weaver's tools,anyArtisansTool,herbalism kit,glassblower's tools,leatherworker's tools,tinker's tools,calligrapher's supplies,forgery kit,anyGamingSet,smith's tools,cook's utensils,navigator's tools,anyMusicalInstrument,woodcarver's tools,painter's supplies,mason's tools,jeweler's tools"
    .split(',')
    .map((x, i) => [
      x,
      '易容工具 盗贼工具 制图工具 赌具 织工工具 工匠工具 草药工具 玻璃匠工具 皮匠工具 修补工具 书法工具 伪造工具 赌具 铁匠工具 厨师工具 领航工具 乐器 木雕工具 画师工具 泥瓦匠工具 珠宝匠工具'.split(
        ' '
      )[i],
    ])
)
const label = (s) => s.split('|')[0].split('#')[0]
const kits = (arr) =>
  Object.values(arr[0]).map((group) =>
    group.map((x) => [
      typeof x === 'string'
        ? label(x)
        : x.value
          ? '金币'
          : x.item
            ? label(x.item)
            : { setGaming: '赌具', instrumentMusical: '乐器', toolArtisan: '工匠工具' }[x.equipmentType] || x.special,
      x.value / 100 || x.quantity || 1,
    ])
  )
const bg = read('backgrounds').background.filter((b) => modern.includes(b.source))
const backgrounds = bg.map((b) => ({
  source: b.source,
  name: b.name + (bg.filter((x) => x.name === b.name).length > 1 ? '（' + b.source + '）' : ''),
  abilities: b.ability[0].choose.weighted.from.map((k) => k.toUpperCase()),
  feat: b.feats[0].anyFromCategory ? '黑暗赠礼' : label(Object.keys(b.feats[0])[0]).replace('；', '·'),
  skills: Object.keys(b.skillProficiencies[0]).map((k) => skills[k]),
  tool: tools[Object.keys(b.toolProficiencies[0])[0]],
  kits: kits(b.startingEquipment),
}))
const rawRaces = read('races').race
const races = []
const variants = read('races').subrace.filter((x) => x.source === 'MPMM' && x.raceName === '元素裔')
const elements = rawRaces.find((x) => x.name === '元素裔' && x.source === 'MPMM')
for (const v of variants)
  rawRaces.push({ ...elements, ...v, name: v.name + '元素裔', entries: [...elements.entries, ...v.entries] })
function grantsFor(race) {
  const result = []
  for (const block of race.additionalSpells || [])
    for (const list of [block.known, block.innate, block.prepared]) {
      for (const [level, items] of Object.entries(list || {})) {
        const spells = Array.isArray(items) ? items : Object.values(items.daily || {}).flat()
        for (const item of spells)
          if (typeof item === 'string') result.push({ level: Number(level) || 1, name: label(item) })
      }
    }
  return result
}
for (const source of [...modern, 'MPMM']) {
  for (const r of rawRaces.filter((x) => x.source === source)) {
    if ([...catalog.races, ...races].some((x) => x.name === r.name)) continue
    const base = rawRaces.find((x) => x.name === r._copy?.name && x.source === r._copy.source)
    const x = { ...base, ...r }
    if (x.name === '元素裔' || !x.size || !x.speed) continue
    const pick = x.skillProficiencies?.[0]
    races.push({
      name: r.name,
      source,
      sizes: x.size.map((s) => (s === 'M' ? '中型' : '小型')),
      speed: x.speed.walk || x.speed,
      grants: grantsFor(x),
      fixed: Object.keys(pick || {})
        .filter((k) => pick[k] === true && skills[k])
        .map((k) => skills[k]),
      traits: (x.entries || []).map((e) => e.name).filter(Boolean),
      skills: pick?.any ? names : pick?.choose?.from?.map((k) => skills[k]) || [],
      count: pick?.any || pick?.choose?.count || 1,
    })
  }
}
const spells = []
const lookup = read('gendata-spell-source-lookup')
const allNames = new Set(core.spells.map((s) => s.name))
const artList = []
for (const source of ['XPHB', ...sources]) {
  const filename = read('spells-index')[source]
  if (!filename) continue
  for (const s of read(filename.slice(0, -5)).spell) {
    const access = lookup[source.toLowerCase()]?.[s.name.toLowerCase()]
    if (!access) continue
    const classes = [
      ...new Set([access.class, access.classVariant].flatMap((obj) => Object.keys({ ...obj?.XPHB, ...obj?.EFA }))),
    ]
    if (classes.includes('奇械师')) artList.push(s.name)
    if (allNames.has(s.name) || s.reprintedAs?.some((x) => typeof x === 'string' && x.toLowerCase().endsWith('|xphb')))
      continue
    spells.push({
      source,
      name: s.name,
      level: s.level,
      school: s.school,
      classes,
      action: s.time?.[0]?.unit === 'action' && s.time[0].number === 1,
      attack: !!s.spellAttack,
      damage: !!s.damageInflict,
    })
    allNames.add(s.name)
  }
}
const artData = read('class-artificer')
const art = artData.class.find((x) => x.source === 'EFA')
const artificer = {
  name: '奇械师',
  source: 'EFA',
  hd: 8,
  primary: ['INT'],
  saves: ['CON', 'INT'],
  skills: art.startingProficiencies.skills[0].choose.from.map((k) => skills[k]),
  count: 2,
  armor: ['轻甲', '中甲', '盾牌'],
  weapons: ['简易'],
  features: ['施法', '工艺魔法'],
  mastery: 0,
  kits: kits(art.startingEquipment.defaultData),
  cantrips: [],
  spells: [],
}
const features = {}
for (const item of art.classFeatures.filter((x) => typeof x === 'string')) {
  const [name, , , level] = item.split('|')
  ;(features[level] ??= []).push(name)
}
const career = {
  features,
  paths: {},
  type: art.casterProgression,
  ability: 'INT',
  prepared: art.preparedSpellsProgression,
  cantrips: art.cantripProgression,
  uses: art.classTableGroups[0].rows.map((x) => Number(x[1]) || 0),
}
const planCount = art.classTableGroups[0].rows.map((row) => Number(row[0]) || 0)
const plans = artData.classFeature
  .find((x) => x.source === 'EFA' && x.name === '仿制魔法物品')
  .entries[1].entries.filter((x) => x.rows)
  .flatMap((table) =>
    table.rows.map(([item]) => ({
      name: label(item)
        .replace(/^\{@\w+ /, '')
        .replaceAll('、', '或'),
      level: Number(table.caption.match(/\d+/)[0]),
      source: 'EFA',
    }))
  )
const paths = []
const multi = {}
for (const id of 'barbarian bard cleric druid fighter monk paladin ranger rogue sorcerer warlock wizard artificer'.split(
  ' '
)) {
  const data = read('class-' + id)
  const c = data.class.find((x) => ['XPHB', 'EFA'].includes(x.source))
  const p = c.multiclassing?.proficienciesGained || {}
  multi[c.name] = {
    armor: (p.armor || []).map((x) => ({ light: '轻甲', medium: '中甲', heavy: '重甲', shield: '盾牌' })[x]),
    weapons: p.weapons || [],
    skill: !!p.skills,
  }
  const taken = new Set(Object.keys(core.classes[c.name]?.paths || {}))
  for (const source of sources)
    for (const s of data.subclass.filter((x) => x.source === source && x.classSource === c.source)) {
      if (taken.has(s.name) || s.reprintedAs?.some((x) => typeof x === 'string' && /\|(XPHB|EFA)$/i.test(x))) continue
      const original = data.subclass.find(
        (x) => x.source === s.source && x.name === s.name && x.classSource === s._copy?.classSource
      )
      const levels = {},
        grants = { default: {} }
      const entries = data.subclassFeature.filter(
        (f) => f.subclassSource === source && f.subclassShortName === s.shortName && [source, 'XPHB'].includes(f.source)
      )
      for (const f of entries) {
        if (f.name === s.name || f.name.endsWith('选项') || f.isClassFeatureVariant) continue
        const row = (levels[Math.max(3, f.level)] ??= [])
        if (!row.includes(f.name)) row.push(f.name)
      }
      if (!levels[3]) levels[3] = [s.name]
      for (const block of s.additionalSpells || original?.additionalSpells || [])
        for (const type of ['known', 'prepared', 'innate']) {
          for (const [lv, items] of Object.entries(block[type] || {})) {
            if (!Array.isArray(items) || !Number(lv)) continue
            for (const item of items) {
              if (typeof item !== 'string' || !allNames.has(label(item))) continue
              const row = (grants.default[Math.max(3, Number(lv))] ??= [])
              if (!row.includes(label(item))) row.push(label(item))
            }
          }
        }
      paths.push({ job: c.name, source, name: s.name, levels, grants })
      taken.add(s.name)
    }
}
const feats = read('feats')
  .feat.filter((x) => modern.includes(x.source))
  .map((x) => {
    const p = x.prerequisite || [],
      a = x.ability?.[0] || {}
    return {
      source: x.source,
      name: x.name,
      category: x.category,
      benefits: (x.entries || []).map((e) => e.name).filter(Boolean),
      conditions: p.map((r) => ({
        level: r.level || 1,
        campaign: r.campaign || [],
        feats: (r.feat || []).map(label),
        category: r.featCategory || [],
        exclusive: r.exclusiveFeatCategory || [],
        features: r.feature || [],
        martial: !!r.proficiency?.some((t) => t.weaponGroup === 'martial'),
        caster: !!r.spellcasting2020,
      })),
      spells: (x.additionalSpells || []).map((block) => {
        const rules = []
        for (const kind of ['known', 'prepared', 'innate', 'expanded']) {
          for (const [at, group] of Object.entries(block[kind] || {})) {
            function collect(items, reset = '') {
              if (Array.isArray(items)) {
                for (const item of items)
                  rules.push({
                    kind,
                    at,
                    reset,
                    name: typeof item === 'string' ? label(item) : '',
                    choose: item.choose || '',
                    count: item.count || 1,
                  })
              } else
                for (const [key, value] of Object.entries(items))
                  collect(value, ['rest', 'daily', 'will'].includes(key) ? key : reset)
            }
            collect(group)
          }
        }
        return {
          name: block.name || '',
          ability: block.ability?.choose || [],
          fixed: typeof block.ability === 'string' ? block.ability : '',
          rules,
        }
      }),
      epic: x.category === 'EB',
      stats: (a.choose?.from || Object.keys(a))
        .map((k) => k.toUpperCase())
        .filter((k) => ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'].includes(k)),
      needs: p
        .flatMap((x) => x.ability || [])
        .flatMap((x) => Object.keys(x))
        .map((k) => k.toUpperCase()),
      level: p[0]?.level || 1,
      requires: p.flatMap((x) => x.feat || []).map(label),
      magic: !!p[0]?.spellcasting2020,
    }
  })
const output = { books, artificer, plans, planCount, career, artList, multi, backgrounds, races, paths, feats, spells }
if (backgrounds.some((b) => !b.tool || b.kits.some((k) => k.some(([n]) => !n))))
  throw Error('Missing equipment or tool')
fs.writeFileSync('frontend/src/dnd5r/books.json', JSON.stringify(output) + '\n')
console.log(Object.fromEntries(Object.entries(output).map(([key, values]) => [key, Object.keys(values).length])))
