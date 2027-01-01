import assert from 'node:assert/strict'
import test from 'node:test'
import { decryptData, encryptData, packPayload, unpackPayload } from '../src/lib/crypto.ts'
import { MAX_CONTENT_BYTES, parsePasteRequest } from '../src/lib/paste-request.ts'

const valid = { content: 'AAAA', language: 'text', expiry: '1h', iv: 'A'.repeat(16) }

test('a maximum-size paste round-trips and passes validation', async () => {
  const payload = { title: 'naïve "file"\n.txt', content: '\n'.repeat(MAX_CONTENT_BYTES) }
  const { encryptedData, key, iv } = await encryptData(packPayload(payload))
  assert.ok(!('error' in parsePasteRequest({ ...valid, content: encryptedData, iv })))
  assert.deepEqual(unpackPayload(await decryptData({ encryptedData, key, iv })), payload)
})

test('password pastes need the right password', async () => {
  const { encryptedData, iv, salt } = await encryptData(packPayload({ title: '', content: 'hi' }), 'pw')
  const params = { encryptedData, iv, salt, key: 'password-protected' }
  assert.equal(unpackPayload(await decryptData({ ...params, password: 'pw' })).content, 'hi')
  await assert.rejects(decryptData({ ...params, password: 'nope' }), /Incorrect password/)
  assert.ok(!('error' in parsePasteRequest({ ...valid, content: encryptedData, iv, salt })))
})

test('malformed requests are rejected', () => {
  assert.ok(!('error' in parsePasteRequest(valid)))
  const bad = [null, 'x', { ...valid, expiry: '2y' }, { ...valid, expiry: undefined }, { ...valid, content: '<b>' },
    { ...valid, content: 'A'.repeat(3_000_000) }, { ...valid, iv: 'AA' }, { ...valid, salt: 5 }, { ...valid, language: '../x' }]
  for (const body of bad) assert.ok('error' in parsePasteRequest(body), JSON.stringify(body)?.slice(0, 80))
})
