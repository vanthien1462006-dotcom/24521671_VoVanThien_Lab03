import test from 'node:test'
import assert from 'node:assert/strict'
import { createApprovalGate } from './approvalGate.js'
import { requestApproval } from './requestApproval.js'

const details = { title: 'Approve this draft?', payload: 'exact payload' }

/** Waits for the gate to show a pending request, then answers it like the dialog would. */
async function answerPending(gate, approved) {
  for (let turn = 0; turn < 20 && gate.getPending() === null; turn += 1) await Promise.resolve()
  const pending = gate.getPending()
  assert.ok(pending, 'a request should be pending')
  gate.resolve(pending.id, approved)
  return pending
}

test('uses client.requestUserInteraction when it is a function, and shows the exact details in the gate', async () => {
  const gate = createApprovalGate()
  let callbackSeen = null
  const client = { requestUserInteraction: async (callback) => { callbackSeen = callback; return callback() } }
  const outcome = requestApproval(client, details, gate)
  const pending = await answerPending(gate, true)
  assert.equal(typeof callbackSeen, 'function')
  assert.deepEqual(pending.details, details)
  assert.equal(await outcome, true)
})

test('falls back to the gate when the client has no requestUserInteraction', async () => {
  for (const client of [undefined, null, {}, { requestUserInteraction: 'not a function' }]) {
    const gate = createApprovalGate()
    const outcome = requestApproval(client, details, gate)
    await answerPending(gate, true)
    assert.equal(await outcome, true)
  }
})

test('cancel returns false on both paths', async () => {
  const gate = createApprovalGate()
  const viaClient = requestApproval({ requestUserInteraction: (callback) => callback() }, details, gate)
  await answerPending(gate, false)
  assert.equal(await viaClient, false)

  const direct = requestApproval(undefined, details, gate)
  await answerPending(gate, false)
  assert.equal(await direct, false)
})

test('a client that throws or rejects gives false, and never opens the gate as a fallback', async () => {
  for (const requestUserInteraction of [
    () => { throw new Error('boom') },
    async () => { throw new Error('rejected') },
    () => Promise.reject(new DOMException('aborted', 'AbortError')),
  ]) {
    const gate = createApprovalGate()
    assert.equal(await requestApproval({ requestUserInteraction }, details, gate), false)
    assert.equal(gate.getPending(), null)
  }
})

test('the runtime value is never trusted: true without the human approving is still false', async () => {
  const gate = createApprovalGate()
  const client = { requestUserInteraction: async () => true }
  assert.equal(await requestApproval(client, details, gate), false)
  assert.equal(gate.getPending(), null)
})

test('a runtime that resolves with nothing after the human approved still counts as approved', async () => {
  const gate = createApprovalGate()
  const client = { requestUserInteraction: async (callback) => { await callback() } }
  const outcome = requestApproval(client, details, gate)
  await answerPending(gate, true)
  assert.equal(await outcome, true)
})

test('a runtime that fails after the human approved still gives false', async () => {
  const gate = createApprovalGate()
  const client = { requestUserInteraction: async (callback) => { await callback(); throw new Error('runtime failed') } }
  const outcome = requestApproval(client, details, gate)
  await answerPending(gate, true)
  assert.equal(await outcome, false)
})

test('a runtime that calls the callback twice opens only one dialog', async () => {
  const gate = createApprovalGate()
  let requests = 0
  const original = gate.request
  gate.request = (value) => { requests += 1; return original(value) }
  const client = { requestUserInteraction: async (callback) => { await Promise.all([callback(), callback()]) } }
  const outcome = requestApproval(client, details, gate)
  await answerPending(gate, true)
  assert.equal(await outcome, true)
  assert.equal(requests, 1)
})

test('a gate that rejects gives false', async () => {
  const gate = { request: () => Promise.reject(new Error('gate broke')) }
  assert.equal(await requestApproval(undefined, details, gate), false)
  assert.equal(await requestApproval({ requestUserInteraction: (callback) => callback() }, details, gate), false)
})

test('a missing or broken gate gives false', async () => {
  assert.equal(await requestApproval(undefined, details, undefined), false)
  assert.equal(await requestApproval(undefined, details, {}), false)
})

test('invalid details give false before the client or the gate is touched', async () => {
  let touched = 0
  const gate = { request: async () => { touched += 1; return true } }
  const client = { requestUserInteraction: async (callback) => { touched += 1; return callback() } }
  for (const value of [undefined, null, {}, { title: 'a' }, { title: 1, payload: 'b' }]) {
    assert.equal(await requestApproval(client, value, gate), false)
  }
  assert.equal(touched, 0)
})

test('the gate only approves on an explicit true', async () => {
  const gate = { request: async () => 'yes' }
  assert.equal(await requestApproval(undefined, details, gate), false)
})
