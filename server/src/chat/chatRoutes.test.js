import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import { createChatRouter } from './chatRoutes.js'
import { createVerifyFirebaseToken } from '../middleware/verifyFirebaseToken.js'

async function withServer(run) {
  let inserted
  const app = express()
  app.use(express.json())
  app.use('/api/v2/chat', createChatRouter({
    MessageModel: { create: async (value) => { inserted = value; return { ...value, _id: 'message-id' } } },
    verifyToken: (request, _response, next) => { request.user = { uid: 'verified-uid', name: 'Verified Name' }; next() },
  }))
  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  try {
    const { port } = server.address()
    await run(`http://127.0.0.1:${port}`, () => inserted)
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
}

test('creates a normalized message from verified identity only', async () => {
  await withServer(async (base, getInserted) => {
    const response = await fetch(`${base}/api/v2/chat/messages`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ roomId: ' Appeals ', text: ' Please review ', senderUid: 'spoofed', role: 'support' }),
    })
    assert.equal(response.status, 201)
    assert.deepEqual(getInserted(), { roomId: 'appeals', senderUid: 'verified-uid', senderName: 'Verified Name', role: 'member', text: 'Please review' })
  })
})

test('rejects invalid room and blank message without database write', async () => {
  await withServer(async (base, getInserted) => {
    const response = await fetch(`${base}/api/v2/chat/messages`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ roomId: '../bad', text: ' ' }),
    })
    assert.equal(response.status, 400)
    assert.equal(getInserted(), undefined)
  })
})

const post = (base, body, headers = {}) => fetch(`${base}/api/v2/chat/messages`, {
  method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body),
})

test('accepts both whitelisted rooms, trimmed and lowercased', async () => {
  for (const roomId of ['appeals', ' HEN-HO ']) {
    await withServer(async (base, getInserted) => {
      assert.equal((await post(base, { roomId, text: 'Hello' })).status, 201)
      assert.equal(getInserted().roomId, roomId.trim().toLowerCase())
    })
  }
})

test('rejects well-formed rooms that are not on the whitelist, with no database write', async () => {
  for (const roomId of ['telemetry', 'general', 'hen_ho', 'appeals-2', 'hen-ho-2', 'admin', 'a', '__proto__']) {
    await withServer(async (base, getInserted) => {
      const response = await post(base, { roomId, text: 'Hello' })
      assert.equal(response.status, 400, roomId)
      assert.equal(getInserted(), undefined, roomId)
    })
  }
})

test('rejects a missing or non-string room with no database write', async () => {
  for (const body of [{ text: 'Hello' }, { roomId: 5, text: 'Hello' }, { roomId: ['appeals'], text: 'Hello' }, { roomId: null, text: 'Hello' }]) {
    await withServer(async (base, getInserted) => {
      assert.equal((await post(base, body)).status, 400)
      assert.equal(getInserted(), undefined)
    })
  }
})

test('a request without a valid token gets 401 before anything is created', async () => {
  let created = 0
  const app = express()
  app.use(express.json())
  app.use('/api/v2/chat', createChatRouter({
    MessageModel: { create: async () => { created += 1; return {} } },
    verifyToken: createVerifyFirebaseToken({
      auth: { verifyIdToken: async (token) => { if (token === 'bad') throw new Error('invalid token'); return { uid: token } } },
    }),
  }))
  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  try {
    const base = `http://127.0.0.1:${server.address().port}`
    assert.equal((await post(base, { roomId: 'appeals', text: 'Hello' })).status, 401)
    assert.equal((await post(base, { roomId: 'appeals', text: 'Hello' }, { Authorization: 'Bearer bad' })).status, 401)
    assert.equal((await post(base, { roomId: 'telemetry', text: 'Hello' })).status, 401)
    assert.equal(created, 0)
    assert.equal((await post(base, { roomId: 'appeals', text: 'Hello' }, { Authorization: 'Bearer good-uid' })).status, 201)
    assert.equal(created, 1)
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
})
