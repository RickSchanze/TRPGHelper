// Use a fresh browser context and a mocked character. No account or saved card needed.
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const base = 'http://localhost:5173/'

async function check(page) {
  const spells = await (await page.request.get(base + 'api/generator/spells?systemCode=dnd5e&classId=bard')).json()
  assert.equal(spells.length, 159)
  assert.equal(new Set(spells.map(s => s.name)).size, 159)
  assert.equal(spells.filter(s => !s.source).length, 120)
  assert.equal(spells.filter(s => s.ritual).length, 14)
  assert.ok(spells.every(s => s.description))
  assert.equal(spells.filter(s => s.source === 'TCE-optional').length, 13)
  assert.deepEqual(spells.filter(s => s.ritual).map(s => s.name).sort(), [
    '通晓语言', '侦测魔法', '鉴定术', '迷幻手稿', '动物交谈', '隐形仆役', '动植物定位术',
    '动物信使', '沉默术', '魔嘴术', '假死术', '李欧蒙小屋', '写入空中', '拉瑞心灵联结',
  ].sort())
  let card
  await page.route('**/api/auth/me', route => route.fulfill({ json: { id: 'bard-fixture' } }))
  await page.addInitScript(() => localStorage.setItem('trpg_token', 'fixture'))
  await page.route('**/api/characters', route => {
    if (route.request().method() !== 'POST') return route.fulfill({ json: { items: [], total: 0 } })
    card = { ...route.request().postDataJSON(), id: 'bard-test', level: 1, logs: [], updatedAt: '2026-12-01T12:00:00Z' }
    return route.fulfill({ json: card })
  })
  await page.route('**/api/characters/bard-test', route => {
    if (route.request().method() === 'PUT') Object.assign(card, route.request().postDataJSON())
    return route.fulfill({ json: card })
  })
  const $ = selector => page.locator(selector)
  const tap = text => page.getByText(text, { exact: true }).first().click()
  const book = name => $('.book-toggle').filter({ hasText: name }).last()
  const next = async () => {
    const step = await $('.step-active').innerText()
    await $('.wizard-dock-next:not([disabled])').click()
    await page.waitForFunction(old => document.querySelector('.step-active')?.innerText !== old, step)
  }

  await page.goto(base + '#/pages/create/create')
  await $('.system-card').filter({ hasText: /DND|D&D|龙与地下城/i }).first().click()
  await tap('开始车卡')
  await $('.class-list .class-card').filter({ has: page.locator('.class-name').getByText('吟游诗人', { exact: true }) }).click()
  await next()
  await $('.race-card').filter({ has: page.locator('.race-name').getByText('矮人', { exact: true }) }).click()
  await next()
  await $('.subrace-card').filter({ hasText: '丘陵矮人' }).click()
  await next()
  await $('.bg-field').first().click()
  await $('.align-cell').first().click()
  await $('.bg-card').first().click()
  await next()
  for (let i = 0; i < 6; i++) await $('.attr-input input').nth(i).fill('14')
  await next()
  const byName = name => $('.spell-card').filter({ has: page.locator('.spell-name').filter({ hasText: name }) }).first()
  await byName('恶言相加').waitFor()
  for (let i = 0; i < 3; i++) await $('.skill-grid .skill-chip').nth(i).click()
  for (const item of ['鲁特琴', '鼓', '长笛']) await tap(item)
  for (const name of ['恶言相加', '修复术', '侦测魔法', '疗伤术', '羽落术']) await byName(name).click()
  assert.match(await byName('侦测魔法').innerText(), /已知的吟游诗人法术/)
  assert.doesNotMatch(await byName('羽落术').innerText(), /仪式/)
  await book('斯翠海文').click()
  await byName('银光锐语').click()
  await next()
  await tap('外交官包')
  await tap('长笛')
  await tap('短弓')
  await $('.wizard-dock-next:not([disabled])').click()
  await tap('查看吟游诗人法表')
  await tap('一环')
  await byName('鉴定术').waitFor()
  for (const item of ['鲁特琴', '鼓', '长笛']) assert.ok(card.sheet.proficiencies.tools.includes(item))
  for (const item of ['匕首', '皮甲', '短弓', '长笛', '外交官包']) assert.ok(card.sheet.equipment.some(s => s.name === item))
  assert.equal(card.sheet.spells.length, 6)
  assert.equal(await page.getByText('长休后重新准备').count(), 0)
  console.log('Bard creation and catalog passed')
  const initial = card.sheet.combat.initiative
  const levelUp = async (subclass) => {
    await tap('升级')
    if (subclass) {
      await $('.subclass-card').filter({ hasText: subclass }).click()
      await next()
    }
    await $('.step-active').filter({ hasText: '属性' }).waitFor()
    await next()
  }
  const save = async level => {
    await tap('保存升级')
    await $('.badge').filter({ hasText: 'Lv.' + level }).waitFor()
  }
  await levelUp()
  await byName('睡眠术').click()
  await save(2)
  assert.equal(card.sheet.combat.initiative, initial + 1)
  const secondLevel = structuredClone(card)
  await levelUp('勇气学院')
  await $('.feature-option > uni-text:first-child').first().click()
  await $('.feature-option > uni-text:first-child').nth(1).click()
  await byName('隐形术').click()
  await save(3)
  assert.ok(card.sheet.proficiencies.armor.includes('中甲') && card.sheet.proficiencies.armor.includes('盾'))
  assert.ok(card.sheet.proficiencies.weapons.includes('军用武器'))
  assert.equal(card.sheet.featureChoices['bardExpertise:3'].split('|').length, 2)
  console.log('Valor proficiencies, initiative and expertise passed')
  card = secondLevel
  await page.reload()
  await levelUp('逸闻学院')
  const lore = $('.feature-block').filter({ hasText: '逸闻学院：附赠熟练项' })
  const expertise = $('.feature-block').filter({ hasText: '专精 · 选' })
  for (let i = 0; i < 3; i++) await lore.locator('.feature-option > uni-text:first-child').nth(i).click()
  for (let i = 0; i < 2; i++) await expertise.locator('.feature-option > uni-text:first-child').nth(i).click()
  await byName('隐形术').click()
  await save(3)
  assert.equal(card.sheet.featureChoices['loreSkills:3'].split('|').length, 3)
  for (const name of card.sheet.featureChoices['loreSkills:3'].split('|')) {
    assert.ok(card.sheet.skills.some(skill => skill.name === name))
  }
  card.level = 5
  await page.reload()
  await levelUp()
  const secret = name => $('.award-group .spell-card').filter({ has: $('.spell-name').filter({ hasText: name }) }).first()
  await byName('催眠图纹').click()
  await secret('火球术').click()
  await secret('神导术').click()
  assert.equal(await secret('冰风暴').count(), 0)
  await save(6)
  assert.equal(card.sheet.spells.filter(s => s.note === '额外魔法奥秘').length, 2)
  assert.ok(card.sheet.spells.some(s => s.name === '火球术' && s.level === 3))
  assert.equal(card.sheet.spells.length, 11)
  console.log('Lore additional secrets passed')
  card.level = 9
  await page.reload()
  await levelUp()
  await $('.feature-option > uni-text:first-child').first().click()
  await $('.feature-option > uni-text:first-child').nth(1).click()
  await byName('光亮术').click()
  await secret('寒冰锥').click()
  await secret('法术反制').click()
  await save(10)
  assert.equal(card.sheet.spells.filter(s => s.note === '魔法奥秘').length, 2)
  assert.equal(card.sheet.spells.length, 14)
  console.log('Level 10 secrets passed')
  await levelUp()
  const replace = $('.spell-block').filter({ hasText: '替换已知法术' })
  await replace.locator('.skill-chip').filter({ hasText: '火球术' }).click()
  assert.equal(await replace.locator('.skill-chip').filter({ hasText: '神导术' }).count(), 0)
  assert.equal(await replace.locator('.spell-name').filter({ hasText: '魔法飞弹' }).count(), 0)
  await replace.locator('.spell-name').filter({ hasText: '动物交谈' }).click()
  await $('.spell-block').filter({ hasText: '新学法术' }).locator('.spell-name').filter({ hasText: '妖火' }).first().click()
  await save(11)
  assert.equal(card.sheet.spells.length, 15)
  assert.ok(!card.sheet.spells.some(s => s.name === '火球术'))
  assert.ok(card.sheet.spells.some(s => s.name === '动物交谈' && s.level === 1 && !s.note))
  console.log('Bard spell replacement passed')
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
    page.setDefaultTimeout(8000)
    page.on('pageerror', error => console.error(error))
    await check(page).catch(async err => {
      console.error((await page.locator('body').innerText()).slice(-400))
      throw err
    })
  } finally {
    await browser.close()
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
