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
const details = {}
for (const spell of spells) {
  const source = spell.source || 'XPHB'
  if (!cache.has(source)) cache.set(source, read(index[source]).spell)
  const s = cache.get(source).find((x) => x.name === spell.name)
  const t = s.time?.[0],
    r = s.range?.distance
  const duration = s.duration
    ?.map(
      (x) =>
        (x.concentration ? '专注，至多' : '') +
        (x.duration ? measure(x.duration.type, x.duration.amount) : measure(x.type))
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
  details[s.name] = [t && measure(t.unit, t.number), r && measure(r.type, r.amount), duration, save, !!s.meta?.ritual]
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
