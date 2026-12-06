import test from 'node:test'
import assert from 'node:assert/strict'
import { registerAgentTools } from './useAgentTools.js'
import { createApprovalGate } from './approvalGate.js'
import { demoReels } from '../data/demoReels.js'

function fakeModelContext(overrides = {}) {
  const registered = []
  return {
    registered,
    registerTool: (tool, options) => { registered.push({ tool, signal: options?.signal }) },
    ...overrides,
  }
}

const baseOptions = () => ({ reels: demoReels, dispatch: () => {}, gate: createApprovalGate() })

test('registers the three agent tools, each with its own AbortSignal', () => {
  const modelContext = fakeModelContext()
  registerAgentTools({ modelContext, ...baseOptions() })
  assert.deepEqual(modelContext.registered.map(({ tool }) => tool.name), ['queryEvidenceTelemetry', 'compareBanTimeline', 'draftCommunityAppeal'])
  for (const { signal } of modelContext.registered) {
    assert.ok(signal instanceof AbortSignal)
    assert.equal(signal.aborted, false)
  }
  assert.equal(new Set(modelContext.registered.map(({ signal }) => signal)).size, 3)
})

test('the cleanup aborts every registration', () => {
  const modelContext = fakeModelContext()
  const cleanup = registerAgentTools({ modelContext, ...baseOptions() })
  cleanup()
  assert.deepEqual(modelContext.registered.map(({ signal }) => signal.aborted), [true, true, true])
  cleanup()
})

test('with no WebMCP API it registers nothing and throws nothing', () => {
  for (const modelContext of [undefined, null]) {
    const cleanup = registerAgentTools({ modelContext, ...baseOptions() })
    assert.equal(typeof cleanup, 'function')
    cleanup()
  }
})

test('looks for document.modelContext first and navigator.modelContext as the fallback', () => {
  const viaDocument = fakeModelContext()
  const viaNavigator = fakeModelContext()
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  try {
    Object.defineProperty(globalThis, 'document', { value: { modelContext: viaDocument }, configurable: true })
    Object.defineProperty(globalThis, 'navigator', { value: { modelContext: viaNavigator }, configurable: true })
    registerAgentTools(baseOptions())
    assert.equal(viaDocument.registered.length, 3)
    assert.equal(viaNavigator.registered.length, 0)

    Object.defineProperty(globalThis, 'document', { value: {}, configurable: true })
    registerAgentTools(baseOptions())
    assert.equal(viaNavigator.registered.length, 3)
  } finally {
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument)
    else delete globalThis.document
    Object.defineProperty(globalThis, 'navigator', originalNavigator)
  }
})

test('a registration that fails is reported without stopping the others', async () => {
  const errors = []
  const registered = []
  const modelContext = {
    registerTool: (tool) => {
      if (tool.name === 'compareBanTimeline') return Promise.reject(new Error('register failed'))
      registered.push(tool.name)
      return undefined
    },
  }
  registerAgentTools({ modelContext, ...baseOptions(), onError: (error) => errors.push(error.message) })
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.deepEqual(registered, ['queryEvidenceTelemetry', 'draftCommunityAppeal'])
  assert.deepEqual(errors, ['register failed'])
})

test('a synchronous registration error is reported, not thrown', () => {
  const errors = []
  const modelContext = { registerTool: () => { throw new Error('sync failure') } }
  assert.doesNotThrow(() => registerAgentTools({ modelContext, ...baseOptions(), onError: (error) => errors.push(error.message) }))
  assert.deepEqual(errors, ['sync failure', 'sync failure', 'sync failure'])
})

test('the registered tools use the reels, dispatch and gate it was given', async () => {
  const modelContext = fakeModelContext()
  const dispatched = []
  const gate = createApprovalGate()
  registerAgentTools({ modelContext, reels: demoReels, dispatch: (action) => dispatched.push(action), gate })
  const [query, , draft] = modelContext.registered.map(({ tool }) => tool)
  assert.equal((await query.execute({ reelId: 'demo-reel-02' })).title, 'Sample Reel 02')

  const outcome = draft.execute({ reelId: 'demo-reel-02', verifiedData: 'ok' })
  for (let turn = 0; turn < 20 && gate.getPending() === null; turn += 1) await Promise.resolve()
  assert.deepEqual(dispatched, [])
  gate.resolve(gate.getPending().id, true)
  assert.equal((await outcome).status, 'staged')
  assert.equal(dispatched.length, 2)
})
