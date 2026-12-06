import test from 'node:test'
import assert from 'node:assert/strict'
import { filterReels, listReelFilterOptions } from './reelSelectors.js'

const reels = Object.freeze([
  Object.freeze({ _id: 'r1', playerTag: 'himass', stage: 'qualifier' }),
  Object.freeze({ _id: 'r2', playerTag: 'tanvuu', stage: 'qualifier' }),
  Object.freeze({ _id: 'r3', playerTag: 'himass', stage: 'finals' }),
  Object.freeze({ _id: 'r4', playerTag: 'tanvuu', stage: 'group-stage' }),
])

const ids = (list) => list.map((reel) => reel._id)

test('both filters set to all return the same array reference', () => {
  assert.equal(filterReels(reels, { player: 'all', stage: 'all' }), reels)
})

test('filters by player only', () => {
  assert.deepEqual(ids(filterReels(reels, { player: 'himass', stage: 'all' })), ['r1', 'r3'])
})

test('filters by stage only', () => {
  assert.deepEqual(ids(filterReels(reels, { player: 'all', stage: 'qualifier' })), ['r1', 'r2'])
})

test('filters by player and stage together and keeps input order', () => {
  assert.deepEqual(ids(filterReels(reels, { player: 'tanvuu', stage: 'group-stage' })), ['r4'])
  assert.deepEqual(ids(filterReels(reels, { player: 'himass', stage: 'group-stage' })), [])
})

test('an empty list stays empty and an unknown value matches nothing', () => {
  assert.deepEqual(filterReels([], { player: 'himass', stage: 'all' }), [])
  assert.deepEqual(filterReels(reels, { player: 'nobody', stage: 'all' }), [])
})

test('does not mutate the input array or its records', () => {
  const copy = JSON.stringify(reels)
  filterReels(reels, { player: 'himass', stage: 'finals' })
  assert.equal(JSON.stringify(reels), copy)
})

test('rejects invalid arguments', () => {
  assert.throws(() => filterReels(null, { player: 'all', stage: 'all' }), TypeError)
  assert.throws(() => filterReels(reels, null), TypeError)
  assert.throws(() => filterReels(reels, { player: 1, stage: 'all' }), TypeError)
  assert.throws(() => filterReels(reels, { player: 'all', stage: undefined }), TypeError)
})

test('lists sorted unique players and stages', () => {
  const options = listReelFilterOptions(reels)
  assert.deepEqual(options.players, ['himass', 'tanvuu'])
  assert.deepEqual(options.stages, ['finals', 'group-stage', 'qualifier'])
})

test('options skip missing values and handle an empty list', () => {
  assert.deepEqual(listReelFilterOptions([{ _id: 'x' }, { _id: 'y', playerTag: 'himass' }]), {
    players: ['himass'],
    stages: [],
  })
  assert.deepEqual(listReelFilterOptions([]), { players: [], stages: [] })
  assert.throws(() => listReelFilterOptions('nope'), TypeError)
})
