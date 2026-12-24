// Run against an isolated local API. Creates two players and a character.
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const base = new URL(process.argv[2] || 'http://127.0.0.1:5080')
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname))

async function api(path, token, method = 'GET', data, expected) {
  const response = await fetch(new URL('/api/' + path, base), {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(data),
  })
  const body = await response.text()
  if (expected) return assert.equal(response.status, expected, method + ' ' + path)
  assert.ok(response.ok, response.status + ' ' + body)
  return body && JSON.parse(body)
}

async function player() {
  const accountName = 'test' + randomUUID().slice(0, 8)
  return (await api('auth/register', null, 'POST', { accountName, password: randomUUID() })).token
}

async function run() {
  const owner = await player()
  const visitor = await player()
  const card = await api('characters', owner, 'POST', { name: 'Aria', systemCode: 'dnd5e', isFavorite: true })
  const path = 'characters/' + card.id
  const share = path + '/share'
  assert.ok(!card.shareId)
  await api(path + '/notes', owner, 'POST', { note: 'private note' })
  await api('characters/shared/' + card.id, null, 'GET', undefined, 404)
  await api(share, visitor, 'PUT', undefined, 404)
  const { shareId } = await api(share, owner, 'PUT')
  assert.ok(shareId)
  assert.equal((await api(share, owner, 'PUT')).shareId, shareId)
  const link = 'characters/shared/' + shareId
  const view = await api(link)
  assert.equal(view.name, card.name)
  assert.deepEqual(view.sheet, card.sheet)
  assert.deepEqual(view.logs, [])
  assert.equal(view.isFavorite, false)
  assert.equal((await api(link, visitor)).name, card.name)
  await api(path, visitor, 'GET', undefined, 404)
  await api(path, visitor, 'PUT', { name: 'No' }, 404)
  await api(path, visitor, 'DELETE', undefined, 404)
  await api(share, visitor, 'DELETE', undefined, 404)
  await api(path, owner, 'PUT', { name: 'New name' })
  assert.equal((await api(link)).name, 'New name')
  await api(share, owner, 'DELETE')
  await api(link, null, 'GET', undefined, 404)
  assert.notEqual((await api(share, owner, 'PUT')).shareId, shareId)
  await api(link, null, 'GET', undefined, 404)
  await api(path, owner, 'DELETE')
  console.log('Character sharing passed')
}

run().catch(error => { console.error(error); process.exitCode = 1 })
