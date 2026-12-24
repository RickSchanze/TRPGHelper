// Corrections shared by regeneration and the checked-in catalog.
// Only translate a level column when the header actually denotes class levels.
function levelTable(text) {
  return text.replace(/^(.+等级 ｜ .+)\n((?:\d+(?:环|th|rd|nd|st) ｜ [^\n]+(?:\n|$))+)/gm, (_, title, rows) => {
    const grouped = new Map()
    for (const row of rows.trimEnd().split('\n')) {
      const [id, ...columns] = row.split(' ｜ ')
      const level = Math.max(3, parseInt(id))
      const old = grouped.get(level)
      grouped.set(
        level,
        columns.map((cell, i) => [old?.[i], cell].filter(Boolean).join('、').replace(/, /g, '、'))
      )
    }
    return (
      title +
      '\n' +
      Array.from(grouped, ([level, cells]) => level + ' 级 ｜ ' + cells.join(' ｜ ')).join('\n') +
      (rows.endsWith('\n') ? '\n' : '')
    )
  })
}
function proofread(rules, spells, books) {
  for (const [name, body] of Object.entries(spells)) {
    spells[name] = body
      .replaceAll('魔法魔法动作', '魔法动作')
      .replaceAll('速度速度', '速度')
      .replaceAll('全身掩护掩护', '全身掩护')
      .replaceAll('感知（察觉或求生）', '感知（察觉或生存）')
    if (name === '法术反制') spells[name] = spells[name].replace(
      '如果那道法术是使用法术位施展的，则法术位并不会被消耗。',
      '若目标使用法术位施展被打断的法术，目标保留该法术位。你用于施展法术反制的法术位照常消耗。'
    )
  }
  const adapted = new Set(books.paths.flatMap((p) => (p.levels[3] || []).map((n) => p.name + '/' + n)))
  rules.专长.翠色魔法 = rules.专长.翠色魔法.replace('Benfits', 'Benefits')
  for (const [key, body] of Object.entries(rules.特性)) {
    let text = body
      .replace(/([\u4e00-\u9fff])(Action Surge|Second Wind|Indomitable|Reckless Attack|Spirit Shield|Spirit Totem|Storm Aura|Arcane Deflection|Elemental Cleaver|Mighty Impel|Bottled Respite|Sacred Oath|Wizard Quill|Full Moon|New Moon|Crescent Moon|Extreme Heat|Extreme Cold)\b/g, '$1')
      .replace(/^(.* · (\d+) 级\n)\2级[^\n]{1,16}特性\n/, '$1')
      .replaceAll('法术法术溯回之恩惠', '法术溯回之恩惠')
      .replaceAll('法术法术替换', '法术替换')
      .replaceAll('法术法术反制', '法术反制')
      .replaceAll('使用武器或重击进行的攻击检定', '使用武器或徒手打击进行的攻击检定')
      .replaceAll('若内你', '若你')
      .replaceAll('敏捷（特技）', '敏捷（体操）')
    if (key === '剑咏者/战歌训练') text = text.replace('特技、运动', '体操、运动')
    if (key === '紫龙骑士(旗将)/振奋之潮') text = text.replace(' · 10 级\n', ' · 10 级、18 级\n')
    if (key === '野蛮人/原初学识') text = text.replace('特技，威吓，察觉，隐匿或求生', '体操、威吓、察觉、隐匿或生存')
    if (key.startsWith('集群守卫/')) text = text.replaceAll('集群牧者', '集群守卫')
    if (adapted.has(key)) {
      text = text
        .replace(/^(.* · 3 级\n)[12]级[^\n]{1,15}特性\n/, '$1')
        .replace(/^(.* · 3 级\n(?:当你在|从|在|自)?)[12]级/, (_, prefix) => prefix + '3级')
      if (key === '孢子结社/结社法术') text = text.replace('在2级时', '在3级时')
      text = levelTable(text)
    }
    rules.特性[key] = text
  }
  for (const key of ['同时效应', '数据卡']) rules.规则[key] = rules.规则[key].replaceAll('的的', '的')
}
module.exports = proofread
if (require.main === module) {
  const dir = require('node:path').resolve(__dirname, '../frontend/src/dnd5r')
  const spells = require(dir + '/spellDescriptions.json')
  const rules = require(dir + '/ruleDescriptions.json')
  proofread(rules, spells, require(dir + '/books.json'))
  for (const [file, data] of Object.entries({ spellDescriptions: spells, ruleDescriptions: rules })) {
    require('node:fs').writeFileSync(dir + '/' + file + '.json', JSON.stringify(data, null, 2) + '\n')
  }
}
