// Run from repo root with node tests/dnd5r.cjs after installing frontend dependencies.
const assert = require('node:assert/strict')
const { buildSync } = require('../frontend/node_modules/esbuild')
const compiled = {}
const bundle = buildSync({
  stdin: {
    contents: ['rules', 'growth', 'combat', 'guidance', 'recovery', 'multiclass', 'books']
      .map((name) => "export * from './" + name + "'")
      .join('\n'),
    resolveDir: require('node:path').resolve(__dirname, '../frontend/src/dnd5r'),
  },
  bundle: true,
  format: 'cjs',
  write: false,
})
new Function('module', bundle.outputFiles[0].text)(compiled)
const rules = compiled.exports
const { build, newHero, classes, backgrounds, races, keys, methods, resetScores } = rules
let count = 0
const core = require('../frontend/src/dnd5r/catalog.json')
for (const job of core.classes)
  for (const bg of core.backgrounds)
    for (const race of core.races) {
      const h = { ...newHero(), job: job.name, origin: bg.name, species: race.name, name: '测试' }
      h.bonuses = keys.map((k) => Number(bg.abilities.includes(k)))
      for (let pass = 0; pass < 10; pass++) {
        const model = build(h)
        if (!model.errors.some(Boolean)) break
        for (const g of model.groups) h.picks[g.title] = g.options.slice(0, g.count)
      }
      const { errors, payload, sheet } = build(JSON.parse(JSON.stringify(h)))
      assert.deepEqual(errors, ['', '', '', '', ''], [h.job, h.origin, h.species, errors].join(' '))
      assert.equal(payload.systemCode, 'dnd5r')
      assert.equal(sheet.backgroundFeatureName, bg.feat)
      assert.equal(
        sheet.attributes.reduce((sum, a) => sum + a.value, 0),
        75
      )
      assert.equal(sheet.skills.length, new Set(sheet.skills.map((x) => x.name)).size)
      assert.ok(sheet.equipment.length)
      assert.equal(sheet.combat.proficiencyBonus, 2)
      if (job.name === '法师') assert.equal(sheet.spells.filter((x) => x.note === '已准备').length, 4)
      count++
    }
assert.equal(count, 1920)
const hero = { ...newHero(), job: '战士', origin: '农民', species: '矮人', bonuses: [2, 0, 1, 0, 0, 0] }
assert.equal(build(hero).sheet.combat.hitPoints, 15)
assert.equal(build(hero).errors[2], '')
hero.origin = '智者'
assert.ok(build(hero).errors[2])
hero.bonuses = [0, 0, 1, 1, 1, 0]
resetScores(hero, methods[1])
hero.scores.fill(15)
assert.ok(build(hero).errors[2])
hero.scores = [15, 15, 15, 8, 8, 8]
assert.equal(build(hero).left, 0)
assert.equal(build(hero).errors[2], '')
resetScores(hero, methods[2])
hero.scores.reverse()
assert.equal(build(hero).errors[2], '')
hero.scores[0] = 19
assert.ok(build(hero).errors[2])
console.log(count, '5R combinations passed')
const { advance, careers, pools, recover, changeHp, proficiency } = rules
function base(job) {
  const h = { ...newHero(), job, origin: '农民', species: '矮人', name: '测试', bonuses: [2, 0, 1, 0, 0, 0] }
  for (let pass = 0; pass < 10; pass++) {
    const model = build(h)
    if (!model.errors.some(Boolean)) return model.payload
    for (const g of model.groups) h.picks[g.title] = g.options.slice(0, g.count)
  }
  throw Error(job)
}
function levelUp(card, path, picks = {}, job = card.className) {
  if (rules.classLevel(card, job) === 2) picks.子职 = [path]
  for (let pass = 0; pass < 20; pass++) {
    const result = advance(card, picks, 0, job)
    if (result.ready) {
      const { next } = result
      Object.assign((next.sheet.resourceValues ??= {}), result.resourceChanges)
      return next
    }
    for (const g of result.missing) picks[g.title] = g.options.slice(0, g.count)
    if (pass === 19)
      throw Error(
        [card.className, path, card.level + 1, ...result.missing.map((g) => [g.title, g.count, g.options.length])].join(
          '/'
        )
      )
  }
}
let paths = 0
for (const job of classes)
  for (const path of Object.keys(careers[job.name].paths)) {
    assert.ok(rules.pathHint[path] || rules.bookOf('子职', path))
    assert.deepEqual([...rules.suggested[job.name]].sort(), [...rules.standard].sort())
    let card = base(job.name)
    for (let level = 2; level <= 20; level++) {
      const snapshot = JSON.stringify(card)
      const next = levelUp(card, path)
      assert.equal(JSON.stringify(card), snapshot)
      assert.equal(next.level, level)
      if (level >= 3) assert.equal(next.subclassName, path)
      assert.equal(next.sheet.combat.proficiencyBonus, proficiency(level))
      assert.ok(next.sheet.combat.hitPoints > card.sheet.combat.hitPoints)
      const all = pools(next)
      assert.equal(new Set(all.map((x) => x.key)).size, all.length)
      assert.ok(all.every((x) => Number.isInteger(x.max) && x.max > 0))
      card = next
    }
    assert.throws(() => advance(card))
    paths++
  }
