// Run with the dev API and H5 server. All character reads/writes use a local fixture.
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const base = 'http://localhost:5173/'

async function check(page) {
  const spells = await (await page.request.get(base + 'api/generator/spells?systemCode=dnd5e&classId=paladin')).json()
  assert.equal(new Set(spells.map(s => s.name)).size, 53)
  assert.equal(spells.length, 53)
  assert.equal(spells.filter(s => !s.source).length, 45)
  assert.ok(spells.every(s => s.description && s.level >= 1 && s.level <= 5))
  assert.deepEqual(spells.filter(s => s.ritual).map(s => s.name).sort(),
    ['侦测毒性和疾病', '侦测魔法', '净化饮食', '典礼术', '遗体防腐'].sort())

  const card = {
    id: 'paladin-test', name: '测试圣武士', systemCode: 'dnd5e', className: '圣武士', level: 3,
    subclassName: '奉献之誓', logs: [], updatedAt: '2026-12-01T12:00:00Z',
    sheet: {
      attributes: ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'].map(key => ({ key, value: 14, label: key })),
      skills: [], equipment: [], items: [], languages: [], combat: { hitPoints: 28, armorClass: 16, speed: 30, savingThrows: {}, initiative: 2, passivePerception: 12, proficiencyBonus: 2 }, personality: {},
      proficiencies: { armor: [], weapons: [], tools: [] }, featureChoices: { fightingStyle: '对决' },
      spells: [{ name: '祝福术', level: 1 }, { name: '侦测魔法', level: 1 }, { name: '疗伤术', level: 1 },
        { name: '防护善恶', level: 1, note: '誓言法术' }, { name: '庇护术', level: 1, note: '誓言法术' },
        { name: '光亮术', level: 0, note: '专长 · 魔法学徒 · 牧师' }],
    },
  }
  await page.route('**/api/characters/paladin-test', route => {
    if (route.request().method() === 'PUT') {
      const data = route.request().postDataJSON()
      assert.equal(data.expectedUpdatedAt, card.updatedAt)
      if (data.sheet) card.sheet = data.sheet
      if (data.resourceChanges) card.sheet.resourceValues = { ...card.sheet.resourceValues, ...data.resourceChanges }
      if (data.level) {
        card.level = data.level
        card.subclassName = data.subclassName
      }
    }
    return route.fulfill({ json: card })
  })
  const tap = text => page.getByText(text, { exact: true }).first().click()
  const spell = name => page.locator('.spell-card').filter({ has: page.locator('.spell-name').filter({ hasText: name }) })
  await page.route('**/api/auth/me', route => route.fulfill({ json: { id: 'paladin-fixture' } }))
  await page.addInitScript(() => localStorage.setItem('trpg_token', 'fixture'))
  await page.goto(base + '#/pages/detail/detail?id=paladin-test')
  await tap('查看圣武士法表')
  await page.locator('.catalog-ranks .active').filter({ hasText: '五环' }).waitFor()
  await tap('一环')
  await spell('祝福术').waitFor()
  assert.equal(await page.locator('.rank-button').count(), 5)
  assert.equal(await page.locator('.ritual-tag').count(), 3)
  await tap('长休后重新准备')
  await page.getByText(/已准备 3 \/ 3/).waitFor()
  assert.equal(await spell('防护善恶').count(), 0)
  await spell('祝福术').click()
  await page.locator('.book-toggle').filter({ hasText: '珊娜萨' }).click()
  assert.match(await spell('典礼术').innerText(), /圣武士职业不授予仪式施法/)
  await spell('典礼术').click()
  await tap('保存准备法术')
  await page.locator('.spell-button').filter({ hasText: '典礼术 · 仪式' }).waitFor()
  assert.equal(card.sheet.spells.length, 6)
  assert.equal(card.sheet.spells.filter(s => s.note === '誓言法术').length, 2)
  assert.ok(card.sheet.spells.some(s => s.name === '光亮术'))
  assert.ok(!card.sheet.spells.some(s => s.name === '祝福术'))
  console.log('Paladin preparation passed')

  card.level = 2
  card.subclassName = null
  card.sheet.spells = [{ name: '防护善恶', level: 1 }, { name: '侦测魔法', level: 1 }, { name: '疗伤术', level: 1 }]
  await tap('升级')
  await page.locator('.subclass-card').filter({ hasText: '奉献之誓' }).click()
  const next = () => page.locator('.wizard-dock-next:not([disabled])').click()
  await next()
  await page.locator('.step-active').filter({ hasText: '属性' }).waitFor()
  await next()
  await spell('祝福术').waitFor()
  assert.equal(await page.locator('.spell-card-on').count(), 2)
  assert.equal(await spell('防护善恶').count(), 1)
  await spell('庇护术').waitFor()
  await spell('祝福术').click()
  await page.locator('.wizard-dock-next:not([disabled])').waitFor()
  await tap('保存升级')
  await page.locator('.badge').filter({ hasText: 'Lv.3' }).waitFor()
  assert.equal(card.sheet.spells.length, 5)
  assert.equal(card.sheet.spells.filter(s => s.name === '防护善恶' && s.note === '誓言法术').length, 1)
  console.log('Paladin upgrade passed')

  card.level = 17
  card.sheet.equipment = [{ name: '标枪', quantity: 1, note: '主手' }]
  await page.reload()
  await page.locator('.equipment-link').filter({ hasText: '标枪' }).first().click()
  const smiteRanks = page.locator('.cast-pill').filter({ hasText: /^[1-5] 环$/ })
  await smiteRanks.first().waitFor()
  assert.deepEqual(await smiteRanks.allTextContents(), ['5 环', '4 环', '3 环', '2 环', '1 环'])
  await tap('5 环')
  await page.getByText('6d8 光耀', { exact: true }).waitFor()
  await tap('亡灵或邪魔 +1d8')
  await page.getByText('7d8 光耀', { exact: true }).waitFor()
  await page.route('**/api/generator/roll', route => route.fulfill({
    json: { total: 28, detail: '20 + 8', terms: [{ keptRolls: [20] }] },
  }), { times: 1 })
  await tap('掷命中')
  await page.getByText('14d8 光耀 · 重击').waitFor()
  await tap('掷光耀伤害')
  await page.locator('.cast-roll-result').filter({ hasText: '光耀伤害' }).waitFor()
  await tap('确认扣除 5 环法术位 · 余 1')
  await page.getByText('本次命中已扣除一枚 5 环法术位。').waitFor()
  assert.equal(card.sheet.resourceValues['spell-slots:5'], 0)
  await tap('掷光耀伤害')
  assert.equal(await page.getByText(/确认扣除/).count(), 0)
  await tap('投掷')
  assert.equal(await page.getByText('掷光耀伤害').count(), 0)
  console.log('Paladin smite passed')
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
    page.setDefaultTimeout(6000)
    page.on('pageerror', error => console.error(error))
    await check(page).catch(async error => {
      console.error((await page.locator('body').innerText()).slice(0, 550))
      throw error
    })
  } finally {
    await browser.close()
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
