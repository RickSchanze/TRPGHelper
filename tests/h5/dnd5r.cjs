// H5 smoke test. Set DND5R_TEST_API only for an isolated local database (creates a user and card).
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const path = require('node:path')
const root = path.resolve(__dirname, '../../frontend/dist/build/h5')
async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  page.setDefaultTimeout(4000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  let card
  const system = { id: '5r', name: '龙与地下城 5R', code: 'dnd5r', available: true, attributes: [] }
  const steps = ['Class', 'Origin', 'Scores', 'Alignment', 'Details'].map((kind, i) => ({
    id: '5r-' + kind,
    kind: 'revised' + kind,
    title: ['选择职业', '决定起源', '分配属性', '姓名与阵营', '完善细节'][i],
  }))
  const api = process.env.DND5R_TEST_API
  let token = 'fixture',
    owner = 'test'
  if (api) {
    assert.equal(new URL(api).hostname, '127.0.0.1')
    const id = require('node:crypto').randomUUID().replaceAll('-', '')
    const response = await page.request.post(api + '/api/auth/register', { data: { accountName: id, password: id } })
    assert.ok(response.ok())
    const login = await response.json()
    token = login.token
    owner = login.user.id
  }
  await page.addInitScript(
    ({ token, owner }) => {
      localStorage.setItem('trpg_token', token)
      localStorage.setItem('trpg_draft_owner', owner)
    },
    { token, owner }
  )
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    const key = url.pathname
    if (key.startsWith('/api/')) {
      if (api) {
        const response = await route.fetch({ url: api + key + url.search })
        if (key.startsWith('/api/characters') && ['POST', 'PUT'].includes(route.request().method())) {
          if (!response.ok()) console.error(response.status(), await response.text())
          else card = await response.json()
        }
        return route.fulfill({ response })
      }
      if (key === '/api/characters' && route.request().method() === 'POST') {
        card = {
          ...route.request().postDataJSON(),
          id: 'hero',
          logs: [],
          systemName: system.name,
          updatedAt: new Date().toISOString(),
        }
      }
      if (key === '/api/characters/hero' && route.request().method() === 'PUT') {
        const update = route.request().postDataJSON()
        assert.equal(update.expectedUpdatedAt, card.updatedAt)
        const resources = { ...card.sheet.resourceValues, ...update.resourceChanges }
        if (update.sheet)
          Object.assign(card, {
            sheet: update.sheet,
            level: update.level ?? card.level,
            subclassName: update.subclassName ?? card.subclassName,
          })
        card.sheet.resourceValues = resources
        card.updatedAt = new Date().toISOString()
      }
      const json =
        {
          '/api/auth/me': { id: 'test' },
          '/api/systems': [system],
          '/api/creation-flow': { steps, systemCode: system.code },
          '/api/characters': card,
          '/api/characters/hero': card,
        }[key] || []
      return route.fulfill({
        json,
        headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization,content-type' },
      })
    }
    if (url.origin !== 'http://localhost:5080') return route.abort()
    return route.fulfill({ path: path.join(root, key === '/' ? 'index.html' : key) })
  })
  const tap = (t) => page.getByText(t, { exact: true }).first().click()
  const next = () => page.locator('.wizard-dock-next').click()
  const pick = async (...names) => {
    for (const name of names)
      await page.locator('.revised .choice').getByText(name, { exact: true }).first().click()
  }
  const selectGroup = async (title, ...names) => {
    const header = page.locator('.revised .group-head').filter({ has: page.getByText(title, { exact: true }) })
    await header.waitFor()
    if (await header.getAttribute('aria-expanded') !== 'true') await header.click()
    await pick(...names)
  }
  const identity = async (name) => {
    await page.locator('.revised input').first().fill(name)
    await selectGroup('阵营', '守序善良')
    await selectGroup('额外标准语言', '精灵语', '矮人语')
    await next()
  }
  const review = async () => {
    await page.locator('.revised .heading').filter({ hasText: '核对角色' }).waitFor()
    await tap('查看技能、装备与法术')
    await page.locator('.revised .summary .small').filter({ hasText: '装备' }).waitFor()
    await next()
  }
  const checkArt = async (choice, id) => {
    const frame = choice.locator('.portrait')
    await frame.scrollIntoViewIfNeeded()
    await frame.locator('img').evaluate((img) => img.decode())
    const { width, height } = await frame.boundingBox()
    assert.ok(Math.abs(width / height - 16 / 9) < 0.04)
    assert.ok((await frame.locator('img').getAttribute('src')).includes('/static/5r/' + id + '.jpg'))
  }
  const portrait = async (name) => {
    for (const [width, height] of [[320, 568], [390, 844], [430, 932]]) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(200)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      assert.ok(overflow <= 1, name + ' overflow ' + overflow + ' at ' + width)
      const last = await page.locator('.short-label').last().boundingBox()
      assert.ok(last && last.x + last.width <= width, name + ' stepper ' + width)
      for (const selector of ['.wizard-dock .btn', '.revised .inspect', '.counter .adjust']) {
        const sizes = await page.locator(selector).evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect()))
        if (name === 'buy' && selector === '.counter .adjust') assert.equal(sizes.length, 12)
        for (const size of sizes) assert.ok(size.width >= 44 && size.height >= 44, name + ' ' + selector + ' ' + width)
      }
      if (name === 'buy' || name === 'gear') {
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
        const end = await page.locator('.panel.revised').boundingBox()
        const dock = await page.locator('.wizard-dock').boundingBox()
        assert.ok(end.y + end.height <= dock.y + 1, name + ' hidden by bottom navigation')
      }
      await preview(name + width)
    }
    await page.setViewportSize({ width: 390, height: 844 })
  }
  const preview = async (name) => {
    if (!process.env.DND5R_PREVIEW) return
    await page.waitForTimeout(350)
    await page.screenshot({ path: path.join(process.env.DND5R_PREVIEW, name + '.png') })
  }
  try {
    await page.goto('http://localhost:5080/#/pages/create/create')
    await page.locator('.system-card').filter({ hasText: '5R' }).click()
    await tap('开始车卡')
    {
      const fighter = page.locator('.revised .choice').filter({ has: page.getByText('战士', { exact: true }) })
      await fighter.waitFor()
      assert.equal(await page.locator('.step-label').count(), 6)
      assert.match(await fighter.locator('.brief').innerText(), /回气/)
      assert.equal(await page.locator('.step-done').count(), 0)
      await portrait('jobs')
      const active = await page.locator('.revised .choice.active').allTextContents()
      await fighter.locator('.inspect').click()
      await page.locator('.kw-image').waitFor()
      await preview('classDetail')
      await page.locator('.kw-body .rule-link').filter({ hasText: '生命骰' }).first().click()
      await page.locator('.kw-title').filter({ hasText: '生命骰' }).waitFor()
      await tap('关闭全部')
      await page.locator('.kw-mask').waitFor({ state: 'hidden' })
      assert.deepEqual(await page.locator('.revised .choice.active').allTextContents(), active)
      await fighter.locator('.r5-name').click()
    }
    await next()
    await portrait('species')
    await pick('人类')
    await page.locator('.group-head').filter({ hasText: '体型' }).waitFor()
    await tap('更换物种')
    await pick('矮人')
    assert.equal(await page.locator('.group-head').count(), 0)
    await next()
    await page.locator('.revised .brief').first().waitFor()
    await portrait('origins')
    await pick('农民')
    await identity('铜砧')
    await page.locator('.score .tile').first().waitFor()
    await page.reload()
    await page.locator('.revised .small').filter({ hasText: '农民可加力量、体质、感知' }).waitFor()
    await tap('27 点购点')
    await portrait('buy')
    await tap('标准数组')
    const bonuses = page.locator('.score .tile').filter({ hasText: /^\+/ })
    await bonuses.first().click()
    await bonuses.first().click()
    await bonuses.nth(1).click()
    await portrait('scores')
    await next()
    await selectGroup('职业技能', '运动', '察觉')
    await portrait('skills')
    await selectGroup('战斗风格', '防御')
    await selectGroup('武器精通', '巨剑', '标枪', '链枷')
    await next()
    await page.locator('.revised .tile').filter({ hasText: '链甲、' }).first().click()
    await tap('金币 × 50')
    await portrait('gear')
    await review()
    await page.getByText('铜砧', { exact: true }).first().waitFor()
    assert.equal(card.systemCode, 'dnd5r')
    assert.equal(card.sheet.combat.hitPoints, 15)
    assert.equal(card.sheet.combat.armorClass, 17)
    const battle = page.locator('.battle')
    await preview('battle')
    await battle.locator('input').first().fill('6')
    await tap('受伤')
    await battle.getByText(/9 \/ 15/).waitFor()
    await tap('职业')
    const wind = battle.locator('.resource').filter({ hasText: '回气' })
    await wind.getByText('−', { exact: true }).click()
    await wind.getByText('1 / 2').waitFor()
    await tap('升级')
    await tap('保存升级')
    await page.getByText('Lv.2', { exact: true }).waitFor()
    assert.equal(card.sheet.resourceValues.hp, 20)
    assert.equal(card.sheet.resourceValues.wind, 1)
    await tap('升级')
    await page.locator('.level-up .path').first().waitFor()
    await preview('paths')
    const master = page.locator('.level-up .path').filter({ hasText: '战斗大师' })
    await master.locator('.inspect').click()
    await page.locator('.kw-body').filter({ hasText: '卓越战技' }).waitFor()
    await tap('关闭全部')
    await master.locator('.r5-name').click()
    await preview('maneuvers')
    for (const section of await page.locator('.level-up .block').all()) {
      if (await section.locator('.path').count()) continue
      const count = Number((await section.locator('.heading').innerText()).split('/').at(-1))
      for (let i = 0; i < count; i++) await section.locator('.pick').nth(i).click()
    }
    await tap('保存升级')
    await page.getByText('Lv.3', { exact: true }).waitFor()
    assert.equal(card.subclassName, '战斗大师')
    await tap('子职')
    await battle.getByText('卓越骰 d8').waitFor()
    await tap('短休')
    await page.locator('.uni-modal__btn_primary').click()
    await battle.getByText('已完成短休').waitFor()
    assert.equal(card.sheet.resourceValues.wind, 2)
    assert.equal(card.sheet.resourceValues.hp, 31)
    await tap('长休')
    await page.locator('.uni-modal__btn_primary').click()
    await battle.getByText('已完成长休').waitFor()
    assert.equal(card.sheet.resourceValues.hp, 37)
    if (api) {
      const endpoint = api + '/api/characters/' + card.id
      const headers = { Authorization: 'Bearer ' + token }
      const persisted = await (await page.request.get(endpoint, { headers })).json()
      assert.equal(persisted.sheet.resourceValues.hp, 37)
      assert.equal(persisted.subclassName, '战斗大师')
      const conflict = await page.request.put(endpoint, {
        headers,
        data: { expectedUpdatedAt: card.createdAt, resourceChanges: { hp: 1 } },
      })
      assert.equal(conflict.status(), 409)
      const invalid = await page.request.put(endpoint, {
        headers,
        data: { expectedUpdatedAt: persisted.updatedAt, resourceChanges: { wind: 0, hp: 9999 } },
      })
      assert.equal(invalid.status(), 400)
      assert.equal((await (await page.request.get(endpoint, { headers })).json()).sheet.resourceValues.wind, 2)
    }
    await tap('自定义')
    await battle.locator('.tools input').nth(0).fill('魔杖充能')
    await battle.locator('.tools input').nth(1).fill('7')
    await tap('添加')
    await battle.getByText('魔杖充能', { exact: true }).waitFor()
    await battle.getByText('−', { exact: true }).click()
    await battle.getByText('6 / 7').waitFor()
    await page.reload()
    await tap('自定义')
    await battle.getByText('6 / 7').waitFor()
    await page.goto('http://localhost:5080/#/pages/create/create')
    await page.locator('.system-card').filter({ hasText: '5R' }).click()
    await tap('开始车卡')
    const header = page.locator('.revised .book-toggle').first()
    await header.waitFor()
    assert.equal(await page.locator('.revised .entry').count(), 0)
    await header.click()
    const artificer = page.locator('.revised .entry').filter({ hasText: '奇械师' })
    await checkArt(artificer, '01')
    await artificer.locator('.inspect').click()
    await page.locator('.kw-portrait').waitFor()
    await preview('artificer')
    await tap('关闭全部')
    await artificer.locator('.r5-name').click()
    await header.click()
    assert.match(await header.innerText(), /已选/)
    await page
      .locator('.revised .r5-name')
      .filter({ hasText: /^法师$/ })
      .click()
    await next()
    await pick('矮人')
    await next()
    await pick('农民')
    await identity('星图')
    await tap('按职业分配')
    await tap('三项各 +1')
    await next()
    const wizard = require('../../frontend/src/dnd5r/catalog.json').classes.find((c) => c.name === '法师')
    const spells = wizard.spells.slice(0, 6)
    await selectGroup('职业技能', '奥秘', '历史')
    await selectGroup('职业戏法', ...wizard.cantrips.slice(0, 3))
    await selectGroup('法术书', ...spells)
    await selectGroup('已准备', ...spells.slice(0, 4))
    await next()
    await pick('金币 × 55', '金币 × 50')
    await review()
    await tap('法师 · 长休后调整准备法术')
    await page.locator('.prep .option').filter({ hasText: spells[0] }).click()
    await page.locator('.prep .option').filter({ hasText: spells[4] }).click()
    await tap('保存准备法术')
    await page.getByText('法师 · 长休后调整准备法术', { exact: true }).waitFor()
    assert.equal(card.sheet.spells.find((s) => s.name === spells[4]).note, '已准备')
    await tap('升级')
    await page.locator('.level-up .block').filter({ hasText: '学者' }).locator('.pick').first().click()
    const book = page.locator('.level-up .block').filter({ hasText: '抄录法术' }).locator('.pick')
    await book.first().click()
    await book.nth(1).click()
    const prepared = page.locator('.level-up .block').filter({ hasText: '准备法术' }).locator('.pick:not(.active)')
    await prepared.first().click()
    await tap('保存升级')
    await page.getByText('Lv.2', { exact: true }).waitFor()
    assert.equal(card.sheet.spells.filter((s) => s.note === '已准备').length, 5)
    assert.equal(card.sheet.spells.filter((s) => s.note === '法术书').length, 3)
    assert.deepEqual(errors, [])
    await tap('升级')
    await tap('+ 新增兼职')
    await page.locator('.level-up .book-toggle').first().click()
    await page.locator('.level-up .entry').filter({ hasText: '奇械师' }).first().click()
    await page.locator('.level-up .title').filter({ hasText: '奇械师' }).waitFor()
    for (const section of await page.locator('.level-up .block').all()) {
      const count = Number((await section.locator('.heading').innerText()).split('/').pop())
      for (let i = 0; i < count; i++) await section.locator('.pick:not(.active)').first().click()
    }
    await tap('保存升级')
    await page.getByText('Lv.3', { exact: true }).waitFor()
    await page.reload()
    await page.getByText('奇械师 · 长休后调整准备法术', { exact: true }).waitFor()
    assert.equal(card.sheet.featureChoices['5r:level:奇械师'], '1')
    assert.ok(!card.subclassName)
    assert.equal(card.sheet.spells.filter((s) => s.note === '已准备').length, 5)
    assert.equal(card.sheet.spells.filter((s) => s.note === '奇械师 · 已准备').length, 2)
    if (api) {
      const headers = { Authorization: 'Bearer ' + token }
      const endpoint = api + '/api/characters/' + card.id
      const expectedUpdatedAt = card.updatedAt
      const reject = async (data) =>
        assert.equal(
          (await page.request.put(endpoint, { headers, data: { expectedUpdatedAt, ...data } })).status(),
          400
        )
      await reject({ subclassName: '剑咏者' })
      await reject({ resourceChanges: { 'dice:8': 2 } })
      await reject({
        sheet: { ...card.sheet, featureChoices: { ...card.sheet.featureChoices, '5r:level:奇械师': '2' } },
      })
      await reject({
        level: 4,
        sheet: { ...card.sheet, featureChoices: { ...card.sheet.featureChoices, '5r:level:野蛮人': '1' } },
      })
      await reject({ level: 4, sheet: card.sheet, subclassName: '炼金师' })
    }
    await tap('升级')
    const paths = page.locator('.level-up .block').filter({ hasText: '子职' }).first()
    await paths.locator('.book-toggle').filter({ hasText: '费伦英雄' }).click()
    const singer = paths.locator('.entry').filter({ hasText: '剑咏者' })
    await checkArt(singer, '85')
    await preview('bladesinger')
    await singer.locator('.r5-name').click()
    await page
      .locator('.level-up .block')
      .filter({ hasText: '战歌训练' })
      .filter({ has: page.locator('.heading').filter({ hasText: '战歌训练' }) })
      .locator('.pick')
      .first()
      .click()
    await book.first().click()
    await book.nth(1).click()
    await prepared.first().click()
    await tap('保存升级')
    await page.getByText('Lv.4', { exact: true }).waitFor()
    assert.equal(card.subclassName, '剑咏者')
    assert.equal(card.sheet.featureChoices['5r:level:奇械师'], '1')
    assert.equal(card.sheet.spells.filter((s) => s.note === '奇械师 · 已准备').length, 2)
    assert.deepEqual(errors, [])
    await page.goto('http://localhost:5080/#/pages/create/create')
    await page.locator('.system-card').filter({ hasText: '5R' }).click()
    await tap('开始车卡')
    await page
      .locator('.revised .r5-name')
      .filter({ hasText: /^战士$/ })
      .click()
    await next()
    await pick('矮人')
    await next()
    await page.locator('.revised input').first().fill('魔宠密友')
    await page.locator('.revised .book-toggle').first().click()
    await page.locator('.revised .entry').filter({ hasText: '魔宠训练家' }).click()
    await identity('猫语')
    await tap('按职业分配')
    await tap('推荐 +2 / +1')
    await next()
    await selectGroup('背景工具', '骰子')
    await selectGroup('职业技能', '运动', '察觉')
    await selectGroup('战斗风格', '防御')
    await selectGroup('武器精通', '巨剑', '标枪', '链枷')
    await selectGroup('魔宠密友 · 施法属性', '智力')
    await next()
    await page.locator('.revised .tile').filter({ hasText: '链甲、' }).first().click()
    await tap('金币 × 50')
    await review()
    const expandPet = () => battle.getByText(/展开伙伴与召唤/).click()
    await expandPet()
    await tap('寻获魔宠 · 魔宠密友')
    const pet = battle.locator('.health').filter({ hasText: '猫 · AC' })
    await pet.getByText(/4 \/ 4/).waitFor()
    await pet.locator('input').fill('2')
    await tap('扣除')
    await pet.getByText(/2 \/ 4/).waitFor()
    await tap('撤销上次')
    await pet.getByText(/4 \/ 4/).waitFor()
    await page.reload()
    await expandPet()
    await pet.getByText(/4 \/ 4/).waitFor()
    await preview('pet')
    await battle.getByText(/展开条件触发/).click()
    await tap('魔宠协助')
    await battle.getByText(/本次检定具有优势/).waitFor()
    assert.equal(card.sheet.resourceValues.friend, 1)
    assert.deepEqual(errors, [])
    console.log('DND5R H5 passed')
  } catch (error) {
    console.log(errors, (await page.locator('body').innerText()).slice(-600))
    throw error
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
