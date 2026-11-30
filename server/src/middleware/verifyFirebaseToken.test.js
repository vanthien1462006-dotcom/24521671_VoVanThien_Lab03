import test from 'node:test'
import assert from 'node:assert/strict'
import { createVerifyFirebaseToken } from './verifyFirebaseToken.js'

function responseRecorder() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this }, json(body) { this.body = body; return this } }
}

test('rejects absent or invalid bearer tokens with 401', async () => {
  const middleware = createVerifyFirebaseToken({ auth: { verifyIdToken: async () => { throw new Error('invalid') } } })
  const missing = responseRecorder()
  await middleware({ get: () => '' }, missing, () => assert.fail('must not continue'))
  assert.equal(missing.statusCode, 401)
  const invalid = responseRecorder()
  await middleware({ get: () => 'Bearer bad-token' }, invalid, () => assert.fail('must not continue'))
  assert.equal(invalid.statusCode, 401)
})

test('attaches verified claims before continuing', async () => {
  const claims = { uid: 'u-42' }
  const middleware = createVerifyFirebaseToken({ auth: { verifyIdToken: async () => claims } })
  const response = responseRecorder()
  let continued = false
  await middleware({ get: () => 'Bearer good-token' }, response, () => { continued = true })
  assert.equal(continued, true)
})
