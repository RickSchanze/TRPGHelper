// Run against an isolated local Publish build. This test creates an account and a character.
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const { chromium } = require('playwright-core')

const base = new URL(process.argv[2] || 'http://127.0.0.1:5080')
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname), 'Use a local test server')

async function keeper(page) {
  await page.goto(base.href)
  await page.locator('.path').filter({ hasText: '守秘人的秘密屋' }).click()
  const tap = text => page.getByText(text, { exact: true }).last().click()
  await tap('d100')
  await page.locator('.roll').first().waitFor()
  const inputs = page.locator('.keeper input')
  await inputs.nth(1).fill('衣橱里的信')
  await tap('添加')
  await tap('未公开')
  for (const name of ['侦探', '陌生人']) {
    await inputs.nth(2).fill(name)
    await page.waitForTimeout(450)
    await tap('加入')
    await page.locator('.actor').filter({ hasText: name }).waitFor()
  }
  await page.locator('.actor input').nth(3).fill('17')
  await page.locator('.heading').last().click()
  await tap('开始行动')
  assert.match(await page.locator('.actor.active').innerText(), /陌生人/)
  await tap('下一位 →')
  await page.locator('.actor.active').filter({ hasText: '侦探' }).waitFor()
  // uni-button suppresses taps repeated within its double-click interval.
  await page.waitForTimeout(450)
  await tap('下一位 →')
  await page.locator('textarea').last().fill('记录测试')
  await page.reload()
  await page.locator('.actor.active').waitFor()
  assert.equal(await page.locator('textarea').last().inputValue(), '记录测试')
  assert.match(await page.locator('.round').innerText(), /2/)
  assert.match(await page.locator('.clue').innerText(), /已公开/)
  await tap('＋ 新团')
  await page.getByPlaceholder('输入团名').fill('另一个团')
  await tap('确定')
  await page.locator('.room-picker').filter({ hasText: '另一个团' }).waitFor()
  assert.equal(await page.locator('.actor, .clue, .roll').count(), 0)
  await page.locator('.home').click()
}

async function createAndUpgrade(page) {
  await page.route('**/api/systems', route => route.fulfill({ status: 503 }), { times: 1 })
  await page.locator('.path').filter({ hasText: '前世记忆' }).click()
  await page.getByText('规则书加载失败，点此重试').click()
  const go = async () => {
    const step = await page.locator('.step-active').innerText()
    await page.waitForTimeout(450)
    await page.locator('.wizard-dock-next:not([disabled])').click()
    await page.waitForFunction(previous => document.querySelector('.step-active')?.innerText !== previous, step)
  }
  const pickClass = name => page.locator('.class-list .class-card')
    .filter({ has: page.locator('.class-name').getByText(name, { exact: true }) }).click()
  await page.locator('.system-card').filter({ hasText: /DND|D&D|龙与地下城/i }).first().click()
  await page.getByText('开始车卡', { exact: true }).click()
  await page.locator('.class-card').first().waitFor()
  assert.equal(await page.locator('.step-done').count(), 0)
  await page.locator('.step').nth(1).click()
  assert.match(await page.locator('.step-active').innerText(), /职业/)
  await pickClass('牧师')
  await go()
  await page.locator('.subclass-card').first().click()
  await page.getByText('上一步', { exact: true }).click()
  await pickClass('法师')
  await go()
  await page.locator('.race-card').filter({ has: page.locator('.race-name').getByText('矮人', { exact: true }) }).click()
  await go()
  await page.locator('.subrace-card').filter({ hasText: '丘陵矮人' }).click()
  await go()
  await page.locator('.bg-field').first().click()
  await page.locator('.align-cell').first().click()
  await page.locator('.bg-card').first().click()
  await go()
  for (let i = 0; i < 6; i++) await page.locator('.attr-input input').nth(i).fill('14')
  await go()
  await page.reload()
  await page.locator('.step-active').filter({ hasText: '技能与特性' }).waitFor()
  const skill = page.locator('.skill-grid .skill-chip')
  await skill.first().click()
  await skill.nth(1).click()
  const pickSpells = async (list, count) => {
    for (let i = 0; i < count; i++) await list.locator('.spell-name').nth(i).click()
  }
  await pickSpells(page.locator('.spell-list').first(), 3)
  await pickSpells(page.locator('.spell-list').last(), 6)
  const prepare = page.locator('.wizard-preparation')
  const count = Number((await prepare.locator('.bg-section-title').innerText()).split('/').pop())
  for (let i = 0; i < count; i++) await prepare.locator('.skill-chip').nth(i).click()
  await go()
  await page.getByText('登录并保存', { exact: true }).click()
  await page.getByText('注册新账号', { exact: true }).click()
  await page.locator('.login-page input').nth(0).fill('User' + Date.now())
  await page.locator('.login-page input').nth(1).fill(randomUUID())
  await page.getByText('注册并继续车卡', { exact: true }).click()
  await page.locator('.step-active').filter({ hasText: '起始装备' }).waitFor()
  await go()
  await page.locator('.badge').filter({ hasText: 'Lv.1' }).waitFor()
  const gear = page.locator('#equipment')
  const primary = gear.locator('.equipment-card').filter({ hasText: '主手' }).first()
  const weapon = await primary.locator('.equipment-name').innerText()
  assert.notEqual(weapon, '空')
  await gear.getByText('调整装备').click()
  await primary.getByText('卸下').click()
  await gear.getByText('保存装备').click()
  await gear.getByText('调整装备').waitFor()
  await page.reload()
  await primary.getByText('空').waitFor()
  await gear.getByText('调整装备').click()
  await gear.locator('.equipment-card').filter({ hasText: weapon }).first().getByText('主手').click()
  await gear.getByText('保存装备').click()
  await gear.getByText('调整装备').waitFor()
  await primary.getByText(weapon).waitFor()
  await page.getByText('升级', { exact: true }).click()
  await page.locator('.subclass-card').first().click()
  await go()
  await go()
  await pickSpells(page.locator('.spell-list').last(), 2)
  await page.getByText('保存升级', { exact: true }).click()
  await page.locator('.badge').filter({ hasText: 'Lv.2' }).waitFor()
  await primary.getByText(weapon).waitFor()
}