assert.equal(paths, 48 + rules.books.paths.length)
const qualify = (job) => {
  const card = base(job)
  card.sheet.attributes.forEach((a) => (a.value = 14))
  return card
}
const firstPath = (job) => Object.keys(careers[job].paths)[0]
let pairs = 0
for (const a of classes)
  for (const b of classes) {
    if (a === b) continue
    const start = levelUp(qualify(a.name))
    const mixed = levelUp(start, undefined, {}, b.name)
    assert.equal(mixed.level, 3)
    assert.ok(!mixed.subclassName)
    assert.deepEqual(mixed.sheet.equipment, start.sheet.equipment)
    assert.deepEqual(mixed.sheet.combat.savingThrows, start.sheet.combat.savingThrows)
    assert.equal(
      pools(mixed)
        .filter((p) => p.key.startsWith('dice'))
        .reduce((n, p) => n + p.max, 0),
      3
    )
    const primary = levelUp(mixed, firstPath(a.name))
    const both = levelUp(levelUp(primary, undefined, {}, b.name), firstPath(b.name), {}, b.name)
    assert.deepEqual(
      rules.tracks(both),
      [a, b].map((c) => ({ name: c.name, level: 3, sub: firstPath(c.name) }))
    )
    assert.equal(both.sheet.combat.proficiencyBonus, 3)
    assert.equal(
      rules.partition(both, a.name).own.filter((s) => s.level && s.note === '已准备').length,
      rules.partition(primary, a.name).own.filter((s) => s.level && s.note === '已准备').length
    )
    pairs++
  }
