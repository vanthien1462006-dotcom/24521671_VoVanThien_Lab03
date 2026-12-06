import test from 'node:test'
import assert from 'node:assert/strict'
import { demoReels } from './demoReels.js'
import { getTelemetryBadge } from '../components/telemetryBadge.js'

const expected = [
  ['demo-reel-01', 'himass', 'qualifier', 60.0, 14.2, 0, 'NOMINAL'],
  ['demo-reel-02', 'tanvuu', 'qualifier', 59.6, 13.8, 12, 'NOMINAL'],
  ['demo-reel-03', 'himass', 'group-stage', 57.2, 15.1, 38, 'MARGINAL'],
  ['demo-reel-04', 'tanvuu', 'group-stage', 55.4, 14.9, 41, 'MARGINAL'],
  ['demo-reel-05', 'himass', 'finals', 52.8, 16.3, 96, 'DESYNC'],
  ['demo-reel-06', 'tanvuu', 'finals', 60.0, 13.5, 3, 'NOMINAL'],
]

test('provides six immutable demo reels with stable ids and playable local video URLs', () => {
  assert.equal(demoReels.length, 6)
  assert.equal(new Set(demoReels.map((reel) => reel._id)).size, 6)
  assert.ok(demoReels.every((reel) => reel.videoUrl === '/videos/lab5-demo.mp4'))
  assert.ok(demoReels.every((reel) => reel.endorsements === 0))
  assert.ok(Object.isFrozen(demoReels))
  assert.ok(demoReels.every((reel) => Object.isFrozen(reel) && Object.isFrozen(reel.telemetry)))
})

test('every demo reel is labelled as sample data, not verified telemetry', () => {
  assert.ok(demoReels.every((reel) => reel.telemetry.summary.includes('No verified match telemetry')))
})

test('player, stage and telemetry values match the documented sample table', () => {
  assert.deepEqual(
    demoReels.map((reel) => [
      reel._id,
      reel.playerTag,
      reel.stage,
      reel.telemetry.fps,
      reel.telemetry.verticalRecoilDeg,
      reel.telemetry.syncOffsetMs,
      getTelemetryBadge(reel.telemetry.fps),
    ]),
    expected,
  )
})

test('the samples cover both players, three stages and every badge state', () => {
  assert.deepEqual([...new Set(demoReels.map((reel) => reel.playerTag))].toSorted(), ['himass', 'tanvuu'])
  assert.deepEqual([...new Set(demoReels.map((reel) => reel.stage))].toSorted(), ['finals', 'group-stage', 'qualifier'])
  assert.deepEqual(
    [...new Set(demoReels.map((reel) => getTelemetryBadge(reel.telemetry.fps)))].toSorted(),
    ['DESYNC', 'MARGINAL', 'NOMINAL'],
  )
})
