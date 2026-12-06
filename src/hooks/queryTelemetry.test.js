import test from 'node:test'
import assert from 'node:assert/strict'
import { queryEvidenceTelemetry } from './queryTelemetry.js'
import { demoReels } from '../data/demoReels.js'

test('returns the contract shape for a known reel, marked as sample data', () => {
  assert.deepEqual(queryEvidenceTelemetry(demoReels, { reelId: 'demo-reel-03' }), {
    reelId: 'demo-reel-03',
    title: 'Sample Reel 03',
    fps: 57.2,
    fpsStability: 'MARGINAL',
    verticalRecoilDeg: 15.1,
    syncOffsetMs: 38,
    sample: true,
  })
})

test('fpsStability is the HW1 badge text for NOMINAL, MARGINAL and DESYNC reels', () => {
  const badge = (reelId) => queryEvidenceTelemetry(demoReels, { reelId }).fpsStability
  assert.equal(badge('demo-reel-01'), 'NOMINAL')
  assert.equal(badge('demo-reel-04'), 'MARGINAL')
  assert.equal(badge('demo-reel-05'), 'DESYNC')
})

test('an unknown reel id throws "Reel not found"', () => {
  assert.throws(() => queryEvidenceTelemetry(demoReels, { reelId: 'nope' }), /^Error: Reel not found$/)
})

test('a reel without usable telemetry throws a clear error instead of guessing', () => {
  const reels = [{ _id: 'a', title: 'A' }, { _id: 'b', title: 'B', telemetry: { fps: 'fast', verticalRecoilDeg: 1 } }]
  assert.throws(() => queryEvidenceTelemetry(reels, { reelId: 'a' }), /no telemetry/i)
  assert.throws(() => queryEvidenceTelemetry(reels, { reelId: 'b' }), /no telemetry/i)
})

test('a missing sync offset defaults to 0, the server default', () => {
  const reels = [{ _id: 'a', title: 'A', telemetry: { fps: 60, verticalRecoilDeg: 12 } }]
  assert.equal(queryEvidenceTelemetry(reels, { reelId: 'a' }).syncOffsetMs, 0)
})

test('invalid input throws TypeError', () => {
  for (const input of [undefined, null, 'demo-reel-01', 7, {}, { reelId: 5 }, { reelId: '' }]) {
    assert.throws(() => queryEvidenceTelemetry(demoReels, input), TypeError)
  }
  assert.throws(() => queryEvidenceTelemetry('not a list', { reelId: 'a' }), TypeError)
})

test('the result is a fresh plain object and the reel is not modified', () => {
  const reel = demoReels[0]
  const result = queryEvidenceTelemetry(demoReels, { reelId: reel._id })
  assert.ok(!Object.isFrozen(result))
  assert.ok(Object.isFrozen(reel))
  assert.equal(reel.telemetry.fps, 60)
})
