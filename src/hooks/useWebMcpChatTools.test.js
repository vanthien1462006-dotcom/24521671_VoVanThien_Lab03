import test from 'node:test'
import assert from 'node:assert/strict'
import { createSupportMessageTool, validateSupportMessageInput } from './useWebMcpChatTools.js'
import { CHAT_ROOM_IDS } from '../data/chatRooms.js'

/** A gate that records what the human is asked and answers with a fixed decision. */
function gateAnswering(decision, seen = []) {
  return { seen, request: async (details) => { seen.push(details); return decision } }
}

function toolWith({ gate, onToken = () => {}, onSend = () => {} } = {}) {
  return createSupportMessageTool({
    user: { getIdToken: async () => { onToken(); return 'signed-token' } },
    gate,
    sendMessage: async (payload) => { onSend(payload); return { _id: 'msg-9' } },
  })
}

test('validates room and trims a support message', () => {
  assert.deepEqual(validateSupportMessageInput({ roomId: 'appeals', message: '  Please review  ' }), { roomId: 'appeals', message: 'Please review' })
  assert.equal(validateSupportMessageInput({ roomId: '../other', message: 'x' }), null)
  assert.equal(validateSupportMessageInput({ roomId: 'hen-ho', message: '  ' }), null)
  assert.equal(validateSupportMessageInput({ roomId: 'hen-ho', message: 'x'.repeat(2001) }), null)
  for (const roomId of ['telemetry', 'general']) assert.equal(validateSupportMessageInput({ roomId, message: 'x' }), null)
})

test('validation removes control and bidirectional control characters', () => {
  assert.deepEqual(validateSupportMessageInput({ roomId: 'hen-ho', message: 'Hi\u202e there\u0007' }), { roomId: 'hen-ho', message: 'Hi there' })
  assert.equal(validateSupportMessageInput({ roomId: 'hen-ho', message: '\u202e\u0007' }), null)
  assert.equal(validateSupportMessageInput({ roomId: 'hen-ho', message: 5 }), null)
  assert.equal(validateSupportMessageInput(null), null)
})

test('the input schema forbids extra properties and lists the allowed rooms', () => {
  const { inputSchema } = toolWith({ gate: gateAnswering(false) })
  assert.equal(inputSchema.additionalProperties, false)
  assert.deepEqual(inputSchema.required, ['roomId', 'message'])
  assert.deepEqual(inputSchema.properties.roomId.enum, ['appeals', 'hen-ho'])
  assert.deepEqual(inputSchema.properties.roomId.enum, [...CHAT_ROOM_IDS])
})

test('canceling the approval does not fetch identity or write to the API', async () => {
  let tokenRequested = false
  let requestSent = false
  const tool = toolWith({ gate: gateAnswering(false), onToken: () => { tokenRequested = true }, onSend: () => { requestSent = true } })
  assert.equal(await tool.execute({ roomId: 'appeals', message: 'Send this' }), 'Canceled. No message was sent.')
  assert.equal(tokenRequested, false)
  assert.equal(requestSent, false)
})

test('approval shows the exact room and message, then sends them with the Firebase token and abort signal', async () => {
  const seen = []
  let sent
  const controller = new AbortController()
  const tool = toolWith({ gate: gateAnswering(true, seen), onSend: (payload) => { sent = payload } })
  const result = await tool.execute({ roomId: 'hen-ho', message: '  Hello room  ' }, { signal: controller.signal })
  assert.equal(seen.length, 1)
  assert.ok(seen[0].title.includes('hen-ho'))
  assert.equal(seen[0].payload, 'Hello room')
  assert.deepEqual(sent, { roomId: 'hen-ho', text: 'Hello room', idToken: 'signed-token', signal: controller.signal })
  assert.deepEqual(result, { status: 'sent', messageId: 'msg-9', roomId: 'hen-ho' })
})

test('the tool never uses window.confirm or a confirmAction option', async () => {
  const original = globalThis.confirm
  let nativeCalls = 0
  globalThis.confirm = () => { nativeCalls += 1; return true }
  try {
    let requestSent = false
    const tool = createSupportMessageTool({
      user: { getIdToken: async () => 'token' },
      gate: gateAnswering(false),
      confirmAction: () => true,
      sendMessage: async () => { requestSent = true },
    })
    assert.equal(await tool.execute({ roomId: 'hen-ho', message: 'Hello' }), 'Canceled. No message was sent.')
    assert.equal(requestSent, false)
    assert.equal(nativeCalls, 0)
  } finally {
    if (original === undefined) delete globalThis.confirm
    else globalThis.confirm = original
  }
})

test('uses client.requestUserInteraction when the runtime supplies it', async () => {
  let used = false
  const client = { requestUserInteraction: async (callback) => { used = true; await callback() } }
  const tool = toolWith({ gate: gateAnswering(true) })
  assert.equal((await tool.execute({ roomId: 'hen-ho', message: 'Hello' }, client)).status, 'sent')
  assert.equal(used, true)
})

test('an approval step that breaks fails closed: no token lookup, no request', async () => {
  let tokenRequested = false
  let requestSent = false
  const gate = { request: async () => { throw new Error('dialog failed') } }
  const tool = toolWith({ gate, onToken: () => { tokenRequested = true }, onSend: () => { requestSent = true } })
  assert.equal(await tool.execute({ roomId: 'hen-ho', message: 'Hello' }), 'Canceled. No message was sent.')
  assert.equal(tokenRequested, false)
  assert.equal(requestSent, false)
})

test('invalid input and a missing sign-in are rejected before anyone is asked', async () => {
  const seen = []
  const tool = toolWith({ gate: gateAnswering(true, seen) })
  await assert.rejects(tool.execute({ roomId: '../x', message: 'Hello' }), TypeError)
  await assert.rejects(tool.execute({ roomId: 'hen-ho', message: '   ' }), TypeError)
  const signedOut = createSupportMessageTool({ user: null, gate: gateAnswering(true, seen), sendMessage: async () => ({}) })
  await assert.rejects(signedOut.execute({ roomId: 'hen-ho', message: 'Hello' }), /Sign in/)
  assert.deepEqual(seen, [])
})

test('a call cancelled before or while waiting does not fetch identity or send', async () => {
  let tokenRequested = false
  let requestSent = false
  const seen = []
  const tool = toolWith({ gate: gateAnswering(true, seen), onToken: () => { tokenRequested = true }, onSend: () => { requestSent = true } })

  const early = new AbortController()
  early.abort()
  await assert.rejects(tool.execute({ roomId: 'hen-ho', message: 'Hello' }, { signal: early.signal }), { name: 'AbortError' })
  assert.deepEqual(seen, [])

  const late = new AbortController()
  const slowGate = { request: async () => { late.abort(); return true } }
  const slowTool = toolWith({ gate: slowGate, onToken: () => { tokenRequested = true }, onSend: () => { requestSent = true } })
  await assert.rejects(slowTool.execute({ roomId: 'hen-ho', message: 'Hello' }, { signal: late.signal }), { name: 'AbortError' })
  assert.equal(tokenRequested, false)
  assert.equal(requestSent, false)
})
