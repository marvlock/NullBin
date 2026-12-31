import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { pasteToSql } from '../scripts/export-mongo.mjs'
import { decryptData, encryptData, packPayload, unpackPayload } from '../src/lib/crypto.ts'
import { MAX_CONTENT_BYTES, parsePasteRequest } from '../src/lib/paste-request.ts'

const valid = { content: 'AAAA', language: 'text', expiry: '1h', iv: 'A'.repeat(16) }

test('a maximum-size paste round-trips and passes validation', async () => {
  const payload = { title: 'naïve "file"\n.txt', content: '\n'.repeat(MAX_CONTENT_BYTES) }
  const { encryptedData, key, iv } = await encryptData(packPayload(payload))
  assert.ok(!('error' in parsePasteRequest({ ...valid, content: encryptedData, iv })))
  assert.deepEqual(unpackPayload(await decryptData({ encryptedData, key, iv }), 2), payload)
})

test('password pastes need the right password', async () => {
  const { encryptedData, iv, salt } = await encryptData(packPayload({ title: '', content: 'hi' }), 'pw')
  const params = { encryptedData, iv, salt, key: 'password-protected' }
  assert.equal(unpackPayload(await decryptData({ ...params, password: 'pw' }), 2).content, 'hi')
  await assert.rejects(decryptData({ ...params, password: 'nope' }), /Incorrect password/)
  assert.ok(!('error' in parsePasteRequest({ ...valid, content: encryptedData, iv, salt })))
})

test('old links without a version are plain content', () => {
  assert.deepEqual(unpackPayload('{"a":1}\nb'), { title: '', content: '{"a":1}\nb' })
})

test('malformed requests are rejected', () => {
  assert.ok(!('error' in parsePasteRequest(valid)))
  const bad = [null, 'x', { ...valid, expiry: '2y' }, { ...valid, expiry: undefined }, { ...valid, content: '<b>' },
    { ...valid, content: 'A'.repeat(3_000_000) }, { ...valid, iv: 'AA' }, { ...valid, salt: 5 }, { ...valid, language: '../x' }]
  for (const body of bad) assert.ok('error' in parsePasteRequest(body), JSON.stringify(body)?.slice(0, 80))
})

test('MongoDB export produces valid SQL and can be re-run', () => {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('../migrations/0001_create_pastes.sql', import.meta.url), 'utf8'))
  const content = 'QUJD'.repeat(100_000)
  const sql = pasteToSql({ id: 'abc', title: "it's; --\n'", content, language: 'text', createdAt: 1, expiresAt: new Date(5), iv: 'AAAA', passwordProtected: false, viewCount: 3 })
  assert.ok(sql.split('\n').every((line: string) => line.length < 100_000))
  db.exec(sql)
  db.exec(sql)
  const row = db.prepare('SELECT * FROM pastes').get()!
  assert.equal(row.content, content)
  assert.equal(row.title, "it's; --\n'")
  assert.equal(row.expires_at, 5)
})
