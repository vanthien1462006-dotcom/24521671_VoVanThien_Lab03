import test from 'node:test'
import assert from 'node:assert/strict'
import { demoReels } from './demoReels.js'

test('provides two immutable demo reels with stable ids and playable video URLs', () => {
  assert.equal(demoReels.length, 2)
  assert.equal(new Set(demoReels.map((reel) => reel._id)).size, 2)
  assert.ok(demoReels.every((reel) => reel.videoUrl === '/videos/lab5-demo.mp4'))
  assert.ok(demoReels.every((reel) => reel.telemetry.summary.includes('No verified match telemetry')))
  assert.ok(Object.isFrozen(demoReels))
  assert.ok(demoReels.every((reel) => Object.isFrozen(reel) && Object.isFrozen(reel.telemetry)))
})