async function library(page) {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(base.href)
  await page.locator('.path').filter({ hasText: '前世记忆' }).click()
  await page.locator('.card-list .card').first().waitFor()
  const search = page.locator('.search-input input')
  for (const keyword of ['法师', '丘陵矮人', '%']) {
    const result = page.waitForResponse(res => {
      const url = new URL(res.url())
      return url.pathname === '/api/characters' && url.searchParams.get('keyword') === keyword
    })
    await search.fill(keyword)
    assert.equal((await (await result).json()).total, keyword === '%' ? 0 : 1)
  }
  await page.getByText('没有找到匹配的角色').waitFor()
  await page.route('**/api/characters?*', route => {
    const params = new URL(route.request().url()).searchParams
    const page = Number(params.get('page'))
    const pageSize = Number(params.get('pageSize'))
    const total = pageSize + 1
    const items = Array.from({ length: page === 1 ? pageSize : 1 }, (_, i) => {
      const id = String((page - 1) * pageSize + i)
      return { id, name: '角色' + id, level: 1 }
    })
    return route.fulfill({ json: { items, page, pageSize, total } })
  })
  await page.getByText('清空搜索').click()
  await page.getByText(/加载更多/).click()
  await page.getByText('角色24', { exact: true }).waitFor()
  assert.equal(await page.locator('.card-list .card').count(), 25)
  await page.unroute('**/api/characters?*')
  await page.reload()
  await page.locator('.card-list .card').first().click()
  await page.getByText('删除', { exact: true }).click()
  await page.getByText(/^(确定|OK)$/).last().click()
  await page.getByText('这里还空着').waitFor()
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
    page.setDefaultTimeout(10000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await keeper(page)
    console.log('Keeper passed')
    await createAndUpgrade(page).catch(async error => {
      console.error((await page.locator('body').innerText()).slice(0, 420))
      throw error
    })
    console.log('Character passed')
    await library(page)
    assert.deepEqual(errors, [])
    console.log('H5 portal, keeper, guest draft, character creation, upgrade and library passed')
  } finally {
    await browser.close()
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
