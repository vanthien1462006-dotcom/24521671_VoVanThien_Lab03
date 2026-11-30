import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import { createReelRouter } from './reelRoutes.js'

async function withServer(model, run) {
  const app = express()
  app.use('/api/v2/reels', createReelRouter({ ReelModel: model }))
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

test('endorsement uses atomic $inc and returns the updated document', async () => {
  let called
  const ReelModel = {
    findByIdAndUpdate: async (...args) => { called = args; return { _id: args[0], endorsements: 8 } },
  }
  await withServer(ReelModel, async (base) => {
    const response = await fetch(`${base}/api/v2/reels/507f1f77bcf86cd799439011/endorse`, { method: 'PATCH' })
    assert.equal(response.status, 200)
    assert.equal((await response.json()).endorsements, 8)
  })
  assert.deepEqual(called, ['507f1f77bcf86cd799439011', { $inc: { endorsements: 1 } }, { new: true, runValidators: true }])
})

test('unknown and malformed ids return 404 and 400', async () => {
  await withServer({ findByIdAndUpdate: async () => null }, async (base) => {
    const missing = await fetch(`${base}/api/v2/reels/507f1f77bcf86cd799439011/endorse`, { method: 'PATCH' })
    assert.equal(missing.status, 404)
    const malformed = await fetch(`${base}/api/v2/reels/not-an-id/endorse`, { method: 'PATCH' })
    assert.equal(malformed.status, 400)
  })
})
