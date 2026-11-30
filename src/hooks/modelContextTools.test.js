import test from 'node:test'
import assert from 'node:assert/strict'
import { registerToolWithLifecycle, resolveModelContext } from './modelContextTools.js'

test('prefers document.modelContext and falls back to navigator.modelContext', () => {
  const current = {}
  const legacy = {}
  assert.equal(resolveModelContext({ modelContext: current }, { modelContext: legacy }), current)
  assert.equal(resolveModelContext({}, { modelContext: legacy }), legacy)
  assert.equal(resolveModelContext({}, {}), null)
})

test('ties registration cleanup to an AbortSignal and signals tool readiness', async () => {
  let options
  let readyPromise
  const modelContext = {
    registerTool: (_tool, registrationOptions) => { options = registrationOptions; return Promise.resolve() },
    waitForToolsUntil: (promise) => { readyPromise = promise },
  }
  const cleanup = registerToolWithLifecycle(modelContext, { name: 'readonly' })
  await readyPromise
  assert.equal(options.signal.aborted, false)
  cleanup()
  assert.equal(options.signal.aborted, true)
})
