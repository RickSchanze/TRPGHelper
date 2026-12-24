// Use the same flattened Chinese rules directory as build-dnd5r-books.cjs.
const fs = require('node:fs')
const path = require('node:path')
const read = (name) => JSON.parse(fs.readFileSync(path.join(process.argv[2], name), 'utf8'))
const dir = path.join(__dirname, '../frontend/src/dnd5r')
const spells = [...require(dir + '/progression.json').spells, ...require(dir + '/books.json').spells]
const index = read('spells-index.json')
const cache = new Map()
const units = {
  action: '动作',
  bonus: '附赠动作',
  reaction: '反应',
  minute: '分钟',
  hour: '小时',
  round: '轮',
  day: '天',
  feet: '尺',
  miles: '里',
  touch: '触及',
  self: '自身',
  sight: '视线',
  unlimited: '无限',
  special: '特殊',
  instant: '立即',
  permanent: '永久',
  year: '年',
}
const measure = (unit, n) => (n ? n + ' ' : '') + (units[unit] || unit)
// Keep display names and per-slot increments, not the source site's interactive markup.
function plain(text) {
  const result = text.replace(/\{@(\w+) ([^{}]*)\}/g, (_, tag, value) => {
    const [name, , display, , label] = value.split('|')
    if (tag === 'chance') return name + '%'
    if (tag === 'dc') return 'DC ' + name
    if (tag === 'quickref') return label || name
    if (tag === 'classFeature') return value.split('|')[5] || name
    if (tag === 'subclassFeature') return value.split('|')[7] || name
    if (['filter', 'book', 'adventure', 'deity', '5etools', 'link'].includes(tag)) return name
    if (tag === 'hazard' && name === 'burning') return '燃烧'
    return display || name
  })
  return result !== text && result.includes('{@') ? plain(result) : result
}
function render(part, resolve) {
  const child = (value) => render(value, resolve)
  if (typeof part === 'string') return plain(part)
  if (typeof part === 'number') return String(part)
  if (Array.isArray(part)) return part.map(child).filter(Boolean).join('\n')
  switch (part.type) {
    case 'options':
      return child(part.entries)
    case 'refClassFeature':
    case 'refSubclassFeature':
    case 'refOptionalfeature':
    case 'refFeat':
      return resolve(part)
    case 'statblock':
      return '【' + part.name + '】'
    case 'bonus':
      return '+' + part.value
    case 'bonusSpeed':
      return '+' + part.value + ' 尺'
    case 'dice':
      return part.toRoll.map((d) => d.number + 'd' + d.faces).join(' + ')
    case 'list':
      return part.items.map(child).filter(Boolean).map((item) => '• ' + item).join('\n')
    case 'table':
      return [part.caption && plain(part.caption), ...[part.colLabels, ...part.rows].filter(Boolean).map(
        (row) => row.map((cell) => cell === 'No' ? '否' : cell === 'Yes' ? '是' : child(cell)).join(' ｜ ')
      )].filter(Boolean).join('\n')
    case 'cell':
      return part.roll.exact ?? (part.roll.min + '–' + part.roll.max)
    case 'quote':
      return child(part.entries) + ' ——' + part.by
    case 'entries':
    case 'item':
    case 'inset':
      return (part.name ? '【' + plain(part.name) + '】' : '') + child(part.entries ?? part.entry)
    default:
      throw Error('Unknown spell entry: ' + JSON.stringify(part))
  }
}
const descriptions = {}
const details = {}
for (const spell of spells) {
  const source = spell.source || 'XPHB'
  if (!cache.has(source)) cache.set(source, read(index[source]).spell)
  const s = cache.get(source).find((x) => x.source === source && x.name === spell.name)
  if (!s || s.level !== spell.level || s.school !== spell.school) throw Error(source + '/' + spell.name)
  const time = s.time.map((t) => measure(t.unit, t.number) + (t.note ? '（' + t.note + '）' : '')).join(' / ')
  const r = s.range?.distance
  const shape = { emanation: '光环', cone: '锥状', line: '线状', radius: '半径', sphere: '半径球状', cube: '立方' }[s.range?.type]
  const distance = r ? measure(r.type, r.amount) : '特殊'
  const { v, s: somatic, m } = s.components
  const components = [v && '言语', somatic && '姿势', m && '材料（' + plain(m.text || m) + '）']
  descriptions[s.name] = [
    ...s.time.filter((t) => t.condition).map((t) => '触发条件　' + plain(t.condition)),
    '施法成分　' + components.filter(Boolean).join('、'),
    '',
    render(s.entries),
    ...(s.entriesHigherLevel ? ['', render(s.entriesHigherLevel)] : []),
    ...(s.translator ? ['', '译者　' + s.translator] : []),
  ].join('\n')
  const duration = s.duration
    ?.map(
      (x) =>
        (x.concentration ? '专注，至多' : '') +
        (x.duration ? measure(x.duration.type, x.duration.amount) :
          x.ends?.length ? '直至' + x.ends.join('或') : measure(x.type))
    )
    .join(' / ')
  const save = s.savingThrow
    ?.map(
      (x) =>
        ({
          strength: '力量',
          dexterity: '敏捷',
          constitution: '体质',
          intelligence: '智力',
          wisdom: '感知',
          charisma: '魅力',
        })[x]
    )
    .filter(Boolean)
    .join(' / ')
  details[s.name] = [time, shape ? '自身（' + distance + shape + '）' : distance, duration, save, !!s.meta?.ritual]
}
const weapons = {}
for (const w of read('items-base.json').baseitem.filter((w) => w.weapon && w.source === 'XPHB')) {
  const damage = { B: '钝击', S: '挥砍', P: '穿刺' }[w.dmgType]
  weapons[w.name] = [
    [w.dmg1, w.dmg2].filter(Boolean).join('/') + ' ' + damage,
    w.mastery[0].split('|')[0],
    w.range ? w.range + ' 尺' : '',
  ]
}
const benefits = {}
for (const f of read('feats.json').feat.filter((f) => f.source === 'XPHB')) {
  const tags = f.entries.map((e) => e.name).filter((n) => n && !['复选', '属性值提升'].includes(n))
  if (tags.length) benefits[f.name] = tags.join('、')
}
fs.writeFileSync(path.join(dir, 'guideData.json'), JSON.stringify({ details, benefits, weapons }) + '\n')
const rules = require('./dnd5r-descriptions.cjs')({ read, render, dir })
require('./proofread-dnd5r.cjs')(rules, descriptions, require(dir + '/books.json'))
fs.writeFileSync(path.join(dir, 'spellDescriptions.json'), JSON.stringify(descriptions, null, 2) + '\n')
fs.writeFileSync(path.join(dir, 'ruleDescriptions.json'), JSON.stringify(rules, null, 2) + '\n')
