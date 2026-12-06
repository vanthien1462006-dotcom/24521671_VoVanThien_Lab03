import test from 'node:test'
import assert from 'node:assert/strict'
import { createApprovalGate } from './approvalGate.js'

const details = (label = 'one') => ({ title: `Approve ${label}?`, payload: `payload ${label}` })

test('nothing is pending at first', () => {
  assert.equal(createApprovalGate().getPending(), null)
})

test('a request becomes pending at once and approval resolves it to true', async () => {
  const gate = createApprovalGate()
  const answer = gate.request(details())
  const pending = gate.getPending()
  assert.deepEqual(pending.details, details())
  assert.equal(typeof pending.id, 'string')
  gate.resolve(pending.id, true)
  assert.equal(await answer, true)
  assert.equal(gate.getPending(), null)
})

test('cancel resolves to false', async () => {
  const gate = createApprovalGate()
  const answer = gate.request(details())
  gate.resolve(gate.getPending().id, false)
  assert.equal(await answer, false)
})

test('only a literal true approves: any other value fails closed', async () => {
  for (const value of ['true', 'yes', 1, {}, undefined, null]) {
    const gate = createApprovalGate()
    const answer = gate.request(details())
    gate.resolve(gate.getPending().id, value)
    assert.equal(await answer, false, String(value))
  }
})

test('a new request while one is pending queues behind it, first in first out', async () => {
  const gate = createApprovalGate()
  const first = gate.request(details('first'))
  const second = gate.request(details('second'))
  const third = gate.request(details('third'))
  assert.equal(gate.getPending().details.payload, 'payload first')

  gate.resolve(gate.getPending().id, true)
  assert.equal(await first, true)
  assert.equal(gate.getPending().details.payload, 'payload second')

  gate.resolve(gate.getPending().id, false)
  assert.equal(await second, false)
  assert.equal(gate.getPending().details.payload, 'payload third')

  gate.resolve(gate.getPending().id, true)
  assert.equal(await third, true)
  assert.equal(gate.getPending(), null)
})

test('a queued request is not answered by resolving the one in front of it', async () => {
  const gate = createApprovalGate()
  gate.request(details('first'))
  const second = gate.request(details('second'))
  let settled = false
  second.then(() => { settled = true })
  gate.resolve(gate.getPending().id, true)
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(settled, false)
})

test('a stale or unknown id is ignored', async () => {
  const gate = createApprovalGate()
  const first = gate.request(details('first'))
  const second = gate.request(details('second'))
  const firstId = gate.getPending().id
  gate.resolve(firstId, true)
  await first
  gate.resolve(firstId, true)
  gate.resolve('unknown', true)
  assert.equal(gate.getPending().details.payload, 'payload second')
  gate.resolve(gate.getPending().id, false)
  assert.equal(await second, false)
  gate.resolve(firstId, true)
  assert.equal(gate.getPending(), null)
})

test('subscribers are told when a request arrives and when it is resolved', () => {
  const gate = createApprovalGate()
  let calls = 0
  gate.subscribe(() => { calls += 1 })
  gate.request(details())
  assert.equal(calls, 1)
  gate.resolve(gate.getPending().id, true)
  assert.equal(calls, 2)
  gate.resolve('stale', true)
  assert.equal(calls, 2)
})

test('unsubscribe stops notifications', () => {
  const gate = createApprovalGate()
  let calls = 0
  const unsubscribe = gate.subscribe(() => { calls += 1 })
  unsubscribe()
  gate.request(details())
  assert.equal(calls, 0)
  unsubscribe()
})

test('a throwing subscriber does not block the others or the resolution', async () => {
  const gate = createApprovalGate()
  let reached = false
  gate.subscribe(() => { throw new Error('listener failed') })
  gate.subscribe(() => { reached = true })
  const answer = gate.request(details())
  assert.equal(reached, true)
  gate.resolve(gate.getPending().id, true)
  assert.equal(await answer, true)
})

test('the pending snapshot is stable between changes, frozen, and detached from the caller object', () => {
  const gate = createApprovalGate()
  const input = details()
  gate.request(input)
  assert.equal(gate.getPending(), gate.getPending())
  assert.ok(Object.isFrozen(gate.getPending()))
  assert.ok(Object.isFrozen(gate.getPending().details))
  input.payload = 'changed after the request'
  assert.equal(gate.getPending().details.payload, 'payload one')
})

test('invalid details are rejected and never become pending', async () => {
  const gate = createApprovalGate()
  for (const value of [undefined, null, 'text', {}, { title: 'a' }, { payload: 'a' }, { title: 1, payload: 'a' }, { title: 'a', payload: 2 }]) {
    await assert.rejects(gate.request(value), TypeError)
  }
  assert.equal(gate.getPending(), null)
})

test('gates do not share state', () => {
  const first = createApprovalGate()
  const second = createApprovalGate()
  first.request(details())
  assert.equal(second.getPending(), null)
})