assert.equal(pairs, 156)
const weak = qualify('战士')
weak.sheet.attributes.find((a) => a.key === 'INT').value = 12
assert.throws(() => advance(weak, {}, 0, '法师'))
weak.sheet.attributes.forEach((a) => (a.value = a.key === 'INT' ? 15 : 10))
assert.throws(() => advance(weak, {}, 0, '法师'))
const arc = levelUp(qualify('法师'), undefined, {}, '奇械师')
assert.deepEqual(rules.sharedSlots(arc), rules.slots('full', 2))
const mixedPact = levelUp(arc, undefined, {}, '魔契师')
assert.deepEqual(rules.sharedSlots(mixedPact), rules.sharedSlots(arc))
assert.ok(pools(mixedPact).find((r) => r.key === 'pact'))
const planCard = levelUp(arc, undefined, {}, '奇械师')
assert.equal(rules.values(planCard, '已知方案').length, 4)
assert.equal(rules.values(levelUp(planCard, '炼金师', {}, '奇械师'), '已知方案').length, 4)
assert.equal(pools(levelUp(planCard, '炼金师', {}, '奇械师')).find((x) => x.key === 'sub-实验性灵药').max, 2)
for (const [kind, items] of Object.entries({ 背景: backgrounds, 物种: races, 职业: classes, 法术: rules.spellList })) {
  assert.equal(new Set(items.map((x) => x.name)).size, items.length, kind)
  for (const x of items.filter((x) => x.source)) assert.equal(rules.bookOf(kind, x.name), x.source)
}
for (let i = 0; i < Math.max(rules.books.backgrounds.length, rules.books.races.length); i++) {
  const bg = rules.books.backgrounds[i % rules.books.backgrounds.length]
  const race = rules.books.races[i % rules.books.races.length]
  const h = {
    ...newHero(),
    job: classes[i % classes.length].name,
    origin: bg.name,
    species: race.name,
    name: '扩展测试',
    bonuses: keys.map((k) => Number(bg.abilities.includes(k))),
  }
  for (let pass = 0; pass < 10; pass++) {
    const model = build(h)
    if (!model.errors.some(Boolean)) break
    for (const g of model.groups) h.picks[g.title] = g.options.slice(0, g.count)
  }
  assert.ok(!build(h).errors.some(Boolean), [h.job, h.origin, h.species, build(h).errors].join(' '))
}
console.log(pairs, 'multiclass pairs and all expansion backgrounds and species passed')
let fighter = base('战士')
fighter.sheet.resourceValues = { hp: 4, temp: 3, wind: 0, action: 0 }
assert.deepEqual(changeHp(pools(fighter), -5), { hp: 2, temp: 0, 'death-ok': 0, 'death-fail': 0 })
assert.equal(recover(pools(fighter), '短休').wind, 1)
assert.equal(recover(pools(fighter), '短休').hp, undefined)
assert.equal(recover(pools(fighter), '长休').temp, 0)
assert.equal(recover(pools(fighter), '回合').action, 1)
fighter = levelUp(fighter)
assert.equal(fighter.sheet.resourceValues.hp, 15)
assert.equal(advance(fighter).ready, false)
fighter = levelUp(fighter, '战斗大师')
assert.equal(valuesOf(fighter, '战技').length, 3)
function valuesOf(card, key) {
  return rules.values(card, key)
}
assert.equal(pools(fighter).find((x) => x.label.includes('卓越骰')).max, 4)
assert.equal(pools(base('游侠')).find((x) => x.key === 'slot1').max, 2)
const pact = levelUp(levelUp(base('魔契师')), '天界宗主')
assert.equal(pools(pact).find((x) => x.key === 'pact').label, '二环契约位')
assert.ok(pact.sheet.spells.some((s) => s.name === '光导箭' && s.note === '子职'))
const sorcerer = levelUp(base('术士'))
const conversion = rules.recoveryActions(sorcerer, pools(sorcerer)).find((a) => a.changes.extra1)
assert.deepEqual(conversion.changes, { sorcery: 0, extra1: 1 })
sorcerer.sheet.resourceValues = conversion.changes
assert.equal(recover(pools(sorcerer), '长休').extra1, 0)
const wizard = base('法师')
wizard.sheet.resourceValues = { slot1: 0 }
assert.deepEqual(rules.recoverSlots(pools(wizard), 'arcane', { slot1: 1 }, 1), { arcane: 0, slot1: 1 })
assert.equal(rules.recoverSlots(pools(wizard), 'arcane', { slot1: 2 }, 1), null)
pact.sheet.resourceValues = { pact: 0 }
assert.deepEqual(rules.recoveryActions(pact, pools(pact))[0].changes, { cunning: 0, pact: 1 })
assert.equal(recover(pools(pact), '短休').pact, 2)
const fourth = levelUp(fighter, '战斗大师', { 专长: ['属性值提升'], 第一点: ['体质'], 第二点: ['体质'] })
assert.equal(fourth.sheet.combat.hitPoints - fighter.sheet.combat.hitPoints, 15)
const touched = levelUp(fighter, '战斗大师', { 专长: ['妖精触碰'] })
assert.equal(pools(touched).filter((x) => x.key.startsWith('妖精触碰')).length, 2)
console.log(paths, 'subclass paths to level 20 passed')
