import test from 'node:test'
import assert from 'node:assert/strict'
import { loadReels, startReelsLoad } from './useReelsLoader.js'

const demo = Object.freeze([Object.freeze({ _id: 'demo-1', title: 'Demo' })])
const apiReels = [{ _id: 'api-1', title: 'From API' }]

function abortError() {
  return new DOMException('The operation was aborted.', 'AbortError')
}

test('API reels win and carry no notice', async () => {
  const result = await loadReels({ fetchReelsFn: async () => apiReels, demo, signal: undefined })
  assert.deepEqual(result, { reels: apiReels, source: 'api', notice: '' })
})

test('an empty API answer falls back to the labelled demo reels', async () => {
  const result = await loadReels({ fetchReelsFn: async () => [], demo, signal: undefined })
  assert.equal(result.reels, demo)
  assert.equal(result.source, 'demo')
  assert.match(result.notice, /not verified match footage or telemetry/)
})

test('a failed request falls back to the demo reels and says the API is unavailable', async () => {
  const result = await loadReels({
    fetchReelsFn: async () => { throw new Error('Could not load reels (500)') },
    demo,
    signal: undefined,
  })
  assert.equal(result.reels, demo)
  assert.equal(result.source, 'demo')
  assert.match(result.notice, /unavailable/)
})

test('AbortError is a normal outcome and returns null', async () => {
  const result = await loadReels({ fetchReelsFn: async () => { throw abortError() }, demo, signal: undefined })
  assert.equal(result, null)
})

test('the abort signal is passed to the fetch helper', async () => {
  const controller = new AbortController()
  let received
  await loadReels({ fetchReelsFn: async ({ signal }) => { received = signal; return apiReels }, demo, signal: controller.signal })
  assert.equal(received, controller.signal)
})

test('startReelsLoad dispatches SET_REELS and reports the notice', async () => {
  const dispatched = []
  const notices = []
  startReelsLoad({
    dispatch: (action) => dispatched.push(action),
    onNotice: (notice) => notices.push(notice),
    fetchReelsFn: async () => apiReels,
    demo,
  })
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(dispatched, [{ type: 'SET_REELS', reels: apiReels, source: 'api' }])
  assert.deepEqual(notices, [''])
})

test('cleanup aborts the request and nothing is dispatched afterwards', async () => {
  const dispatched = []
  let signal
  let release
  const gate = new Promise((resolve) => { release = resolve })
  const cleanup = startReelsLoad({
    dispatch: (action) => dispatched.push(action),
    onNotice: () => dispatched.push('notice'),
    fetchReelsFn: async (options) => { signal = options.signal; await gate; return apiReels },
    demo,
  })
  assert.equal(signal.aborted, false)
  cleanup()
  assert.equal(signal.aborted, true)
  release()
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(dispatched, [])
})

test('an aborted request that rejects with AbortError dispatches nothing', async () => {
  const dispatched = []
  const cleanup = startReelsLoad({
    dispatch: (action) => dispatched.push(action),
    onNotice: () => dispatched.push('notice'),
    fetchReelsFn: async ({ signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(abortError()))
    }),
    demo,
  })
  cleanup()
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(dispatched, [])
})
