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
  const steps = ['Class', 'Species', 'Lineage', 'Origin', 'Scores', 'Details', 'Gear'].map((kind, i) => ({
    id: '5r-' + kind.toLowerCase(),
    kind: 'revised' + kind,
    title: ['选择职业', '选择物种', '血系与传承', '决定背景', '决定属性', '技能与特性', '起始装备'][i],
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
          '/api/generator/roll': { total: 25, terms: [{ keptRolls: [20] }], detail: '20 + 5' },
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
      await page.locator('.hero-creation .panel').getByText(name, { exact: true }).first().click()
  }
  const selectGroup = async (title, ...names) => {
    const block = page.locator('.feature-block').filter({ has: page.locator('.bg-block-title').filter({ hasText: title + ' ·' }) })
    for (const name of names) await block.getByText(name, { exact: true }).first().click()
  }
  const identity = async name => {
    await page.locator('.bg-field').first().click()
    await page.locator('.align-name').filter({ hasText: '守序善良' }).click()
    await selectGroup('额外标准语言', '精灵语', '矮人语')
    await page.locator('.desc-name-row input').fill(name)
    await page.locator('.desc-field').filter({ hasText: '理想' }).locator('input').fill('守望故乡')
    await next()
  }
  const review = async () => {
    await page.locator('.equip-stats').waitFor()
    assert.equal(await page.locator('.equip-kit-on').count(), 2)
    await next()
    await page.locator('.battle').waitFor({ timeout: 10000 })
  }
  const checkArt = async (choice, id) => {
    const frame = choice.locator('.portrait, .class-cover')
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
      for (const selector of ['.wizard-dock .btn', '.class-detail, .bg-card-detail', '.adjust']) {
        const sizes = await page.locator(selector).evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect()))
        if (name === 'buy' && selector === '.adjust') assert.equal(sizes.length, 12)
        for (const size of sizes) assert.ok(size.width >= 44 && size.height >= 44, name + ' ' + selector + ' ' + width)
      }
      if (name === 'buy' || name === 'gear') {
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
        const end = await page.locator('.hero-creation .panel').last().boundingBox()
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
      const fighter = page.locator('.hero-creation .class-card').filter({ has: page.getByText('战士', { exact: true }) })
      await fighter.waitFor()
      assert.equal(await page.locator('.step-label').count(), 6)
      assert.match(await fighter.locator('.class-desc').innerText(), /回气/)
      assert.equal(await page.locator('.step-done').count(), 0)
      await portrait('jobs')
      const active = await page.locator('.class-selected').allTextContents()
      await fighter.locator('.feature-text .rule-link').filter({ hasText: '回气' }).click()
      await page.locator('.kw-body').filter({ hasText: /1d10[\s\S]*短休[\s\S]*长休/ }).waitFor()
      await preview('featureDetail')
      await tap('关闭全部')
      await page.locator('.kw-mask').waitFor({ state: 'hidden' })
      await fighter.locator('.class-detail').click()
      await page.locator('.kw-image').waitFor()
      await preview('classDetail')
      await page.locator('.kw-body .rd-grid').first().scrollIntoViewIfNeeded()
      await preview('classTable')
      await page.locator('.kw-body .rule-link').filter({ hasText: '生命骰' }).first().click()
      await page.locator('.kw-title').filter({ hasText: '生命骰' }).waitFor()
      await tap('关闭全部')
      await page.locator('.kw-mask').waitFor({ state: 'hidden' })
      assert.deepEqual(await page.locator('.class-selected').allTextContents(), active)
      await fighter.locator('.class-name').click()
    }
    await next()
    await portrait('species')
    await pick('龙裔')
    await next()
    const dragons = page.locator('.subrace-card')
    await dragons.first().waitFor()
    assert.equal(await dragons.count(), 10)
    const brass = dragons.filter({ hasText: '黄铜龙' })
    assert.match(await brass.innerText(), /沙漠/)
    assert.match(await brass.innerText(), /火焰吐息/)
    await portrait('lineage')
    await brass.locator('.bg-card-detail').click()
    await page.locator('.kw-body').filter({ hasText: '扮演灵感' }).waitFor()
    await tap('关闭全部')
    await page.locator('.kw-mask').waitFor({ state: 'hidden' })
    assert.equal(await page.locator('.subrace-selected').count(), 0)
    await pick('黄铜龙')
    await tap('上一步')
    await pick('精灵')
    await next()
    await page.locator('.subrace-card').first().waitFor()
    assert.equal(await page.locator('.step-label').count(), 7)
    await pick('木精灵')
    await tap('上一步')
    await pick('人类')
    await page.locator('.feature-block').filter({ hasText: '体型' }).waitFor()
    await pick('矮人')
    assert.equal(await page.locator('.feature-block').count(), 0)
    await next()
    await page.locator('.bg-card-desc').first().waitFor()
    await portrait('origins')
    await pick('农民')
    assert.match(await page.locator('.bg-card-selected').innerText(), /春耕/)
    assert.match(await page.locator('.bg-card-selected').innerText(), /生命值/)
    await identity('铜砧')
    await page.locator('.attr-card').first().waitFor()
    await page.reload()
    await page.locator('.attr-choice-title').filter({ hasText: '农民' }).waitFor()
    await tap('27 点购点')
    await portrait('buy')
    await tap('标准数组')
    const bonuses = page.locator('.bonus')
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
    await page.locator('.equip-kit-card').filter({ hasText: '链甲、' }).first().click()
    await tap('金币 × 50')
    await portrait('gear')
    await review()
    await page.getByText('铜砧', { exact: true }).first().waitFor()
    assert.equal(card.systemCode, 'dnd5r')
    assert.equal(card.sheet.personality.ideal, '守望故乡')
    assert.equal(card.sheet.combat.hitPoints, 15)
    assert.equal(card.sheet.combat.armorClass, 17)
    const battle = page.locator('.battle')
    await preview('battle')
    const gearPanel = page.locator('.arsenal')
    await gearPanel.locator('.attack').filter({ hasText: '巨剑' }).click()
    const attackDialog = gearPanel.locator('.cast-panel')
    await attackDialog.getByText('擦掠', { exact: true }).waitFor()
    await attackDialog.getByText(/展开战场条件/).click()
    await attackDialog.getByText('全身掩护', { exact: true }).click()
    await attackDialog.getByText(/无法直接指定目标/).waitFor()
    await attackDialog.getByText('无遮蔽', { exact: true }).click()
    await attackDialog.getByText(/收起战场条件/).click()
    await attackDialog.getByText('掷命中').click()
    await attackDialog.locator('.cast-roll-result').first().waitFor()
    if (!api) await attackDialog.getByText(/4d6.*重击/).first().waitFor()
    await preview('attack')
    if (!(await attackDialog.getByText(/未命中/).count())) {
      await attackDialog.getByText('掷伤害').click()
      await attackDialog.locator('.cast-roll-result').filter({ hasText: '挥砍伤害' }).waitFor()
    }
    await attackDialog.locator('.cast-close').click()
    await tap('背包与换装')
    await gearPanel.locator('.slot').filter({ hasText: '链甲' }).getByText('卸下').click()
    await gearPanel.locator('.line').filter({ hasText: '标枪' }).getByText('主手').click()
    await tap('保存装备')
    await gearPanel.locator('.attack').filter({ hasText: '标枪' }).waitFor()
    const unarmored = 10 + Math.floor((card.sheet.attributes.find(a => a.key === 'DEX').value - 10) / 2)
    assert.equal(card.sheet.combat.armorClass, unarmored)
    await page.reload()
    await gearPanel.locator('.attack').filter({ hasText: '标枪' }).waitFor()
    await gearPanel.scrollIntoViewIfNeeded()
    await preview('equipment')
    await gearPanel.locator('.attack').filter({ hasText: '徒手打击' }).click()
    await attackDialog.getByText('掷伤害').click()
    await attackDialog.locator('.cast-roll-result').filter({ hasText: '钝击伤害' }).waitFor()
    await attackDialog.locator('.cast-close').click()
    await tap('背包与换装')
    await tap('登记装备')
    await gearPanel.getByText('＋盾牌', { exact: true }).click()
    await gearPanel.locator('.line').filter({ hasText: '盾牌' }).getByText('副手').click()
    await gearPanel.locator('.slot').filter({ hasText: '盾牌' }).waitFor()
    await gearPanel.getByText('取消', { exact: true }).click()
    await gearPanel.locator('.attack').filter({ hasText: '标枪' }).waitFor()
    assert.equal(await gearPanel.locator('.slot').filter({ hasText: '盾牌' }).count(), 0)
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
    assert.equal(card.sheet.combat.armorClass, unarmored)
    await tap('背包与换装')
    await gearPanel.locator('.line').filter({ hasText: '链甲' }).getByText('穿上').click()
    await tap('保存装备')
    await gearPanel.getByText('背包与换装').waitFor()
    assert.equal(card.sheet.combat.armorClass, 17)
    assert.equal(card.sheet.resourceValues.hp, 20)
    await tap('升级')
    await page.locator('.level-up .path').first().waitFor()
    await preview('paths')
    const master = page.locator('.level-up .path').filter({ hasText: '战斗大师' })
    await master.locator('.inspect').click()
    await page.locator('.kw-body .rule-link').filter({ hasText: /^卓越战技$/ }).first().click()
    await page.locator('.kw-card:not(.kw-card-back) .kw-body').filter({ hasText: /四个d8卓越骰[\s\S]*豁免DC/ }).waitFor()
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
    await page.locator('.class-name').filter({ hasText: /^术士$/ }).click()
    await next()
    await pick('矮人')
    await next()
    await pick('农民')
    await identity('星火')
    await tap('按职业分配')
    await tap('三项各 +1')
    await next()
    await selectGroup('职业技能', '奥秘', '欺瞒')
    await selectGroup('职业戏法', '酸液飞溅', '剑刃防护', '颤栗之触', '舞光术')
    await selectGroup('准备一环法术', '燃烧之手', '侦测魔法')
    await next()
    await page.locator('.equip-kit-card').filter({ hasText: '金币 × 50' }).first().click()
    await page.locator('.equip-kit-card').filter({ hasText: '金币 × 50' }).last().click()
    await review()
    await tap('只看仪式法术（1）')
    assert.equal(await page.locator('.spell-item').count(), 1)
    await page.locator('.spell-item .rule-link').filter({ hasText: '侦测魔法' }).click()
    await page.locator('.rd-field').filter({ hasText: /仪式施法.*10 分钟.*不消耗法术位/ }).waitFor()
    await tap('关闭全部')
    await page.locator('.kw-mask').waitFor({ state: 'hidden' })
    await tap('显示全部法术')
    await tap('升级')
    const swap = page.locator('.level-up .swaps')
    const upgradeGroup = title => page.locator('.level-up .block').filter({
      has: page.locator('.heading').filter({ hasText: title }),
    })
    const checkColumns = async (grid, columns) => {
      const cells = await grid.locator(':scope > *').evaluateAll(nodes =>
        nodes.map(node => node.getBoundingClientRect().toJSON()))
      assert.ok(cells.length > columns)
      for (const [i, cell] of cells.entries()) {
        assert.ok(Math.abs(cell.width - cells[0].width) < 1)
        assert.equal(cell.x, cells[i % columns].x)
        assert.equal(cell.y, cells[i - i % columns].y)
      }
      assert.ok(cells[columns].y > cells[0].y)
    }
    const oldSpell = swap.getByText('一环 · 燃烧之手', { exact: true })
    const spellSwap = swap.locator('.swap').filter({ hasText: '一环 · 燃烧之手' })
    const incoming = upgradeGroup('换入法术')
    const added = upgradeGroup('新增法术')
    const charm = '魅惑类人'
    await oldSpell.click()
    await spellSwap.getByText(charm, { exact: true }).click()
    await spellSwap.getByText('燃烧之手 → 魅惑类人', { exact: true }).waitFor()
    await added.locator('.heading').filter({ hasText: '0 / 2' }).waitFor()
    assert.equal(await added.getByText(charm, { exact: true }).count(), 0)
    await spellSwap.getByText('重新选择').click()
    await incoming.locator('input').fill('魅惑')
    await spellSwap.getByText('不替换').click()
    await added.getByText(charm, { exact: true }).waitFor()
    assert.equal(await incoming.count(), 0)
    await oldSpell.click()
    await incoming.getByText(charm, { exact: true }).waitFor()
    const expansion = incoming.locator('.book-toggle').filter({ hasText: '珊娜萨' })
    await expansion.click()
    await checkColumns(incoming.locator('.book .spell-grid'), 2)
    await expansion.click()
    for (const [width, columns] of [[320, 2], [1280, 3], [390, 2]]) {
      await page.setViewportSize({ width, height: 844 })
      await page.waitForTimeout(200)
      await checkColumns(incoming.locator('.spell-grid').first(), columns)
      await incoming.locator('.heading').evaluate(node => window.scrollBy(0, node.getBoundingClientRect().top - 110))
      await preview('incoming' + width)
    }
    await incoming.getByText(charm, { exact: true }).click()
    await swap.getByText('戏法 · 酸液飞溅', { exact: true }).click()
    await upgradeGroup('换入戏法').getByText('火焰箭', { exact: true }).click()
    await swap.getByText('酸液飞溅 → 火焰箭', { exact: true }).waitFor()
    await checkColumns(added.locator('.spell-grid').first(), 2)
    await checkColumns(upgradeGroup('超魔法').locator('.spell-grid').first(), 2)
    await swap.scrollIntoViewIfNeeded()
    await preview('sorcererSwaps')
    for (const group of ['超魔法', '新增法术']) {
      const options = upgradeGroup(group).locator('.pick:not(.active)')
      await options.last().click()
      await options.last().click()
    }
    await tap('保存升级')
    await page.getByText('Lv.2', { exact: true }).waitFor()
    await page.reload()
    await page.locator('.spell-item').filter({ hasText: '火焰箭' }).waitFor()
    await gearPanel.locator('.attack').filter({ hasText: '术士法术攻击' }).click()
    await attackDialog.getByText('火焰箭', { exact:true }).first().click()
    await attackDialog.getByText('先天术法', { exact:true }).click()
    await attackDialog.getByText(/先天术法 · 获得优势/).waitFor()
    await attackDialog.getByText('掷伤害').click()
    await attackDialog.locator('.cast-roll-result').filter({hasText:'火焰伤害'}).waitFor()
    await preview('spellAttack')
    await attackDialog.locator('.cast-close').click()
    assert.equal(card.sheet.spells.filter((s) => s.note === '已准备').length, 4)
    assert(card.sheet.spells.some((s) => s.name === '魅惑类人'))
    assert(!card.sheet.spells.some((s) => ['燃烧之手', '酸液飞溅'].includes(s.name)))
    await page.goto('http://localhost:5080/#/pages/create/create')
    await page.locator('.system-card').filter({ hasText: '5R' }).click()
    await tap('开始车卡')
    const header = page.locator('.hero-creation .book-toggle').first()
    await header.waitFor()
    assert.equal(await page.locator('.book .class-card').count(), 0)
    await header.click()
    const artificer = page.locator('.book .class-card').filter({ hasText: '奇械师' })
    await checkArt(artificer, '01')
    await artificer.locator('.class-detail').click()
    await page.locator('.kw-portrait').waitFor()
    await preview('artificer')
    await tap('关闭全部')
    await artificer.locator('.class-name').click()
    await header.click()
    assert.match(await header.innerText(), /已选/)
    await page
      .locator('.class-name')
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
    await page.locator('.spell-card').filter({ hasText: '酸液飞溅' }).locator('.choice-details').first().click()
    await page.locator('.kw-body').filter({ hasText: /1d6点强酸伤害[\s\S]*戏法强化[\s\S]*4d6/ }).waitFor()
    const fields = page.locator('.kw-body .rd-field')
    assert.match(await fields.nth(0).innerText(), /类型\s*戏法/)
    assert.match(await fields.nth(1).innerText(), /资源\s*1 个动作/)
    await page.locator('.rd-heading').filter({ hasText: /^效果$/ }).waitFor()
    await preview('spellDetail')
    await tap('关闭全部')
    await page.locator('.kw-mask').waitFor({ state: 'hidden' })
    await page.setViewportSize({ width: 320, height: 640 })
    await page.locator('.spell-card').filter({ hasText: '剑刃防护' }).locator('.choice-details').first().click()
    await fields.nth(1).filter({ hasText: '1 个动作、专注' }).waitFor()
    assert(await fields.evaluateAll((rows) => rows.every((row) => row.scrollWidth <= row.clientWidth + 1)))
    await preview('concentration320')
    await tap('关闭全部')
    await page.locator('.kw-mask').waitFor({ state: 'hidden' })
    await page.setViewportSize({ width: 390, height: 844 })
    await selectGroup('职业戏法', ...wizard.cantrips.slice(0, 3))
    await selectGroup('法术书', ...spells)
    await selectGroup('已准备', ...spells.slice(0, 4))
    await next()
    await pick('金币 × 55', '金币 × 50')
    await review()
    await page.locator('.spell-item').filter({ hasText: '通晓语言' }).filter({ hasText: '仪式 · 需读书' }).waitFor()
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
    await page.locator('.sheet-paths').filter({ hasText: /剑咏者.*战歌训练/ }).waitFor()
    await tap('升级')
    const feats = upgradeGroup('专长')
    const grid = feats.locator('.r5-choice-grid').first()
    await grid.waitFor()
    for (const [width, columns] of [[1100, 3], [390, 2]]) {
      await page.setViewportSize({ width, height: 844 })
      await page.waitForTimeout(200)
      await checkColumns(grid, columns)
      await grid.evaluate(node => window.scrollBy(0, node.getBoundingClientRect().top - 115))
      await preview('feats' + width)
    }
    const elemental = feats.getByText('元素掌控', { exact: true }).first()
    await elemental.click()
    const dialog = page.locator('.feat-dialog')
    const confirm = dialog.getByText('确认选择')
    await dialog.getByText('感知').click()
    await confirm.click()
    await dialog.waitFor()
    await preview('featDialog')
    await dialog.getByText('取消').click()
    await elemental.click()
    assert.equal(await dialog.locator('.active').count(), 0)
    await dialog.getByText('智力').click()
    await dialog.getByText('火焰').click()
    await confirm.click()
    await book.first().click()
    await book.nth(1).click()
    await prepared.first().click()
    for (const group of await page.locator('.level-up > .block').all()) {
      if ((await group.locator('.heading').first().innerText()).includes('0 / 1')) await group.locator('.pick').first().click()
    }
    await tap('保存升级')
    await page.getByText('Lv.5', { exact: true }).waitFor()
    await page.reload()
    await page.locator('.sheet-feats').filter({ hasText: /法师 4级.*元素掌控.*智力 \+1.*火焰/ }).waitFor()
    await page.locator('.sheet-paths').scrollIntoViewIfNeeded()
    await preview('sheetFeats')
    await page.locator('.sheet-paths').filter({ hasText: /剑咏者.*战歌训练/ }).waitFor()
    assert.deepEqual(errors, [])
    await page.goto('http://localhost:5080/#/pages/create/create')
    await page.locator('.system-card').filter({ hasText: '5R' }).click()
    await tap('开始车卡')
    await page
      .locator('.class-name')
      .filter({ hasText: /^战士$/ })
      .click()
    await next()
    await pick('矮人')
    await next()
    await page.locator('.hero-creation input').first().fill('魔宠密友')
    await page.locator('.hero-creation .book-toggle').first().click()
    await page.locator('.bg-card').filter({ hasText: '魔宠训练家' }).click()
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
    await page.locator('.equip-kit-card').filter({ hasText: '链甲、' }).first().click()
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
