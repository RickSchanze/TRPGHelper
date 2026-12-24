// Run from repo root with node tests/dnd5r.cjs after installing frontend dependencies.
const assert = require('node:assert/strict')
const { buildSync } = require('../frontend/node_modules/esbuild')
const compiled = {}
const bundle = buildSync({
  stdin: {
    contents: [
      'rules',
      'growth',
      'advancement',
      'loadout',
      'attacks',
      'spellAttacks',
      '../utils/attackContext',
      '../utils/checkPlan',
      '../utils/sheetNumbers',
      '../utils/classicSpellReference',
      '../utils/spellCasting',
      '../utils/spellOrder',
      '../utils/spellLedger',
      '../utils/editionNotes',
      '../utils/classicLoadout',
      '../utils/combatRoll',
      'combat',
      'guidance',
      'guide',
      'detailLayout',
      'portraits',
      'recovery',
      'multiclass',
      'books',
      'companions',
      'triggers',
      'featRules',
    ]
      .map((name) => "export * from './" + name + "'")
      .join('\n') + "\nexport * as coc from '../coc7/checks'",
    resolveDir: require('node:path').resolve(__dirname, '../frontend/src/dnd5r'),
  },
  bundle: true,
  define: { 'import.meta.env.MODE': '"test"', 'import.meta.env.VITE_API_BASE': '""' },
  format: 'cjs',
  write: false,
})
new Function('module', bundle.outputFiles[0].text)(compiled)
const rules = compiled.exports
const { build, newHero, classes, backgrounds, races, keys, methods, resetScores } = rules
{
  for (const spell of rules.spellList) {
    const info = rules.guide(spell.name, '法术')
    assert.doesNotMatch(info.summary + '\n' + info.content, /5E|对照/, spell.name)
    const cost = info.content.split('\n').find(line => line.startsWith('资源　'))
    const rank = '零一二三四五六七八九'[spell.level]
    const required = !spell.level ? '戏法不消耗法术位' : '1 个' + rank + '环' + (spell.level < 9 ? '或更高环' : '') + '法术位'
    assert.ok(cost.includes(required), spell.name + ' ' + cost)
    for (const revised of [false, true]) {
      assert.doesNotMatch(rules.editionNote(spell.name, revised), /5[ER]|对照/, spell.name)
    }
  }
  assert.match(rules.editionNote('颤栗之触', false), /远程.*1d8/)
  assert.match(rules.editionNote('颤栗之触', true), /近战.*1d10/)
  assert.doesNotMatch(rules.guide('疗伤术', '法术').content, /1d8/)
  assert.match(rules.guide('疗伤术', '法术').content, /2d8/)
}
{
  const cantrip = { name: '火焰箭', level: 0 }
  const low = { name: '侦测魔法', level: 1 }
  const high = { name: '流星爆', level: 9 }
  const book = { name: '冰刃', level: 1 }
  const rows = [cantrip, low, high, book, { ...low, note: '专长' }]
  const groups = rules.groupSpells(rows)
  assert.deepEqual(groups.map(g => g.level), [9, 1, 0])
  assert.deepEqual(groups[1].spells, [book, low, rows[4]])
  assert.deepEqual(rules.sortedSpellNames(rows.map(x => x.name), rows), ['流星爆', '冰刃', '侦测魔法', '侦测魔法', '火焰箭'])
  assert.deepEqual(rules.spellRanks(9, true), [9, 8, 7, 6, 5, 4, 3, 2, 1, 0])
  const options = ['控火术', '火焰箭', '吸收元素', '银光锐语', '侦测魔法', '地缚', '流星爆', '地颤'].map(name => ({ name }))
  const sections = rules.grouped('法术', options, ['地缚', '流星爆'])
  assert.deepEqual(sections.map(s => [s.id, s.items.map(item => item.name), s.selected]), [
    ['', ['流星爆', '侦测魔法', '火焰箭'], 1],
    ['XGE', ['地缚', '地颤', '吸收元素', '控火术'], 1],
    ['SCC', ['银光锐语'], 0],
  ])
  assert.equal(options[0].name, '控火术')
  assert.deepEqual(rows.map(x => x.level), [0, 1, 9, 1, 1])
  const terms = [
    { key: '火焰箭', content: '戏法｜塑能｜1 个动作' },
    { key: '火焰', content: '伤害类型' },
    { key: '冰刃', content: '5E · XGE · 1 环 · 咒法' },
    { key: '流星爆', content: '9 环｜塑能｜1 个动作' },
  ]
  assert.deepEqual(rules.orderClassicTerms(terms).map(t => t.key), ['流星爆', '火焰', '冰刃', '火焰箭'])
  const picks = ['职业戏法', '职业技能', '准备法术', '抄录法术'].map((title, i) =>
    ({ title, options: [['火焰箭'], ['运动'], ['侦测魔法'], ['流星爆']][i], selected: [] }))
  assert.deepEqual(rules.orderedSpellGroups(picks).map(g => g.title), ['抄录法术', '职业技能', '准备法术', '职业戏法'])
  const names = rules.spellList.map(s => s.name).reverse().sort(rules.compareSpellNames)
  assert.deepEqual(names, [...rules.spellList].sort(rules.compareSpells).map(s => s.name))
}
const images = new Set()
for (const [kind, names] of Object.entries({
  职业: classes.map((c) => c.name),
  子职: Object.values(rules.careers).flatMap((c) => Object.keys(c.paths)),
  背景: backgrounds.map((b) => b.name),
  物种: races.map((r) => r.name),
  法术: rules.spellList.map((s) => s.name),
})) {
  for (const name of names) {
    const item = rules.guide(name, kind)
    assert(item?.brief && item.key === '5R/' + kind + '/' + name, kind + name)
    if (kind === '职业' || kind === '子职') {
      assert(item.imageUrl && require('node:fs').existsSync('frontend/src' + item.imageUrl), name + ' ' + item.imageUrl)
      assert(!images.has(item.imageUrl), name)
      images.add(item.imageUrl)
    }
  }
}
assert.equal(images.size, 145)
const descriptions = require('../frontend/src/dnd5r/ruleDescriptions.json')
const featureKeys = new Set()
for (const [job, career] of Object.entries(rules.careers)) {
  const owners = [[job, career.features], ...Object.entries(career.paths).map(([name, path]) => [name, path.levels])]
  for (const [owner, levels] of owners) {
    const page = rules.guide(owner, owner === job ? '职业' : '子职')
    const links = new Set(rules.segments(page.content, owner).map((p) => p.item?.key))
    for (const name of Object.values(levels).flat()) {
      const key = owner + '/' + name
      const item = rules.guide(name, '特性/' + owner)
      assert(item && links.has(item.key), key)
      assert(descriptions.特性[key] && item.content.includes(descriptions.特性[key]), key)
      assert.equal(rules.segments(name, '', [owner])[0].item?.key, item.key, key)
      featureKeys.add(key)
    }
  }
}
assert.match(rules.guide('施法', '特性/法师').content, /法术书/)
assert.match(rules.guide('施法', '特性/牧师').content, /圣徽/)
assert.deepEqual(rules.gearNames.filter(name => !rules.guide(name, '装备')?.content), [])
assert.equal(rules.guide('+1 长剑', '装备').key, rules.guide('长剑', '装备').key)
assert.equal(rules.spellList.filter(s => !rules.guide(s.name, '法术')?.content).length, 0)
assert.match(rules.guide('无甲防御', '特性/野蛮人').content, /体质调整值/)
assert.match(rules.guide('无甲防御', '特性/武僧').content, /感知调整值/)
assert.match(rules.guide('卓越战技', '特性/战斗大师').content, /四个d8卓越骰[\s\S]*豁免DC/)
assert.match(rules.guide('强力施法', '受祝击').content, /牧师戏法/)
assert.match(rules.guide('强力施法', '元素之怒').content, /德鲁伊戏法/)
const oathGains = rules.segments('引导神力、引导神力、征服威压', '', ['圣武士', '征服之誓'])
assert.deepEqual(oathGains.filter((p) => p.item).map((p) => p.item.key), [
  '5R/特性/圣武士/引导神力', '5R/特性/征服之誓/引导神力', '5R/特性/征服之誓/征服威压',
])
assert.match(oathGains[2].item.content, /征服威压[\s\S]*感知豁免/)
assert.match(rules.guide('龙裔', '物种').content, /龙族飞翼[\s\S]*飞行速度/)
for (const [key, body] of Object.entries(descriptions.物种特性)) {
  const [owner, trait] = key.split('/')
  const item = rules.guide(trait, '物种特性/' + owner)
  const content = rules.guide(owner, '物种').content
  assert(item?.content.includes(body) && content.includes(body), key)
  assert(rules.segments(content, owner).some((p) => p.item?.key === item.key), key)
}
for (const kind of ['专长', '新增方案', '选择', '精通属性', '武器', '背景']) {
  for (const [name, body] of Object.entries(descriptions[kind]))
    assert(rules.guide(name, kind)?.content.includes(body), kind + '/' + name)
}
for (const source of [...classes, ...backgrounds])
  for (const [name] of source.kits.flat()) assert(rules.guide(name, '装备')?.content, name)
