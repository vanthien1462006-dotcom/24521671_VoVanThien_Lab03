import test from 'node:test'
import assert from 'node:assert/strict'
import { banTimeline, BAN_TIMELINE_LABEL } from './banTimeline.js'
import { demoReels } from './demoReels.js'

const deltaMs = (record) => Date.parse(record.proofStartedAt) - Date.parse(record.banLoggedAt)

test('there is one record for each of the six demo reels, in order', () => {
  assert.deepEqual(banTimeline.map((record) => record.reelId), demoReels.map((reel) => reel._id))
})

test('proof start minus ban log time gives the specified deltas in milliseconds', () => {
  assert.deepEqual(banTimeline.map(deltaMs), [0, 250, -400, 1800, 5200, -90])
})

test('timestamps are valid ISO-8601 instants', () => {
  for (const record of banTimeline) {
    assert.equal(new Date(record.banLoggedAt).toISOString(), record.banLoggedAt)
    assert.equal(new Date(record.proofStartedAt).toISOString(), record.proofStartedAt)
  }
})

test('the list and every record are deeply frozen', () => {
  assert.ok(Object.isFrozen(banTimeline))
  for (const record of banTimeline) assert.ok(Object.isFrozen(record))
})

test('records carry only the contract fields', () => {
  for (const record of banTimeline) {
    assert.deepEqual(Object.keys(record).toSorted(), ['banLoggedAt', 'proofStartedAt', 'reelId'])
  }
})

test('the data is labelled as synthetic and not as verified', () => {
  assert.match(BAN_TIMELINE_LABEL, /synthetic/i)
  assert.match(BAN_TIMELINE_LABEL, /not verified/i)
})
