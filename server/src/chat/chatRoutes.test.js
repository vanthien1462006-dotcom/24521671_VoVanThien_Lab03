import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import { createChatRouter } from './chatRoutes.js'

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
