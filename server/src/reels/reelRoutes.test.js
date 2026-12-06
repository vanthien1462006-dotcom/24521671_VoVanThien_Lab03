import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import { createReelRouter } from './reelRoutes.js'
import { createVerifyFirebaseToken } from '../middleware/verifyFirebaseToken.js'
import { computeVoterHash } from './voterHash.js'

const REEL_ID = '507f1f77bcf86cd799439011'
const INC_ARGS = [{ $inc: { endorsements: 1 } }, { new: true, runValidators: true }]

/** Real token middleware over a fake auth service: "Bearer <uid>" signs in as that uid. */
const verifyToken = createVerifyFirebaseToken({
  auth: {
    verifyIdToken: async (token) => {
      if (token === 'bad') throw new Error('invalid token')
      return { uid: token }
    },
  },
})

/** In-memory stand-ins that mimic the unique index and the atomic counter. */
function createFakes({ reelExists = true, incResult, incError, createError } = {}) {
  const calls = { exists: 0, create: [], update: [], deleted: [] }
  const keys = new Set()
  let endorsements = 0
  const ReelModel = {
    exists: async () => { calls.exists += 1; return reelExists ? { _id: REEL_ID } : null },
    findByIdAndUpdate: async (...args) => {
      calls.update.push(args)
      if (incError) throw incError
      if (incResult === null) return null
      endorsements += 1
      return { _id: args[0], endorsements }
    },
    find: () => ({ sort: () => ({ lean: async () => [{ _id: REEL_ID, endorsements }] }) }),
  }
  const SignatureModel = {
    create: async (doc) => {
      calls.create.push(doc)
      if (createError) throw createError
      const key = `${doc.reelId}:${doc.voterHash}`
      if (keys.has(key)) throw Object.assign(new Error('E11000 duplicate key error'), { code: 11000 })
      keys.add(key)
      return { _id: `sig-${keys.size}`, ...doc }
    },
    deleteOne: async (filter) => { calls.deleted.push(filter); return { deletedCount: 1 } },
  }
  return { ReelModel, SignatureModel, calls, count: () => endorsements }
}

async function withServer(fakes, run, { captureIp } = {}) {
  const app = express()
  const guard = captureIp ? (request, response, next) => { captureIp.ip = request.ip; next() } : (_q, _r, next) => next()
  app.use('/api/v2/reels', guard, createReelRouter({ ReelModel: fakes.ReelModel, SignatureModel: fakes.SignatureModel, verifyToken }))
  app.use((error, _request, response, _next) => response.status(500).json({ error: error.message }))
  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  try {
    const { port } = server.address()
    return await run(`http://127.0.0.1:${port}`)
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
}

const authed = (uid = 'voter-1') => ({ method: 'PATCH', headers: { Authorization: `Bearer ${uid}` } })

test('GET stays public and lists reels', async () => {
  await withServer(createFakes(), async (base) => {
    const response = await fetch(`${base}/api/v2/reels`)
    assert.equal(response.status, 200)
    assert.equal((await response.json()).length, 1)
  })
})

test('PATCH and POST without a valid token return 401 before any database call', async () => {
  const fakes = createFakes()
  await withServer(fakes, async (base) => {
    for (const [method, path] of [['PATCH', 'endorse'], ['POST', 'signatures']]) {
      const missing = await fetch(`${base}/api/v2/reels/${REEL_ID}/${path}`, { method })
      assert.equal(missing.status, 401)
      const bad = await fetch(`${base}/api/v2/reels/${REEL_ID}/${path}`, { method, headers: { Authorization: 'Bearer bad' } })
      assert.equal(bad.status, 401)
    }
  })
  assert.equal(fakes.calls.exists, 0)
  assert.deepEqual(fakes.calls.create, [])
  assert.deepEqual(fakes.calls.update, [])
})

test('a malformed id returns 400 and creates nothing', async () => {
  const fakes = createFakes()
  await withServer(fakes, async (base) => {
    const response = await fetch(`${base}/api/v2/reels/not-an-id/endorse`, authed())
    assert.equal(response.status, 400)
  })
  assert.deepEqual(fakes.calls.create, [])
})

test('an unknown reel returns 404 and no signature is inserted', async () => {
  const fakes = createFakes({ reelExists: false })
  await withServer(fakes, async (base) => {
    const response = await fetch(`${base}/api/v2/reels/${REEL_ID}/endorse`, authed())
    assert.equal(response.status, 404)
  })
  assert.deepEqual(fakes.calls.create, [])
  assert.deepEqual(fakes.calls.update, [])
})

test('endorsing inserts one hashed signature, then increments atomically and returns the reel', async () => {
  const fakes = createFakes()
  const seen = {}
  await withServer(fakes, async (base) => {
    const response = await fetch(`${base}/api/v2/reels/${REEL_ID}/endorse`, authed('uid-7'))
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { _id: REEL_ID, endorsements: 1 })
  }, { captureIp: seen })
  assert.deepEqual(fakes.calls.create, [{ reelId: REEL_ID, voterHash: computeVoterHash(seen.ip, 'uid-7') }])
  assert.deepEqual(fakes.calls.update, [[REEL_ID, ...INC_ARGS]])
  assert.deepEqual(fakes.calls.deleted, [])
})

