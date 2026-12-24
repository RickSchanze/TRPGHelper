// Node 24+: node tests/adminCharacters.cjs path/to/TRPGHelper.Api.dll
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const { randomUUID } = require('node:crypto')
const { mkdtempSync, rmSync } = require('node:fs')
const { resolve, join } = require('node:path')
const { tmpdir } = require('node:os')
const { DatabaseSync } = require('node:sqlite')
const { once } = require('node:events')
const dir = mkdtempSync(join(tmpdir(), 'trpg-admin-'))
const dbPath = join(dir, 'test.db')
const api = spawn('dotnet', [resolve(process.argv[2]), '--urls', 'http://127.0.0.1:0'], {
  cwd: dir,
  env: {
    ...process.env, ConnectionStrings__Default: 'Data Source=' + dbPath,
    Content__DataPath: resolve(__dirname, '../data'), Jwt__Key: randomUUID() + randomUUID(),
    Logging__LogLevel__Default: 'Warning', 'Logging__LogLevel__Microsoft.Hosting.Lifetime': 'Information',
  },
})
api.stderr.pipe(process.stderr)
let base
async function request(path, token, body, status = 200, method = body ? 'POST' : 'GET') {
  const res = await fetch(base + '/api/' + path, {
    method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    body: JSON.stringify(body),
  })
  const text = await res.text()
  assert.equal(res.status, status, path + ' ' + text.slice(0, 300))
  return text && JSON.parse(text)
}

async function run() {
  let output = ''
  for await (const chunk of api.stdout.iterator({ destroyOnReturn: false })) {
    output += chunk
    base = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
    if (base) break
  }
  assert.ok(base, output.slice(-800))
  api.stdout.resume()
  const login = { accountName: 'adminTest', password: randomUUID() }
  await request('auth/register', null, login)
  const db = new DatabaseSync(dbPath)
  db.prepare("UPDATE Users SET Role='admin' WHERE AccountName=?").run(login.accountName)
  db.close()
  const admin = (await request('auth/login', null, login)).token
  const player = (await request('auth/register', null, { accountName: 'playerOne', password: randomUUID() })).token
  await request('admin/characters', player, undefined, 403)
  for (const [systemCode, key, sep] of [['dnd5e', 'metamagic:3', '|'], ['dnd5r', '超魔法 · 术士 2级', '、']]) {
    const picks = name => name + sep + '瞬发法术'
    const card = await request('characters', player, {
      name: '术士' + systemCode, className: '术士', systemCode,
      sheet: { items: ['护符'], featureChoices: { [key]: picks('孪生法术'), other: '保留' } },
    }, 201)
    const path = 'admin/characters/' + card.id
    for (const keyword of ['playerOne', card.name]) {
      const list = await request('admin/characters?keyword=' + encodeURIComponent(keyword), admin)
      assert.ok(list.items.some(x => x.id === card.id))
    }
    const detail = await request(path, admin)
    assert.deepEqual(detail.magicKeys, [key])
    assert.ok(detail.metamagic.includes('远程法术'))
    const edit = name => ({ expectedUpdatedAt: detail.card.updatedAt, featureChoices: { [key]: picks(name) } })
    await request(path, player, edit('远程法术'), 403, 'PUT')
    for (const name of ['瞬发法术', '未知', '远程法术' + sep + '强效法术']) {
      await request(path, admin, edit(name), 400, 'PUT')
    }
    await request(path, admin, edit('远程法术'), 204, 'PUT')
    await request(path, admin, edit('强效法术'), 409, 'PUT')
    const saved = await request('characters/' + card.id, player)
    assert.deepEqual(saved.sheet, { ...card.sheet, featureChoices: { [key]: picks('远程法术'), other: '保留' } })
    assert.ok(saved.logs.some(l => /孪生法术.*远程法术/.test(l.note)))
    const skills = [{ name: '奥秘', value: 4 }]
    const spells = [{ name: '火球术', level: 3 }]
    await request(path, admin, { expectedUpdatedAt: saved.updatedAt, skills, spells }, 204, 'PUT')
    const updated = await request('characters/' + card.id, player)
    assert.deepEqual(updated.sheet, { ...saved.sheet, skills, spells })
  }
  console.log('Admin character checks passed')
}
const timeout = setTimeout(() => api.kill(), 60000)
run().finally(async () => {
  clearTimeout(timeout)
  if (api.exitCode === null && api.signalCode === null) {
    const exit = once(api, 'exit')
    api.kill()
    await exit
  }
  rmSync(dir, { recursive: true, force: true })
})