console.log(featureKeys.size, 'class and subclass features checked')
const lineageStories = new Set()
for (const race of races) {
  assert.match(rules.guide(race.name, '物种').brief, /。/, race.name)
  for (const trait of race.traits) {
    const info = rules.guide(trait, '物种特性/' + race.name)
    assert(info?.brief && rules.guide(race.name, '物种').content.includes(info.content), race.name + '/' + trait)
  }
  const group = build({ ...newHero(), species: race.name }).groups.find(g => g.title === '血系与传承')
  for (const name of group?.options || []) {
    const info = rules.guide(name, '血系')
    assert.equal(info?.key, '5R/血系/' + name)
    assert.match(info.brief, /。/, name)
    assert(info.meta && info.content.includes(info.meta) && info.content.includes('扮演灵感'), name)
    if (race.name === '龙裔') assert.match(info.meta, /(.+)吐息 · \1伤害抗性/, name)
    assert(!lineageStories.has(info.brief), name)
    lineageStories.add(info.brief)
  }
}
assert.equal(lineageStories.size, 24)
for (const bg of backgrounds) {
  const info = rules.guide(bg.name, '背景')
  assert.match(info.brief, /。/, bg.name)
  assert(info.content.includes(bg.skills.join('、')) && info.content.includes(bg.tool), bg.name)
  const feat = rules.guide(bg.feat, '专长')
  assert(feat?.brief.includes('。') && info.content.includes(feat.brief), bg.feat)
}
const startingSpells = rules.spellList.filter(s => s.level <= 1)
for (const { name } of startingSpells) {
  const spell = rules.guide(name, '法术')
  assert.match(spell.brief, /。/, name)
  assert(spell.meta.includes(require('../frontend/src/dnd5r/guideData.json').details[name][0]), name)
}
const effects = new Set()
assert.equal(rules.spellList.filter((s) => rules.isRitual(s.name)).length, 37)
assert.equal(rules.firstLevelRituals.length, 12)
assert(rules.firstLevelRituals.includes('典礼术'))
const tome = build({ ...newHero(), job: '魔契师', picks: { 魔能祈唤: ['书之魔契'] } })
assert.deepEqual(tome.groups.find((g) => g.title === '契约仪式').options, rules.firstLevelRituals)
for (const { name } of rules.spellList) {
  const { key, content } = rules.guide(name, '法术')
  assert.doesNotMatch(content, /\{@|undefined|null|\[object Object\]/, name)
  const [facts, heading] = rules.detailLayout(content, key)
  assert.equal(facts.type, 'facts', name)
  for (const label of ['类型', '资源', '施法距离', '持续时间', '施法成分'])
    assert(facts.rows.some((r) => r.label === label && r.value), name + '/' + label)
  assert.deepEqual(heading, { type: 'heading', text: '效果' }, name)
  assert.equal(facts.rows.some((r) => r.label === '仪式施法' && /10 分钟.*不消耗法术位.*不能升环/.test(r.value)),
    rules.isRitual(name), name)
  const effect = content.split('【效果】\n')[1]?.split('\n\n')[0]
  assert(effect && !effects.has(effect), name)
  effects.add(effect)
}
assert.match(rules.guide('剑刃防护', '法术').content, /资源　1 动作、专注/)
assert.match(rules.guide('托梦术', '法术').content, /施法距离　特殊/)
assert.match(rules.guide('酸液飞溅', '职业戏法').content, /1d6点强酸伤害[\s\S]*戏法强化.*4d6/)
assert.match(rules.guide('火球术', '法术书').content, /8d6点火焰伤害[\s\S]*升环施法.*1d6/)
assert.match(rules.guide('神莓术', '已准备').content, /10 颗浆果[\s\S]*恢复 1生命值/)
assert.match(rules.guide('至圣斩', '法术').content, /触发条件.*命中[\s\S]*2d8点光耀伤害/)
assert.match(rules.guide('困惑术', '法术').content, /1d10 ｜ 轮次的行为/)
assert.match(rules.guide('幸运', '特性').brief, /重掷/)
assert.match(rules.guide('幸运', '人类起源专长').brief, /幸运点/)
assert.match(rules.guide('龙族术法', '狗头人遗赠').brief, /戏法/)
const audited = new Set()
function checkChoices(groups) {
  for (const g of groups) {
    if (g.step === 'revisedGear') continue
    for (const name of g.options) {
      const key = g.title + '/' + name
      if (audited.has(key)) continue
      const info = rules.guide(name, g.title)
      assert(info?.brief && info.brief !== '查看选取条件', key)
      audited.add(key)
    }
  }
}
assert.equal(rules.masteryWeapons('战士').length, 38)
assert.ok(rules.masteryWeapons('野蛮人').includes('标枪'))
assert.ok(!rules.masteryWeapons('野蛮人').some(name => rules.weaponFor(name).ranged))
assert.ok(!rules.masteryWeapons('游荡者').includes('巨剑'))
for (const name of rules.masteryWeapons('战士')) assert.equal(rules.guide(name, '武器精通').key, '5R/武器/' + name)
for (const item of require('../frontend/src/dnd5r/progression.json').options)
  assert(rules.guide(item.name)?.brief, item.name)
for (const job of classes) for (const feature of job.features) assert(rules.guide(feature)?.brief, feature)
for (const race of races.slice(0, 10)) for (const feature of race.traits) assert(rules.guide(feature)?.brief, feature)
assert.notEqual(rules.guide('工匠', '专长').key, rules.guide('工匠', '背景').key)
assert.deepEqual(
  rules
    .segments('附赠动作、动作、附赠动作')
    .filter((x) => x.item)
    .map((x) => x.text),
  ['附赠动作', '动作']
)
const stages = ['Class', 'Species', 'Lineage', 'Origin', 'Scores', 'Details', 'Gear'].map(name => ({
  id: '5r-' + name.toLowerCase(),
  kind: 'revised' + name,
  title: name === 'Gear' ? '起始装备' : name,
}))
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
      const restored = build(JSON.parse(JSON.stringify(h)))
      checkChoices(restored.groups)
      const { errors, payload, sheet } = restored
      const pages = rules.creationPages(stages, restored)
      assert.equal(new Set(pages.map(p => p.id)).size, pages.length)
      assert.equal(pages.length, restored.groups.some(g => g.title === '血系与传承') ? 7 : 6)
      assert.ok(pages.every(p => !p.error))
      assert.deepEqual(pages.flatMap(p => p.groups).map(g => g.title).sort(), restored.groups.map(g => g.title).sort())
      assert.equal(pages.at(-1).title, '起始装备')
      assert.deepEqual(errors, Array(7).fill(''), [h.job, h.origin, h.species, errors].join(' '))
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
const wizardPages = rules.creationPages(stages, build({ ...newHero(), job: '法师', species: '精灵', origin: '农民' }))
for (const [id, target] of [
  ['5r-alignment', '5r-origin'],
  ['5r-languages', '5r-origin'],
  ['5r-pick-血系与传承', '5r-lineage'],
  ['5r-pick-法术书', '5r-details'],
  ['5r-gear', '5r-gear'],
]) assert.equal(rules.heroDraftPage(wizardPages, id), target)
const hero = { ...newHero(), job: '战士', origin: '农民', species: '矮人', bonuses: [2, 0, 1, 0, 0, 0] }
assert.equal(build(hero).sheet.combat.hitPoints, 15)
assert.equal(build(hero).stepErrors.revisedScores, '')
hero.origin = '智者'
assert.ok(build(hero).stepErrors.revisedScores)
hero.bonuses = [0, 0, 1, 1, 1, 0]
resetScores(hero, methods[1])
hero.scores.fill(15)
assert.ok(build(hero).stepErrors.revisedScores)
hero.scores = [15, 15, 15, 8, 8, 8]
assert.equal(build(hero).left, 0)
assert.equal(build(hero).stepErrors.revisedScores, '')
resetScores(hero, methods[2])
hero.scores.reverse()
assert.equal(build(hero).stepErrors.revisedScores, '')
hero.scores[0] = 19
assert.ok(build(hero).stepErrors.revisedScores)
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
{
  const counter = { name: '法术反制', level: 3, note: '已准备' }
  assert.match(rules.guide(counter.name, '法术').content, /资源　1 反应、1 个三环或更高环法术位/)
  assert.match(rules.guide(counter.name, '法术').content, /目标保留该法术位.*法术反制的法术位照常消耗/)
  assert.match(rules.expandSpellKeyword({key: counter.name, content:'3 环｜防护'}).content, /1 个三环或更高环法术位/)
  for (const systemCode of ['dnd5r', 'dnd5e']) {
    const card = { ...base('法师'), level: 7, systemCode }
    card.sheet.spells = [counter]
    card.sheet.equipment = []
    const revised = systemCode === 'dnd5r'
    const facts = revised ? undefined : { ...counter, castingTime: '1 次反应', duration: '立即' }
    const rows = rules.payments(card, counter, facts)
    assert.deepEqual(rows.map(p => p.rank), [3, 4])
    for (const row of rows) {
      const plan = rules.planCast(card, counter, facts, row, { combat: true, outside: true, maintain: false })
      assert.equal(plan.error, '')
      assert.deepEqual(plan.changes, { reaction: 0, [row.key]: row.current - 1 })
      assert.match(plan.summary, /法术位.*反应/)
    }
    card.sheet.resourceValues = { [rows[0].key]: 0 }
    const exhausted = rules.planCast(card, counter, facts, rows[0], { combat: true, outside: true, maintain: false })
    assert.match(exhausted.error, /用尽/)
    assert.deepEqual(exhausted.changes, {})
  }
}
{
  const mage = base('法师')
  mage.level = 20
  mage.sheet.equipment = []
  const signature = { name: '法术反制', level: 3, note: '招牌法术' }
  const ritual = { name: '侦测魔法', level: 1, note: '已准备' }
  mage.sheet.spells = [signature, ritual]
  const free = rules.payments(mage, signature).find(p => !p.slot)
  assert.ok(free)
  const cast = rules.planCast(mage, signature, undefined, free, { combat: true, outside: true, maintain: false })
  assert.deepEqual(cast.changes, { reaction: 0, [free.key]: 0 })
  const slow = rules.payments(mage, ritual).find(p => p.ritual)
  assert.ok(slow)
  const plan = rules.planCast(mage, ritual, undefined, slow, { combat: false, outside: false, maintain: false })
  assert.equal(plan.error, '')
  // Casting a ritual ends prior concentration but never spends a slot or turn action.
  assert.deepEqual(plan.changes, { focus: 0, 'cast:dc': 0 })
}
{
  const modern = base('游荡者')
  const { sheet } = modern
  sheet.skills = [{ name: '游说', note: '专精', value: 7 }]
  sheet.attributes.find(a => a.key === 'CHA').value = 16
  sheet.featureChoices.职业技能 = '游说'
  sheet.backgroundFeatureName = '警觉'
  sheet.combat.initiative = rules.abilityMod(sheet, 'DEX') + 2
  const stat = (card, key) => rules.sheetNumbers(card).combat.find(n => n.key === key)
  assert.deepEqual(rules.sheetNumbers(modern).skills[0].sources, ['魅力调整值 +3', '职业熟练 +2', '专精 +2'])
  assert.deepEqual(stat(modern, 'initiative').sources, ['敏捷调整值 +2', '警觉（熟练） +2'])
  sheet.combat.armorClass -= 1
  assert.equal(stat(modern, 'ac').sources.at(-1), '未记录调整 -1')
  const legacy = { ...modern, systemCode: 'dnd5e', level: 5, className: '吟游诗人' }
  sheet.featureChoices = { 'bardExpertise:3': '说服|历史', 'feat:4': JSON.stringify({ id: 'alert', choices: {} }) }
  sheet.skills = [{ name: '说服', note: '魅力熟练', value: 9 }]
  sheet.combat.proficiencyBonus = 3
  sheet.combat.initiative = 8
  const display = rules.sheetNumbers(legacy)
  assert.deepEqual(display.skills[0].sources, ['魅力调整值 +3', '熟练加值 +3', '专精 +3'])
  assert.deepEqual(stat(legacy, 'initiative').sources, ['敏捷调整值 +2', '万事通 +1', '警觉 +5'])
  assert.equal(display.otherSkills.length, 17)
  assert.match(stat(legacy, 'hp').sources.at(-1), /未记录骰值/)
  const cleric = base('牧师')
  const attributes = cleric.sheet.attributes
  Object.assign(attributes.find(a => a.key === 'WIS'), { value: 18, formula: '15 + 2 + 1' })
  Object.assign(cleric.sheet.featureChoices, { '专长属性 · 4级': '感知', '专长 · 4级': '元素掌控',
    圣职: '奇术使', 原初职能: '术师' })
  cleric.sheet.skills = [{ name: '奥秘', value: rules.abilityMod(cleric.sheet,'INT') + 8, note: '职业加值 +8' }]
  const sources = rules.sheetNumbers(cleric)
  assert.deepEqual(sources.attributes.find(a => a.label === '感知').sources, ['初始 15', '背景「农民」 +2', '牧师 4级 · 专长「元素掌控」 +1'])
  assert.deepEqual(sources.skills[0].sources.slice(1), ['奇术使（感知） +4', '术师（感知） +4'])
}
{
  const card = base('战士')
  card.level = 4
  card.sheet.backgroundName = '罪犯'
  const dex = card.sheet.attributes.find(a => a.key === 'DEX')
  const details = () => rules.sheetNumbers(card).attributes.find(a => a.label === '敏捷').sources
  dex.value = 17
  Object.assign(card.sheet.featureChoices, { '专长 · 4级': '强健身心', '专长属性 · 4级': '敏捷' })
  for (const formula of ['14 + 2 + 1', '14 +2 +1', '14+2+1', '+2 +1', '初始 14 + 2 + 1', '14 ＋2 ＋1']) {
    dex.formula = formula
    const rows = details()
    assert.match(rows[0], /^初始.* 14$/)
    assert.deepEqual(rows.slice(1), ['背景「罪犯」 +2', '战士 4级 · 专长「强健身心」 +1'], formula)
  }
  dex.formula = '14 +2 +1'
  card.subclassName = '勇士'
  const upgraded = levelUp(levelUp(card), '勇士', { 专长: ['属性值提升'], 第一点: ['敏捷'], 第二点: ['体质'] })
  const upgradedDex = rules.sheetNumbers(upgraded).attributes.find(a => a.label === '敏捷')
  assert.equal(upgradedDex.display, '18')
  assert.deepEqual(upgradedDex.sources, ['初始 14', '背景「罪犯」 +2', '战士 4级 · 专长「强健身心」 +1', '战士 6级 · 属性值提升（第一点） +1'])
  dex.formula = '16 + 0 + 1'
  assert.deepEqual(details(), ['初始 16', '战士 4级 · 专长「强健身心」 +1'])
  card.sheet.featureChoices = { '专长 · 游荡者 4级': '属性值提升', '第一点 · 游荡者 4级': '敏捷', '第二点 · 游荡者 4级': '敏捷' }
  dex.formula = '13 + 2 + 1 + 1'
  assert.deepEqual(details().slice(2), ['游荡者 4级 · 属性值提升（第一点） +1', '游荡者 4级 · 属性值提升（第二点） +1'])
  card.systemCode = 'dnd5e'
  card.raceName = '精灵'
  card.sheet.featureChoices = { 'feat:4': JSON.stringify({ id: 'athlete', choices: { ability: ['DEX'] } }) }
  dex.formula = '初始 14 + 精灵 +2 +2 + 运动员 +1'
  assert.deepEqual(details(), ['初始 14', '种族「精灵」 +2', '战士 4级 · 专长「运动员」 +1'])
}
{
  const combat = { combat: true, outside: false, maintain: true }
  const spell = { name: '灵体武器', level: 2, note: '已准备' }
  const old = { ...spell, castingTime: '1 个附赠动作', duration: '1 分钟', concentration: false }
  const modern = base('牧师')
  modern.level = 5
  modern.systemCode = 'dnd5r'
  modern.sheet.spells = [spell]
  modern.sheet.equipment = []
  const classic = structuredClone(modern)
  classic.systemCode = 'dnd5e'
  const focus = { focus: 1, 'fx:c:1:祝福术': 6 }
  const run = (c, s, data, key) => {
    const pay = rules.payments(c, s, data).find(p => p.key === key)
    assert.ok(pay, key)
    return rules.planCast(c, s, data, pay, combat)
  }
  modern.sheet.resourceValues = { ...focus }
  const apply = (c, changes) => Object.assign(c.sheet.resourceValues, changes)
  const cast = run(modern, spell, undefined, 'slot2')
  assert.equal(cast.error, '')
  assert.equal(cast.changes.bonus, 0)
  assert.equal(cast.changes.slot2, 2)
  assert.equal(cast.changes['fx:c:1:祝福术'], 0)
  assert.equal(cast.changes['fx:c:2:灵体武器'], 10)
  apply(modern, cast.changes)
  assert.match(run(modern, spell, undefined, 'slot2').error, /一个法术位/)
  assert.equal(rules.followUp(modern, rules.activeEffects(modern)[0]).available, false)
  apply(modern, rules.advanceTime(modern, '回合'))
  assert.equal(modern.sheet.resourceValues['cast:slot'], 0)
  assert.equal(rules.activeEffects(modern)[0].rounds, 9)
  assert.equal(rules.breakFocus(modern)['fx:c:2:灵体武器'], 0)
  classic.sheet.resourceValues = { ...focus }
  const other = run(classic, spell, old, 'spell-slots:2')
  assert.equal(other.error, '')
  assert.equal(other.changes['bonus-action'], 0)
  assert.equal(other.changes['fx:t:2:灵体武器'], 10)
  apply(classic, other.changes)
  assert.equal(rules.currentFocus(classic), '祝福术')
  const heal = { name: '疗伤术', level: 1 }
  assert.match(run(classic, heal, { ...heal, castingTime: '1 动作', duration: '立即' }, 'spell-slots:1').error, /戏法/)
  apply(classic, rules.classicRest(classic, '回合'))
  assert.equal(classic.sheet.resourceValues['bonus-action'], 1)
  assert.equal(classic.sheet.resourceValues['spell-slots:2'], 2)
  assert.equal(rules.classicRest(classic, '长休')['spell-slots:2'], 3)
  assert.equal(rules.concentrationDC(modern, 80), 30)
  assert.equal(rules.concentrationDC(classic, 80), 40)
  assert.equal(rules.durationRounds('脆弱诅咒', '', 2, true), 2400)
  assert.equal(rules.durationRounds('脆弱诅咒', '', 2, false), 600)
  const star = { name: '众星冠冕', key: 'fx:t:7:众星冠冕' }
  apply(modern, { 'cast:stars': 1, [star.key]: 90, bonus: 1 })
  assert.deepEqual(rules.followUp(modern, star).changes, { bonus: 0, 'cast:stars': 0, [star.key]: 0 })
  const wizard = base('法师')
  wizard.level = 17
  wizard.sheet.spells = [{ name: '灾厄之刃', level: 9, note: '已准备' }]
  const attack = rules.attackPlan(wizard, '法师', { spellName: '灾厄之刃', rank: 9 })
  assert.equal(attack.criticalFrom, 18)
  assert.equal(attack.damage(true), '20d6')
  assert.equal(rules.spellStrike('毕格比之手', 17, 7).expression, '9d8')
}
{
  assert.match(rules.guide('巫咒战士', '特性/咒剑宗主').summary, /珊娜萨/)
  const ceremony = { name: '典礼术', source: 'XGE', level: 1 }
  assert.match(rules.classicSpellReference(ceremony).content, /译者/)
  assert.equal(rules.classicSpellReference({ ...ceremony, source: 'XPHB' }), undefined)
  assert.equal(rules.classicSpellReference({ ...ceremony, level: 2 }), undefined)
  assert.equal(rules.classicSpellReference({ name: '冰刃', level: 1, source: 'XGE' }), undefined)
  const fury = { key: '自然之怒（法术）', content: '5E · XGE · 5 环 · 塑能' }
  assert.match(rules.expandSpellKeyword(fury).content, /4d6/)
  assert.equal(rules.expandSpellKeyword({key:'自然之怒',content:'引导神力'}).content, '引导神力')
  assert.equal(rules.expandSpellKeyword({key:'灾厄之刃',content:'5E · TCE · 9 环 · 咒法'}).content,'5E · TCE · 9 环 · 咒法')
  assert.match(descriptions.特性['勇士/精通重击'], /徒手打击/)
  for (const [key, text] of Object.entries(descriptions.特性)) {
    assert.doesNotMatch(text, /等级 ｜ [^\n]+\n\d+(?:环|th|nd|rd|st) ｜ /, key)
  }
  for (const [name, formula] of Object.entries(rules.spellAttacks)) {
    assert.equal(rules.spellList.find(s => s.name === name)?.level, formula.rank, name)
  }
  const card = base('术士')
  card.level = 5
  card.sheet.spells = [{ name: '火焰箭', level: 0, note: '职业' }]
  const attack = rules.attackPlan(card, '术士', { spellName: '火焰箭', innate: true })
  assert.equal(attack.mode, 'advantage')
  assert.equal(attack.dc, rules.attackPlan(card, '术士').dc + 1)
  assert.equal(attack.damage(true), '4d10')
  assert.equal(rules.spellStrike('灼热射线', 5, 3).beams, 4)
  assert.equal(rules.spellStrike('冰刃', 5, 3).expression, '1d10')
  assert.match(rules.spellStrike('冰刃', 5, 3).note, /4d6/)
  assert.equal(rules.spellStrike('魔能爆', 17).beams, 4)
  assert.equal(rules.targetAC('13', 2), '18')
  assert.equal(rules.targetAC('13', 2, true), '13')
  assert.deepEqual([0, 1, 2, 3, 4].map(def => rules.finalDamage(7, def)), [7, 3, 14, 0, 6])
  assert.equal(rules.classicDamage('4d6+3', 17, '半兽人', '野蛮人', true, true, false), '8d6+3')
  assert.equal(rules.classicDamage('2d6+3', 5, '人类', '游荡者', true, true, true), '2d6+3+6d6')
  const wizard = base('法师')
  wizard.level = 5
  wizard.systemCode = 'dnd5e'
  const whip = rules.spellCasting(wizard, { name: '塔莎心灵鞭', level: 2, note: '已准备' }, undefined, 3)
  assert.equal(whip.dice.expression, '3d6')
  assert.match(whip.dice.per, /2 名/)
  wizard.level = 17
  const acid = rules.spellCasting(wizard, { name: '浓酸球', level: 4 }, undefined, 6)
  assert.equal(acid.dice.expression, '14d4')
  const blade = rules.spellCasting(wizard, { name: '灾厄之刃', level: 9 })
  assert.equal(rules.spellCasting(wizard, { name:'毕格比之手', level:5 }, undefined, 7).dice.expression, '8d8')
  assert.equal(blade.rule.criticalFrom, 18)
  assert.equal(blade.rule.criticalDice, 12)
  const undead = rules.spellCasting(wizard, { name: '负能量洪流', level: 5 }, undefined, 5, false, false, true)
  assert.equal(undead.rule.save, undefined)
  assert.equal(undead.dice.type, '临时生命值')
  const rogue = base('游荡者')
  const row = { key: 'skill-欺瞒', label: '欺瞒', bonus: 4, sources: ['专精'] }
  const dice = { total: 7, detail: '3+4', terms: [{ keptRolls: [3] }] }
  const check = () => rules.checkPlan(rogue, row, 'normal', ['floor']).apply(dice).total
  rogue.level = 7
  assert.equal(check(), 14)
  row.sources = ['未熟练']
  assert.equal(check(), 7)
  row.sources = ['魅力熟练']
  rogue.systemCode = 'dnd5e'
  assert.equal(check(), 7)
  rogue.level = 11
  assert.equal(check(), 14)
  const paladin = base('圣武士')
  paladin.level = 6
  paladin.sheet.attributes.find(a => a.key === 'CHA').value = 16
  const save = { key: 'save-CON', label: '体质豁免', bonus: 2, sources: [] }
  const aura = rules.checkPlan(paladin, save, 'normal', ['aura', 'die'])
  assert.equal(aura.expression, '1d20+1d4+5')
  assert.equal(rules.checkPlan(paladin, save, 'normal', []).bonus, 2)
  const barbarian = base('野蛮人')
  barbarian.level = 18
  barbarian.sheet.equipment = []
  barbarian.sheet.attributes.find(a => a.key === 'STR').value = 20
  const might = rules.checkPlan(barbarian, { ...row, label: '察觉', key: 'skill-察觉' }, 'disadvantage', ['rage', 'might'])
  assert.equal(might.rollMode.key, 'normal')
  assert.equal(might.apply(dice).total, 20)
}
{
  const { percentile, success, meleeHit, weaponDamage, shooting } = rules.coc
  assert.equal(percentile(100, [1, 9], 2).total, 10)
  assert.equal(percentile(10, [10], -1).total, 100)
  assert.equal(success(49, 96), 0)
  assert.equal(success(50, 96), 1)
  assert.equal(success(50, 10), 4)
  assert.equal(success(50, 1), 5)
  assert.equal(meleeHit(3, 1, 3), false)
  assert.equal(meleeHit(3, 2, 3), true)
  assert.equal(meleeHit(3, 3, 3), false)
  assert.equal(weaponDamage(3, '+1D4', true, false), '8+1d4')
  assert.equal(weaponDamage(4, '+1D4', false, false), '1d10')
  assert.equal(weaponDamage(6, '0', false, true), '4d6')
  const shot = shooting(55, 11, true, true, false, 0)
  assert.equal(shot.mode, 0)
  assert.equal(shot.order, 105)
}
{
  const card = base('战士')
  assert.ok(!Object.keys(card.sheet.featureChoices).some(k => k.startsWith('5r:')))
  card.raceName = '人类'
  const s = card.sheet
  const set = (k, n) => { s.attributes.find(a => a.key === k).value = n }
  set('STR', 12)
  set('DEX', 16)
  s.equipment = rules.gearNames.map(name => ({ name, quantity: 1 }))
  s.featureChoices = { 战斗风格: '防御', 武器精通: '巨剑、长弓' }
  let gear = { 主手: '长剑', 副手: '盾牌', 护甲: '链甲' }
  const wear = () => rules.recordGear(s, gear)
  wear()
  const def = () => rules.defense(s, rules.tracks(card))
  assert.equal(def().ac, 19)
  assert.equal(def().speed, -10)
  assert.equal(rules.attackPlan(card, '主手').methods.includes('双手近战'), false)
  gear = rules.equip(gear, '主手', '巨剑')
  assert.equal(gear.副手, '')
  gear = rules.equip(gear, '护甲', '')
  wear()
  assert.equal(def().ac, 13)
  assert.equal(def().speed, 0)
  const sword = rules.attackPlan(card, '主手')
  assert.equal(sword.attackBonus, 3)
  assert.equal(sword.mode, 'disadvantage')
  assert.equal(sword.mastery, '擦掠')
  assert.equal(sword.damage(true), '4d6+1')
  assert.equal(rules.attackPlan(card, '主手', { mode: 'advantage' }).mode, 'normal')
  gear = rules.equip(gear, '主手', '长弓')
  wear()
  s.featureChoices.战斗风格 = '箭术'
  assert.equal(rules.attackPlan(card, '主手').attackBonus, 7)
  assert.equal(rules.attackPlan(card, '主手', { distance: 160 }).mode, 'disadvantage')
  assert.ok(rules.attackPlan(card, '主手', { distance: 601 }).blocked)
  s.resourceValues = { exhaustion: 1 }
  assert.equal(rules.attackPlan(card, '主手').attackBonus, 5)
  s.resourceValues = {}
  gear = rules.equip(gear, '副手', '匕首')
  assert.equal(gear.主手, '')
  gear = rules.equip(gear, '主手', '短剑')
  wear()
  assert.equal(rules.attackPlan(card, '副手', { extra: true }).damage(false), '1d4')
  s.featureChoices.战斗风格 = '双武器战斗'
  assert.equal(rules.attackPlan(card, '副手', { extra: true }).damage(false), '1d4+3')
  s.featureChoices.战斗风格 = '投掷武器战斗'
  assert.equal(rules.attackPlan(card, '副手', { method: '投掷' }).damage(false), '1d4+5')
  const wizard = base('法师')
  assert.ok(rules.attackPlan(wizard, '法师').dc >= 8)
  assert.equal(rules.trainedWith(wizard.sheet.proficiencies.weapons, rules.weaponFor('长剑')), false)
  assert.equal(rules.trainedWith(['灵巧或轻型军用'], rules.weaponFor('刺剑')), true)
  assert.equal(rules.defense(s, [{ name: '术士', level: 3, sub: '龙族术法' }]).ac, 13 + Math.max(0, rules.abilityMod(s, 'CHA')))
  const monk = base('武僧')
  const monkDefense = shield => rules.defense(monk.sheet, [{ name: '武僧', level: 6 }], '人类', { 主手: '', 副手: shield, 护甲: '' })
  assert.equal(monkDefense('').speed, 15)
  assert.equal(monkDefense('盾牌').speed, 0)
  assert.equal(monkDefense('盾牌').ac, 10 + rules.abilityMod(monk.sheet, 'DEX'))
  assert.ok(monkDefense('盾牌').warnings.some(w => w.includes('训练')))
  assert.equal(rules.loadout({ ...s, featureChoices: { '5r:gear': '1' } }).副手, '')
  for (const name of rules.masteryWeapons('战士')) assert.ok(rules.weaponFor(name)?.damage, name)
  const items = [{ name: '链甲', quantity: 1, note: '重甲' }, { name: '盾', quantity: 1, note: '木盾 · AC +2' }]
  assert.equal(rules.classicDefense(card, items).ac, 18)
  const removed = rules.changeSlot(items, 0, '')
  assert.equal(rules.classicDefense(card, removed).ac, 15)
  assert.equal(rules.classicDefense(card, rules.changeSlot(removed, 0, '护甲')).ac, 18)
  assert.equal(rules.attackOutcome({ terms: [{ keptRolls: [19] }], total: 19 }, '25', 19).critical, true)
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
      const stats = rules.sheetNumbers(next)
      for (const row of [...stats.combat, ...stats.attributes, ...stats.skills, ...stats.otherSkills, ...stats.saves]) {
        const context = [job.name, path, level, row.label, row.sources.join(' / ')].join(' ')
        assert.ok(row.sources.length && row.sources.every(s => !s.includes('未记录')), context)
        const sum = row.sources.reduce((n, line) => n + Number(line.split(' ').at(-1)), 0)
        assert.equal(sum, Number(row.display), context)
      }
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
  checkChoices(build(h).groups)
}
console.log(lineageStories.size, 'lineages,', startingSpells.length, 'starting spells,', audited.size, 'group choices checked')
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
{
  const third = levelUp(sorcerer, '龙族术法')
  const picks = { 专长: ['元素掌控'] }
  const pending = advance(third, picks)
  assert.deepEqual(pending.missing.find(g => g.title === '专长属性').options, ['智力', '感知', '魅力'])
  assert.deepEqual(pending.missing.find(g => g.title === '能量掌控').options, ['强酸', '寒冷', '火焰', '闪电', '雷鸣'])
  const fourth = levelUp(third, undefined, { ...picks, 专长属性: ['感知'], 能量掌控: ['雷鸣'] })
  const wisdom = card => card.sheet.attributes.find(a => a.key === 'WIS').value
  assert.equal(wisdom(fourth), wisdom(third) + 1)
  const sheet = rules.advancement(fourth)
  assert.deepEqual(sheet.feats[0].details, ['感知 +1', '能量掌控 · 雷鸣'])
  assert.equal(sheet.paths[0].sub, '龙族术法')
  assert.deepEqual(sheet.paths[0].features, careers.术士.paths.龙族术法.levels[3])
  const capped = structuredClone(third)
  capped.sheet.attributes.find(a => a.key === 'WIS').value = 20
  const atLimit = levelUp(capped, undefined, { ...picks, 专长属性: ['感知'], 能量掌控: ['火焰'] })
  assert.equal(wisdom(atLimit), 20)
  assert.deepEqual(rules.advancement(atLimit).feats[0].details, ['感知（已达上限）', '能量掌控 · 火焰'])
  const seventh = levelUp(levelUp(levelUp(fourth)))
  const repeated = advance(seventh, { ...picks, 能量掌控: ['雷鸣'] })
  assert.deepEqual(repeated.missing.find(g => g.title === '能量掌控').options, ['强酸', '寒冷', '火焰', '闪电'])
}
{
  const start = base('术士')
  const picks = { 替换旧法术: ['燃烧之手'], 替换旧戏法: ['酸液飞溅'] }
  const pending = advance(start, picks)
  assert(pending.missing.some((g) => g.title === '换入法术'))
  assert(pending.missing.some((g) => g.title === '换入戏法'))
  assert.equal(pending.groups.find((g) => g.title === '新增法术').count, 2)
  const candidates = pending.groups.find((g) => g.title === '换入法术').options
  assert(!candidates.includes('燃烧之手') && !candidates.includes('火球术') && !candidates.includes('祝福术'))
  const changed = levelUp(start, undefined, { ...picks, 换入法术: ['侦测魔法'], 换入戏法: ['火焰箭'] })
  assert.equal(changed.sheet.spells.filter((s) => s.note === '已准备').length, 4)
  assert.equal(changed.sheet.spells.filter((s) => s.note === '职业').length, 4)
  for (const name of ['燃烧之手', '酸液飞溅']) {
    assert(!changed.sheet.spells.some((s) => s.name === name))
    assert(sorcerer.sheet.spells.some((s) => s.name === name))
  }
  for (const name of ['侦测魔法', '火焰箭']) assert(changed.sheet.spells.some((s) => s.name === name))
  const third = advance(changed, { 子职: ['龙族术法'], 替换旧法术: ['侦测魔法'] })
  const incoming = third.groups.find((g) => g.title === '换入法术').options
  assert(incoming.includes('迷踪步') && !incoming.includes('龙息术'))
  const mixed = levelUp(qualify('法师'), undefined, {}, '术士')
  const updated = levelUp(mixed, undefined, { 替换旧法术: ['燃烧之手'], 换入法术: ['侦测魔法'] }, '术士')
  assert.deepEqual(rules.partition(updated, '法师').own, rules.partition(mixed, '法师').own)
  assert(updated.sheet.spells.some((s) => s.note === '术士 · 已准备' && s.name === '侦测魔法'))
}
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

// Optional content must preserve alternative prerequisites and the actual source of a feat.
const check = (name, owned = [], caster = false, martial = false, level = 4, campaign = '') =>
  rules.prerequisite(
    rules.books.feats.find((f) => f.name === name),
    owned,
    level,
    campaign,
    caster,
    martial
  )
assert.ok(check('咒火专家'))
assert.equal(check('咒火专家', [], true), '')
assert.equal(check('咒火专家', ['咒火火花']), '')
assert.equal(check('紫龙指挥官', [], false, true), '')
assert.equal(check('魔法行家', ['魔法学徒·法师']), '')
assert.ok(check('强效龙纹'))
assert.equal(check('强效龙纹', ['医疗龙纹']), '')
assert.ok(check('哨戒龙纹', ['医疗龙纹'], false, false, 4, '艾伯伦'))
assert.ok(check('西伯瑞斯之恩惠', [], true, false, 19))
assert.equal(check('西伯瑞斯之恩惠', [], true, false, 19, '艾伯伦'), '')
for (const feat of rules.books.feats) {
  const choices = {},
    spells = []
  rules.featSpells([feat.name, '魔法学徒·法师'], 20, 9, choices, spells, (title, options, count) => {
    assert.ok(options.length >= count, title)
    return options.slice(0, count)
  })
  assert.ok(!feat.spells.length || spells.length, feat.name)
}
function fromBook(origin, job = '战士') {
  const bg = backgrounds.find((x) => x.name === origin)
  const h = {
    ...newHero(),
    job,
    origin,
    species: '矮人',
    name: '测试',
    bonuses: keys.map((k) => Number(bg.abilities.includes(k))),
  }
  for (let n = 0; n < 10; n++) {
    const model = build(h)
    if (!model.errors.some(Boolean)) return model.payload
    for (const g of model.groups) h.picks[g.title] = g.options.slice(0, g.count)
  }
  throw Error(origin)
}
const marked = levelUp(levelUp(fromBook('梅丹尼家族后裔', '法师')), '防护师')
assert.ok(marked.sheet.spells.some((s) => s.name === '识破隐形' && s.note.includes('侦测龙纹')))
const greater = levelUp(marked, undefined, { 专长: ['强效龙纹'] })
assert.ok(greater.sheet.spells.some((s) => s.name === '鉴定术' && s.note === '侦测龙纹 · 始终准备'))
assert.equal(recover(pools(greater), '短休').markSlot, 1)
const owner = fromBook('魔宠训练家')
assert.ok(owner.sheet.spells.some((s) => s.name === '寻获魔宠'))
const petActions = (card, name, i = 0) =>
  rules.companionActions(
    card,
    pools(card),
    rules.companions(card).find((p) => p.name === name),
    i
  )
const summoned = petActions(owner, '魔宠').find((a) => a.label.includes('魔宠密友'))
const ritualBook = base('法师')
ritualBook.sheet.spells = [{ name: '寻获魔宠', note: '法术书', level: 1 }]
const ritualButtons = petActions(ritualBook, '魔宠')
assert.deepEqual(ritualButtons.map((a) => a.label), ['仪式完成'])
assert(!('slot1' in ritualButtons[0].changes))
ritualBook.sheet.spells.push({ name: '人工生命仆从', note: '已准备', level: 2 })
assert(petActions(ritualBook, '人工生命仆从').some((a) => a.label === '仪式完成' && a.changes['pet:人工生命仆从'] === 21))
const ritualCaster = levelUp(levelUp(levelUp(qualify('术士')), '龙族术法'), '龙族术法', {
  专长: ['仪式施法者'], 仪式施法者法术: ['典礼术', '寻获魔宠'],
})
assert.equal(ritualCaster.sheet.spells.filter((s) => s.note === '仪式施法者').length, 2)
const quick = petActions(ritualCaster, '魔宠').find((a) => a.label === '快速仪式')
assert.equal(quick.changes.ritual, 0)
assert(!('slot1' in quick.changes))
const nextRitual = advance(ritualCaster).groups.find((g) => g.title === '仪式施法者法术')
assert.equal(nextRitual.count, 1)
assert(!nextRitual.options.includes('典礼术'))
assert.equal(summoned.changes['pet:魔宠:hp'], 4)
owner.sheet.resourceValues = { ...summoned.changes }
assert.ok(!rules.events(owner, pools(owner), 0).actions.find((x) => x.label === '魔宠协助').disabled)
const steel = levelUp(levelUp(qualify('奇械师')), '战地匠师')
assert.equal(pools(steel).find((r) => r.key === 'pet:钢铁守卫:hp').max, 20)
assert.equal(petActions(steel, '钢铁守卫')[0].changes.bonus, 0)
steel.sheet.resourceValues = { 'pet:钢铁守卫:hp': 0 }
const revive = petActions(steel, '钢铁守卫')[0].changes
assert.equal(revive.action, 0)
assert.equal(revive.slot1, 2)
assert.equal(revive['pet:钢铁守卫:hp'], 20)
const caster = levelUp(levelUp(qualify('法师')), '防护师')
caster.sheet.spells.push({ name: '野兽召唤术', level: 2, note: '已准备' })
const beast = petActions(caster, '野兽召唤术', 1)[0]
assert.equal(beast.changes.focus, 1)
assert.equal(beast.changes.slot2, 1)
assert.equal(beast.changes['pet:野兽召唤术:hp'], 20)
assert.equal(beast.changes['cast:slot'], 1)
const summonSpell = caster.sheet.spells.find(s => s.name === '野兽召唤术')
const cost = rules.payments(caster, summonSpell).find(p => p.key === 'slot2')
const summoning = { combat: true, maintain: true, outside: false }
assert.match(rules.planCast(caster, summonSpell, undefined, cost, summoning).error, /形态/)
const fromSpell = rules.planCast(caster, summonSpell, undefined, cost, { ...summoning, form: 1 })
for (const [key,value] of Object.entries(beast.changes)) assert.equal(fromSpell.changes[key], value, key)
assert.equal(fromSpell.changes['fx:c:2:野兽召唤术'], 600)
caster.sheet.resourceValues = fromSpell.changes
assert.equal(rules.breakFocus(caster)['pet:野兽召唤术:hp'], 0)
assert.ok(petActions(caster, '野兽召唤术').every(a => !('slot2' in a.changes)))
const spark = fromBook('咒火学徒')
const absorb = rules
  .events(spark, pools(spark), 6, () => 4)
  .actions.find((x) => x.label === '魔法吸收')
  .run()
assert.equal(absorb.changes.absorb, 0)
assert.equal(absorb.changes.hp, spark.sheet.combat.hitPoints - 2)
spark.sheet.resourceValues = absorb.changes
assert.ok(rules.events(spark, pools(spark), 6).actions.find((x) => x.label === '魔法吸收').disabled)
assert.equal(recover(pools(spark), '回合').absorb, 1)
const phase = fromBook('魔宠训练家')
phase.sheet.spells.push({ name: '寻获魔宠', level: 1, note: '链之魔契' })
const familiar = rules.companions(phase).find((p) => p.name === '魔宠')
assert.equal(familiar.forms.length, 19)
const imp = petActions(phase, '魔宠', 11).find((b) => b.label.includes('链之魔契'))
assert.equal(imp.changes.action, 0)
phase.sheet.resourceValues = imp.changes
assert.equal(pools(phase).find((x) => x.key === 'pet:魔宠:hp').max, 23)
const walker = base('战士')
walker.sheet.featureChoices.人类起源专长 = '穿界者'
const jump = rules.events(walker, pools(walker), 0).actions.find((x) => x.label === '穿界步')
assert.equal(jump.run().changes.speed, walker.sheet.combat.speed - 15)
walker.sheet.resourceValues = jump.run().changes
assert.ok(rules.events(walker, pools(walker), 0).actions.find((x) => x.label === '穿界步').disabled)
assert.equal(recover(pools(walker), '回合').stepTurn, 1)
const expert = levelUp(levelUp(levelUp(fromBook('异种后裔')), '勇士'), undefined, { 专长: ['高等异种龙纹'] })
assert.equal(recover(pools(expert), '短休').fortitude, 1)
assert.equal(
  rules
    .events(expert, pools(expert), 0, (s) => s)
    .actions.find((x) => x.label === '异种坚韧')
    .run().text,
  '异种坚韧 · 豁免 +6'
)
const companion = levelUp(levelUp(qualify('游侠')), '龙兽守卫')
assert.equal(pools(companion).find((r) => r.key === 'pet:龙兽伙伴:hp').max, 20)
assert.deepEqual(advance(marked, { 专长: ['强效龙纹'] }).groups.find((x) => x.title === '专长属性').options, [
  marked.sheet.featureChoices['侦测龙纹 · 施法属性'],
])
console.log('Expansion feats, granted spells, summons and triggers passed')
