import test from 'node:test'
import assert from 'node:assert/strict'
import { compareBanTimeline, TOLERANCE_MS } from './compareBanTimeline.js'
import { banTimeline } from '../data/banTimeline.js'

const BASE = '2000-01-01T00:00:00.000Z'
const at = (reelId, deltaMs) => ({ reelId, banLoggedAt: BASE, proofStartedAt: new Date(Date.parse(BASE) + deltaMs).toISOString() })

test('the tolerance is 1000 ms', () => {
  assert.equal(TOLERANCE_MS, 1000)
})

test('returns the contract shape for a sample reel, marked as sample data', () => {
  assert.deepEqual(compareBanTimeline(banTimeline, { reelId: 'demo-reel-02' }), {
    reelId: 'demo-reel-02',
    banLoggedAt: '2000-01-01T00:00:00.000Z',
    proofStartedAt: '2000-01-01T00:00:00.250Z',
    deltaMs: 250,
    withinToleranceMs: true,
    toleranceMs: 1000,
    sample: true,
  })
})

test('delta is proof start minus ban log time: positive when the proof starts later, negative when earlier', () => {
  const delta = (reelId) => compareBanTimeline(banTimeline, { reelId }).deltaMs
  assert.equal(delta('demo-reel-01'), 0)
  assert.equal(delta('demo-reel-04'), 1800)
  assert.equal(delta('demo-reel-03'), -400)
  assert.equal(delta('demo-reel-06'), -90)
})

test('the tolerance edge: exactly 1000 ms is within, 1001 ms is not, in both directions', () => {
  const records = [at('a', 1000), at('b', 1001), at('c', -1000), at('d', -1001)]
  const within = (reelId) => compareBanTimeline(records, { reelId }).withinToleranceMs
  assert.equal(within('a'), true)
  assert.equal(within('b'), false)
  assert.equal(within('c'), true)
  assert.equal(within('d'), false)
})

test('sample reels outside tolerance are reported as outside, with no wording about anyone', () => {
  const result = compareBanTimeline(banTimeline, { reelId: 'demo-reel-05' })
  assert.equal(result.deltaMs, 5200)
  assert.equal(result.withinToleranceMs, false)
  assert.deepEqual(Object.keys(result).toSorted(), [
    'banLoggedAt', 'deltaMs', 'proofStartedAt', 'reelId', 'sample', 'toleranceMs', 'withinToleranceMs',
  ])
})

test('a reel with no record throws the specified message', () => {
  assert.throws(() => compareBanTimeline(banTimeline, { reelId: 'unknown' }), /^Error: No sample ban-log record for this reel$/)
})

test('a record with an unreadable timestamp throws instead of returning NaN', () => {
  const records = [{ reelId: 'a', banLoggedAt: 'not a date', proofStartedAt: BASE }]
  assert.throws(() => compareBanTimeline(records, { reelId: 'a' }), /timestamp/i)
})

test('invalid input throws TypeError', () => {
  for (const input of [undefined, null, 'demo-reel-01', {}, { reelId: 3 }, { reelId: '' }]) {
    assert.throws(() => compareBanTimeline(banTimeline, input), TypeError)
  }
  assert.throws(() => compareBanTimeline('nope', { reelId: 'a' }), TypeError)
})
