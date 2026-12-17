// Use a fresh browser context and a mocked character. No account or saved card needed.
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const base = 'http://localhost:5173/'

async function check(page) {
  const spells = await (await page.request.get(base + 'api/generator/spells?systemCode=dnd5e&classId=cleric')).json()
  assert.equal(spells.length, 126)
  assert.equal(new Set(spells.map(s => s.name)).size, 126)
  assert.equal(spells.filter(s => !s.source).length, 106)
  assert.equal(spells.filter(s => s.ritual).length, 13)
  assert.ok(spells.every(s => s.description))
  const tables = require('../../frontend/src/utils/subclassSpells.json')
  const domains = Object.entries(tables).filter(([name]) => name.endsWith('领域'))
  assert.equal(domains.length, 7)
  for (const [, table] of domains) {
    const grants = Object.entries(table).flatMap(([level, names]) => names.map(name => ({ name, rank: Math.ceil(level / 2) })))
    assert.equal(grants.length, 10)
    const query = grants.map(s => 'name=' + encodeURIComponent(s.name)).join('&')
    const result = await (await page.request.get(base + 'api/generator/spells?systemCode=dnd5e&' + query)).json()
    for (const { name, rank } of grants) {
      const grant = result.find(s => s.name === name)
      assert.ok(grant?.description, name)
      assert.equal(grant.level, rank, name)
      assert.equal(grant.ritual, ['动物交谈', '卜筮术', '鉴定术'].includes(name), name)
    }
  }
  console.log('Seven cleric domain spell lists passed')
  let card
  await page.route('**/api/auth/me', route => route.fulfill({ json: { id: 'cleric-fixture' } }))
  await page.addInitScript(() => localStorage.setItem('trpg_token', 'fixture'))
  await page.route('**/api/characters', route => {
    if (route.request().method() !== 'POST') return route.fulfill({ json: { items: [], total: 0 } })
    card = { ...route.request().postDataJSON(), id: 'cleric-test', level: 1, logs: [], updatedAt: '2026-12-01T12:00:00Z' }
    return route.fulfill({ json: card })
  })
  await page.route('**/api/characters/cleric-test', route => {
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
  await $('.class-list .class-card').filter({ has: page.locator('.class-name').getByText('牧师', { exact: true }) }).click()
  await next()
  await $('.subclass-card').filter({ hasText: '光明领域' }).click()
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
  await byName('神导术').waitFor()
  await byName('光亮术').waitFor()
  await $('.skill-grid .skill-chip').first().click()
  await $('.skill-grid .skill-chip').nth(1).click()
  for (const name of ['神导术', '圣火术', '修复术', '侦测魔法', '疗伤术', '祝福术']) await byName(name).click()
  await next()
  await tap('皮甲')
  assert.equal(await page.getByText('链甲', { exact: true }).count(), 0)
  await tap('探索者包')
  await tap('战锤')
  await $('.wizard-dock-next:not([disabled])').click()
  await tap('查看牧师法表')
  const gear = card.sheet.equipment.map(s => s.name)
  for (const item of ['盾', '圣徽', '皮甲', '战锤', '轻弩', '探索者包']) assert.ok(gear.includes(item), item)
  assert.ok(card.sheet.equipment.some(s => s.name === '弩矢' && s.quantity === 20))
  assert.equal(card.sheet.spells.length, 9)
  assert.equal(card.sheet.spells.filter(s => s.note === '领域法术').length, 2)
  assert.ok(card.sheet.spells.some(s => s.note === '领域戏法' && s.name === '光亮术'))
  console.log('Cleric creation passed')
  await tap('长休后重新准备')
  await page.getByText(/已准备 3 \/ 3/).waitFor()
  await byName('祝福术').click()
  await book('珊娜萨').click()
  assert.match(await byName('典礼术').innerText(), /准备/)
  await byName('典礼术').click()
  await tap('保存准备法术')
  await $('.spell-button').filter({ hasText: '典礼术 · 仪式' }).waitFor()
  assert.equal(card.sheet.spells.length, 9)
  assert.ok(!card.sheet.spells.some(s => s.name === '祝福术'))
  console.log('Cleric preparation passed')

  card.level = 2
  card.subclassName = '生命领域'
  card.sheet.spells = card.sheet.spells.filter(s => !s.note)
  card.sheet.spells.push({ name: '祝福术', level: 1 })
  await tap('升级')
  await $('.step-active').filter({ hasText: '属性' }).waitFor()
  await next()
  await byName('祝福术').waitFor()
  await $('.book-toggle').filter({ hasText: '珊娜萨' }).first().click()
  assert.equal(await $('.spell-card-on').count(), 2)
  for (const name of ['灾祸术', '命令术', '光导箭']) await byName(name).click()
  await tap('保存升级')
  await $('.badge').filter({ hasText: 'Lv.3' }).waitFor()
  assert.equal(card.sheet.spells.length, 12)
  assert.equal(card.sheet.spells.filter(s => s.note === '领域法术').length, 4)
  assert.ok(card.sheet.proficiencies.armor.includes('重甲'))
  console.log('Cleric upgrade passed')

  card.level = 17
  await page.reload()
  await $('.spell-button').filter({ hasText: '疗伤术' }).first().click()
  await tap('极效治疗')
  await $('.cast-roll-result').filter({ hasText: '13 · 治疗' }).waitFor()
  await $('.cast-close').click()
  card.subclassName = '光明领域'
  card.sheet.spells.push({ name: '亡者丧钟', level: 0 })
  await page.reload()
  await $('.spell-button').filter({ hasText: '亡者丧钟' }).click()
  await $('.cast-calculation').filter({ hasText: '4d8+2' }).waitFor()
  await tap('目标已损失生命值 · 改用 d12')
  await $('.cast-calculation').filter({ hasText: '4d12+2' }).waitFor()
  await $('.cast-close').click()
  card.level = 14
  card.subclassName = '风暴领域'
  await page.reload()
  await $('.equipment-link').filter({ hasText: '战锤' }).first().click()
  await tap('2d8 雷鸣')
  await page.route('**/api/generator/roll', route => route.fulfill({
    json: { total: 27, detail: '20 + 7', terms: [{ keptRolls: [20] }] },
  }), { times: 1 })
  await tap('掷命中')
  await page.getByText('4d8 雷鸣 · 重击').waitFor()
  await tap('掷神圣打击')
  await $('.cast-roll-result').filter({ hasText: '雷鸣伤害' }).waitFor()
  console.log('Cleric domain effects passed')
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
