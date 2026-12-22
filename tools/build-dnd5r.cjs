// node tools/build-dnd5r.cjs <directory of flattened 5e.kiwee.top/data JSON files>
// Only extract 2024 PHB mechanics and names. Do not include expansion features or rules prose.
const fs = require('node:fs')
const path = require('node:path')
const read = (file) => JSON.parse(fs.readFileSync(path.join(process.argv[2], file + '.json'), 'utf8'))
const core = (x) => x.source === 'XPHB'
const lookup = read('gendata-spell-source-lookup').xphb
const spells = read('spells-xphb')
  .spell.filter(core)
  .map((s) => ({
    name: s.name,
    level: s.level,
    school: s.school,
    classes: Object.keys(lookup[s.name.toLowerCase()]?.class?.XPHB || {}),
    ...(s.time[0].unit === 'action' && s.time[0].number === 1 ? { action: true } : {}),
    ...(s.damageInflict ? { damage: true } : {}),
    ...(s.spellAttack ? { attack: true } : {}),
  }))
const classes = {}
const slots = {}
function caster(c) {
  if (!c.casterProgression) return {}
  const type = c.casterProgression
  const tables = c.classTableGroups || c.subclassTableGroups
  slots[type] =
    type === 'pact'
      ? tables[0].rows.map((row) => [...Array(row[4] - 1).fill(0), row[3]])
      : tables.at(-1).rowsSpellProgression
  return {
    type,
    ability: c.spellcastingAbility.toUpperCase(),
    prepared: c.preparedSpellsProgression,
    cantrips: c.cantripProgression,
  }
}
for (const id of 'barbarian bard cleric druid fighter monk paladin ranger rogue sorcerer warlock wizard'.split(' ')) {
  const data = read('class-' + id)
  const c = data.class.find(core)
  const features = {}
  for (const ref of c.classFeatures) {
    if (typeof ref !== 'string') continue
    const [name, , , level, source] = ref.split('|')
    if ((source && source !== 'XPHB') || name.endsWith('选项')) continue
    ;(features[level] ??= []).push(name)
  }
  const paths = {}
  for (const s of data.subclass.filter(core)) {
    const levels = {}
    for (const f of data.subclassFeature.filter((x) => core(x) && x.subclassShortName === s.shortName)) {
      if (f.name === s.name || f.name.endsWith('选项')) continue
      ;(levels[f.level] ??= []).push(f.name)
    }
    const grants = {}
    for (const block of s.additionalSpells || []) {
      const list = {}
      for (const type of ['known', 'prepared', 'innate']) {
        for (const [level, items] of Object.entries(block[type] || {})) {
          if (!Array.isArray(items)) continue
          for (const item of items) {
            if (typeof item !== 'string') continue
            const name = item.split('|')[0]
            if (!spells.some((x) => x.name === name)) throw Error(name)
            const row = (list[Math.max(3, Number(level))] ??= [])
            if (!row.includes(name)) row.push(name)
          }
        }
      }
      if (Object.keys(list).length) grants[block.name || 'default'] = list
    }
    paths[s.name] = { levels, grants, ...caster(s) }
  }
  classes[c.name] = {
    features,
    paths,
    ...caster(c),
    masteries: c.itemMasteriesProgression,
    uses: c.classTableGroups[0].rows.map((r) => Number(r[0]) || 0),
  }
}
const options = read('optionalfeatures')
  .optionalfeature.filter(core)
  .map((x) => ({
    name: x.name,
    type: x.featureType[0],
    level: x.prerequisite?.[0].level?.level || 1,
    requires: x.prerequisite?.[0].optionalfeature?.[0].split('|')[0],
  }))
const feats = read('feats')
  .feat.filter((x) => core(x) && ['G', 'EB'].includes(x.category) && x.name !== '属性值提升')
  .map((x) => {
    const a = x.ability?.[0] || {}
    return {
      name: x.name,
      epic: x.category === 'EB',
      stats: (a.choose?.from || Object.keys(a)).map((k) => k.toUpperCase()),
      needs: x.prerequisite
        .flatMap((p) => p.ability || [])
        .flatMap((a) => Object.keys(a))
        .map((k) => k.toUpperCase()),
      armor: x.prerequisite[0].proficiency?.[0].armor,
      magic: x.prerequisite[0].spellcasting2020,
    }
  })
const output = { classes, slots, spells, options, feats }
fs.writeFileSync('frontend/src/dnd5r/progression.json', JSON.stringify(output, null, 2) + '\n')
