import test from 'node:test'
import assert from 'node:assert/strict'
import { endorseReel, fetchReels } from './reels.js'

function recorder(status, body = {}) {
  const calls = []
  const fetchFn = async (url, options) => {
    calls.push({ url, options })
    return { ok: status >= 200 && status < 300, status, json: async () => body }
  }
  return { calls, fetchFn }
}

test('endorseReel sends PATCH with a Bearer token and the abort signal', async () => {
  const { calls, fetchFn } = recorder(200, { _id: 'r1', endorsements: 4 })
  const controller = new AbortController()
  await endorseReel({ id: 'r1', idToken: 'token-abc', signal: controller.signal, fetchFn })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, '/api/v2/reels/r1/endorse')
  assert.equal(calls[0].options.method, 'PATCH')
  assert.equal(calls[0].options.signal, controller.signal)
  assert.equal(calls[0].options.headers.Authorization, 'Bearer token-abc')
  assert.equal(calls[0].options.headers.Accept, 'application/json')
})

test('endorseReel encodes the reel id in the path', async () => {
  const { calls, fetchFn } = recorder(200, {})
  await endorseReel({ id: 'a/b c', idToken: 't', fetchFn })
  assert.equal(calls[0].url, '/api/v2/reels/a%2Fb%20c/endorse')
})

test('a 200 answer returns the updated reel', async () => {
  const { fetchFn } = recorder(200, { _id: 'r1', endorsements: 4 })
  assert.deepEqual(await endorseReel({ id: 'r1', idToken: 't', fetchFn }), {
    reel: { _id: 'r1', endorsements: 4 },
    alreadyEndorsed: false,
  })
})

test('a 409 answer is not an error: it means the user already endorsed', async () => {
  const { fetchFn } = recorder(409, { error: 'Already endorsed' })
  assert.deepEqual(await endorseReel({ id: 'r1', idToken: 't', fetchFn }), { reel: null, alreadyEndorsed: true })
})

test('other failures throw an error that names the status', async () => {
  for (const status of [400, 401, 404, 500]) {
    const { fetchFn } = recorder(status)
    await assert.rejects(endorseReel({ id: 'r1', idToken: 't', fetchFn }), new RegExp(String(status)))
  }
})

test('a missing id or token throws before any request is made', async () => {
  const { calls, fetchFn } = recorder(200)
  await assert.rejects(endorseReel({ id: 'r1', idToken: '', fetchFn }), TypeError)
  await assert.rejects(endorseReel({ id: '', idToken: 't', fetchFn }), TypeError)
  await assert.rejects(endorseReel({ idToken: 't', fetchFn }), TypeError)
  assert.equal(calls.length, 0)
})

test('an aborted request surfaces AbortError unchanged', async () => {
  const fetchFn = async () => { throw new DOMException('aborted', 'AbortError') }
  await assert.rejects(endorseReel({ id: 'r1', idToken: 't', fetchFn }), { name: 'AbortError' })
})

test('fetchReels accepts an array or an object with a reels array and rejects failed answers', async () => {
  assert.deepEqual(await fetchReels({ fetchFn: recorder(200, [{ _id: 'a' }]).fetchFn }), [{ _id: 'a' }])
  assert.deepEqual(await fetchReels({ fetchFn: recorder(200, { reels: [{ _id: 'b' }] }).fetchFn }), [{ _id: 'b' }])
  await assert.rejects(fetchReels({ fetchFn: recorder(503).fetchFn }), /503/)
})