test('the stored signature never contains the raw ip or uid', async () => {
  const fakes = createFakes()
  await withServer(fakes, async (base) => {
    await fetch(`${base}/api/v2/reels/${REEL_ID}/endorse`, authed('uid-secret'))
  })
  const stored = JSON.stringify(fakes.calls.create)
  assert.ok(!stored.includes('uid-secret'))
  assert.match(fakes.calls.create[0].voterHash, /^[0-9a-f]{64}$/)
})

test('a second endorsement by the same voter returns 409 and does not increment again', async () => {
  const fakes = createFakes()
  await withServer(fakes, async (base) => {
    assert.equal((await fetch(`${base}/api/v2/reels/${REEL_ID}/endorse`, authed())).status, 200)
    const second = await fetch(`${base}/api/v2/reels/${REEL_ID}/endorse`, authed())
    assert.equal(second.status, 409)
    assert.deepEqual(await second.json(), { error: 'Already endorsed' })
  })
  assert.equal(fakes.calls.update.length, 1)
  assert.equal(fakes.count(), 1)
  assert.deepEqual(fakes.calls.deleted, [])
})

test('POST /signatures shares the handler: same success, same 409', async () => {
  const fakes = createFakes()
  await withServer(fakes, async (base) => {
    const post = { method: 'POST', headers: { Authorization: 'Bearer voter-1' } }
    const first = await fetch(`${base}/api/v2/reels/${REEL_ID}/signatures`, post)
    assert.equal(first.status, 200)
    assert.equal((await first.json()).endorsements, 1)
    assert.equal((await fetch(`${base}/api/v2/reels/${REEL_ID}/signatures`, post)).status, 409)
    assert.equal((await fetch(`${base}/api/v2/reels/${REEL_ID}/endorse`, authed())).status, 409)
  })
  assert.equal(fakes.count(), 1)
})

test('different voters each add exactly one endorsement', async () => {
  const fakes = createFakes()
  await withServer(fakes, async (base) => {
    assert.equal((await fetch(`${base}/api/v2/reels/${REEL_ID}/endorse`, authed('a'))).status, 200)
    assert.equal((await fetch(`${base}/api/v2/reels/${REEL_ID}/endorse`, authed('b'))).status, 200)
  })
  assert.equal(fakes.count(), 2)
})

test('20 concurrent endorsements by one voter increment exactly once', async () => {
  const fakes = createFakes()
  await withServer(fakes, async (base) => {
    const responses = await Promise.all(
      Array.from({ length: 20 }, () => fetch(`${base}/api/v2/reels/${REEL_ID}/endorse`, authed('same-voter'))),
    )
    const statuses = responses.map((response) => response.status)
    assert.equal(statuses.filter((status) => status === 200).length, 1)
    assert.equal(statuses.filter((status) => status === 409).length, 19)
  })
  assert.equal(fakes.calls.update.length, 1)
  assert.equal(fakes.count(), 1)
})

test('if the reel disappears before the increment, the new signature is removed and 404 is returned', async () => {
  const fakes = createFakes({ incResult: null })
  await withServer(fakes, async (base) => {
    assert.equal((await fetch(`${base}/api/v2/reels/${REEL_ID}/endorse`, authed())).status, 404)
  })
  assert.deepEqual(fakes.calls.deleted, [{ _id: 'sig-1' }])
})

test('if the increment fails, the new signature is removed and the error is passed on', async () => {
  const fakes = createFakes({ incError: new Error('database down') })
  await withServer(fakes, async (base) => {
    const response = await fetch(`${base}/api/v2/reels/${REEL_ID}/endorse`, authed())
    assert.equal(response.status, 500)
    assert.equal((await response.json()).error, 'database down')
  })
  assert.deepEqual(fakes.calls.deleted, [{ _id: 'sig-1' }])
})

test('an unexpected signature insert error returns 500 and never increments', async () => {
  const fakes = createFakes({ createError: new Error('write failed') })
  await withServer(fakes, async (base) => {
    assert.equal((await fetch(`${base}/api/v2/reels/${REEL_ID}/endorse`, authed())).status, 500)
  })
  assert.deepEqual(fakes.calls.update, [])
  assert.deepEqual(fakes.calls.deleted, [])
})
