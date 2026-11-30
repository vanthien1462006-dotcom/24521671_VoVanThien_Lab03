import test from 'node:test'
import assert from 'node:assert/strict'
import { createSupportMessageTool, validateSupportMessageInput } from './useWebMcpChatTools.js'

test('validates room and trims a support message', () => {
  assert.deepEqual(validateSupportMessageInput({ roomId: 'appeals', message: '  Please review  ' }), { roomId: 'appeals', message: 'Please review' })
  assert.equal(validateSupportMessageInput({ roomId: '../other', message: 'x' }), null)
  assert.equal(validateSupportMessageInput({ roomId: 'general', message: '  ' }), null)
  assert.equal(validateSupportMessageInput({ roomId: 'general', message: 'x'.repeat(2001) }), null)
})

test('canceling the confirmation does not fetch identity or write to the API', async () => {
  let tokenRequested = false
  let requestSent = false
  const tool = createSupportMessageTool({
    user: { getIdToken: async () => { tokenRequested = true; return 'token' } },
    confirmAction: () => false,
    sendMessage: async () => { requestSent = true },
  })
  assert.equal(await tool.execute({ roomId: 'appeals', message: 'Send this' }), 'Canceled. No message was sent.')
  assert.equal(tokenRequested, false)
  assert.equal(requestSent, false)
})

test('approval sends the exact validated payload with Firebase token and abort signal', async () => {
  let sent
  let prompt
  const controller = new AbortController()
  const tool = createSupportMessageTool({
    user: { getIdToken: async () => 'signed-token' },
    confirmAction: (message) => { prompt = message; return true },
    sendMessage: async (payload) => { sent = payload; return { _id: 'msg-9' } },
  })
  const result = await tool.execute({ roomId: 'general', message: '  Hello room  ' }, { signal: controller.signal })
  assert.equal(prompt, 'Approve posting this message to general?\n\nHello room')
  assert.deepEqual(sent, { roomId: 'general', message: 'Hello room', idToken: 'signed-token', signal: controller.signal })
  assert.deepEqual(result, { status: 'sent', messageId: 'msg-9', roomId: 'general' })
})
