// Use a fresh browser context and a mocked character. No account or saved card needed.
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const base = 'http://localhost:5173/'

async function check(page) {
  const spells = await (await page.request.get(base + 'api/generator/spells?systemCode=dnd5e&classId=sorcerer')).json()
  assert.equal(spells.length, 224)
  assert.equal(new Set(spells.map(s => s.name)).size, spells.length)
  assert.equal(spells.filter(s => !s.source).length, 129)
  assert.deepEqual(spells.filter(s => s.ritual).map(s => s.name).sort(), ['通晓语言', '侦测魔法', '水上行走', '水下呼吸'].sort())
  const $ = selector => page.locator(selector)
  const tap = text => page.getByText(text, { exact: true }).first().click()
  const spell = name => $('.spell-card').filter({ hasText: name })
  const book = name => $('.book-toggle').filter({ hasText: name }).first()
  const next = async () => {
    const step = await $('.step-active').innerText()
    await $('.wizard-dock-next:not([disabled])').click()
    await page.waitForFunction(old => document.querySelector('.step-active')?.innerText !== old, step)
  }

  await page.goto(base)
  await $('.path').filter({ hasText: '前世记忆' }).click()
  await $('.system-card').filter({ hasText: /DND|D&D|龙与地下城/i }).first().click()
  await tap('开始车卡')
  await $('.class-list .class-card').filter({ has: page.locator('.class-name').getByText('术士', { exact: true }) }).click()
  await next()
  await $('.subclass-card').first().click()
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
  await spell('羽落术').waitFor()
  assert.equal(await $('.spell-card').count(), 36)
  assert.equal(await $('.ritual-tag').count(), 2)
  assert.match(await spell('羽落术').innerText(), /反应/)
  assert.doesNotMatch(await spell('羽落术').innerText(), /仪式/)
  assert.match(await spell('侦测魔法').innerText(), /仍需法术位/)
  await book('珊娜萨').click()
  const xge = $('.book').filter({ hasText: '珊娜萨' }).first()
  await xge.locator('.spell-card').filter({ hasText: '吸收元素' }).click()
  await book('珊娜萨').click()
  assert.match(await book('珊娜萨').innerText(), /已选 1/)
  assert.equal(await spell('吸收元素').count(), 0)
  await spell('羽落术').click()
  await book('珊娜萨').click()
  assert.equal(await $('.spell-card-on').count(), 2)
  await book('可选职业法表').click()
  await $('.book').filter({ hasText: '可选职业法表' }).first().locator('.spell-card').filter({ hasText: '油腻术' }).waitFor()
  assert.equal(await xge.locator('.spell-card-on').count(), 1)
  assert.equal(await xge.locator('.spell-card').filter({ hasText: '油腻术' }).count(), 0)
  console.log('Spell picker passed')

  await page.route('**/api/characters/sorcerer-test', route => route.fulfill({ json: {
    id: 'sorcerer-test', name: '测试术士', systemCode: 'dnd5e', className: '术士', level: 1, logs: [],
    sheet: { attributes: [], skills: [], equipment: [], items: [], languages: [], combat: {}, personality: {},
      proficiencies: { armor: [], weapons: [], tools: [] }, featureChoices: {},
      spells: [{ name: '侦测魔法', level: 1 }, { name: '吸收元素', level: 1 }] },
  } }))
  await page.goto(base + '#/pages/detail/detail?id=sorcerer-test')
  await tap('查看术士法表')
  await tap('一环')
  await spell('侦测魔法').waitFor()
  assert.match(await book('珊娜萨').innerText(), /已选 1/)
  await book('珊娜萨').click()
  await spell('吸收元素').waitFor()
  await tap('三环')
  await spell('水上行走').waitFor()
  assert.equal(await $('.ritual-tag').count(), 2)
  await spell('水上行走').click()
  await $('.kw-summary').filter({ hasText: '仍需法术位' }).waitFor()
  console.log('Spell reference passed')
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
