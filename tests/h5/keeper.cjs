// Requires an isolated local Publish server and playwright-core. Creates temporary users.
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const { chromium } = require('playwright-core')
const base = new URL(process.argv[2] || 'http://127.0.0.1:5293')
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname))
const headers = (user) => ({ Authorization: 'Bearer ' + user.token })
const url = (path) => new URL(path, base).href
async function register(page) {
  const response = await page.request.post(url('/api/auth/register'), {
    data: { accountName: 'kp' + randomUUID().slice(0, 8), password: randomUUID() },
  })
  assert.equal(response.status(), 200)
  return response.json()
}
async function signIn(page, user) {
  await page.goto(url('/'))
  await page.evaluate(({ token, user }) => {
    localStorage.setItem('trpg_token', token)
    localStorage.setItem('trpg_draft_owner', user.id)
  }, user)
  await page.goto(url('/keeper/'))
  await page.getByText(user.user.nickName, { exact: true }).waitFor()
}
function wav() {
  const buffer = Buffer.alloc(560044)
  buffer.write('RIFF')
  buffer.writeUInt32LE(buffer.length - 8, 4)
  buffer.write('WAVEfmt ', 8)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(44100, 24)
  buffer.writeUInt32LE(88200, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(buffer.length - 44, 40)
  return { name: '雨.wav', mimeType: 'audio/wav', buffer }
}
async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
  const errors = []
  async function create() {
    const p = await browser.newPage({ viewport: { width: 1366, height: 800 } })
    p.setDefaultTimeout(6500)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('dialog', (d) => d.accept(d.defaultValue()))
    return p
  }
  try {
    const p = await create()
    const tap = (t) => p.getByText(t, { exact: true }).first().click()
    const example = p.locator('.book').filter({ hasText: '雾隐庄园' })
    await p.goto(base.href)
    await p.locator('.path').last().click()
    await example.getByText('开始主持').click()
    for (const name of ['跟随管家', '检查脚印', '带走地图'])
      await p.locator('.route button').filter({ hasText: name }).click()
    await p.locator('.outline button').filter({ hasText: '地下室地图' }).waitFor()
    await tap('开始战斗')
    await tap('开始行动')
    await p.locator('.combat.on input').nth(1).fill('7')
    await tap('下一位')
    await tap('下一位')
    await tap('d100')
    await p.locator('.roll').first().waitFor()
    await p.locator('.save').filter({ hasText: '本机已保存' }).waitFor()
    await p.reload()
    await example.getByText('编辑模组').click()
    await p.getByLabel('场景名').fill('后续改稿')
    await p.locator('.brand').click()
    await tap('继续主持')
    assert.equal(await p.locator('.combat.on input').nth(1).inputValue(), '7')
    assert.match(await p.locator('.reading').innerText(), /第 2 轮/)
    assert.match(await p.locator('.outline').innerText(), /抵达庄园/)
    await tap('保存并退出')
    const owner = await register(p),
      other = await register(p)
    await signIn(p, owner)
    const edit = p.locator('.book').filter({ hasText: '追书人' }).getByText('编辑模组')
    await edit.click()
    await p.locator('.tiptap').fill('朗读测试')
    await tap('批量录入章节')
    await p
      .locator('dialog[open] textarea')
      .fill('# 第一章\n## 调查现场\n钟声\n:::kp\n隐藏情报\n:::\n## 结局\n完')
    await p.locator('dialog[open] .primary').click()
    await p.locator('.scene.active').filter({ hasText: '调查现场' }).waitFor()
    await tap('文档')
    assert.match(await p.locator('.manuscript').innerText(), /朗读测试/)
    await tap('素材库')
    await tap('新建NPC')
    await p.getByLabel('素材名').fill('调查员')
    await p.locator('.sheet button').filter({ hasText: '关联到' }).click()
    await tap('音乐')
    await p.locator('.shelf input[type=file]').setInputFiles(wav())
    await p.locator('.sheet button').filter({ hasText: '关联到' }).click()
    await tap('试听')
    await p.locator('.track').waitFor()
    await p.locator('.save').filter({ hasText: '已同步' }).waitFor()
    const endpoint = url('/api/keeper/workspace')
    const get = async (user) => p.request.get(endpoint, { headers: headers(user) })
    assert.equal((await get(other)).status(), 204)
    assert.equal((await p.request.get(endpoint)).status(), 401)
    const { revision, document } = await (await get(owner)).json()
    const module = document.books.find((b) => b.name === '追书人')
    assert.equal(module.scenes.length, 3)
    assert.equal(module.scenes[1].assets.length, 2)
    assert.equal(module.scenes[1].secret, '隐藏情报')
    assert.ok(!module.scenes[1].text.includes('隐藏情报'))
    const media = module.library.find((a) => a.kind === '音乐').media
    const chunk = url('/api/keeper/media/' + media.id + '/1')
    assert.equal((await p.request.get(chunk, { headers: headers(other) })).status(), 404)
    assert.equal((await p.request.get(chunk, { headers: headers(owner) })).status(), 200)
    assert.equal(
      (
        await p.request.put(endpoint, { headers: headers(owner), data: { revision: revision - 1, document } })
      ).status(),
      409,
    )
    const fresh = await create()
    await signIn(fresh, owner)
    await fresh.locator('.book').filter({ hasText: '追书人' }).getByText('开始主持').click()
    await fresh.locator('.route button').first().click()
    await fresh.locator('.track').waitFor()
    await fresh.locator('.reading button').filter({ hasText: '调查员' }).waitFor()
    await fresh.getByText('保存并退出').click()
    const download = fresh.waitForEvent('download')
    await fresh.getByText('完整备份').click()
    const archive = await download
    await fresh.locator('input[type=file]').setInputFiles(await archive.path())
    await fresh.locator('.book').nth(3).waitFor()
    for (const [name, system, dice] of [
      ['调查员模组', '克苏鲁的呼唤 7版', '1d100'],
      ['冒险者模组', '龙与地下城 5版', '1d20'],
    ]) {
      await fresh.getByRole('button', { name: '新建模组' }).click()
      const modal = fresh.getByRole('dialog')
      await modal.getByLabel('模组名称').fill(name)
      const confirm = modal.getByText('创建并编辑')
      assert.ok(await confirm.isDisabled())
      await modal.getByLabel('规则系统').selectOption({ label: system })
      await confirm.click()
      await fresh.locator('header .truncate').filter({ hasText: name }).waitFor()
      await fresh.locator('.brand').click()
      const book = fresh.locator('.book').filter({ hasText: name })
      await book.getByText(system).waitFor()
      await book.getByText('开始主持').click()
      assert.equal(await fresh.locator('aside.properties input').first().inputValue(), dice)
      await fresh.getByText('保存并退出').click()
    }
    assert.deepEqual(errors, [])
    console.log(
      'Keeper passed: guest, combat, snapshots, documents, assets, audio, ZIP, account isolation and conflicts',
    )
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
