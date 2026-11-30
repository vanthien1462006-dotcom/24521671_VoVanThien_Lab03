import { test } from 'node:test'
import assert from 'node:assert/strict'
import { evidenceClips } from './evidenceClips.js'

test('demo evidence data has stable unique ids and valid tags', () => {
  assert.equal(evidenceClips.length, 8)
  assert.equal(new Set(evidenceClips.map((clip) => clip._id)).size, evidenceClips.length)
  assert.ok(evidenceClips.every((clip) => clip._id.startsWith('demo-') && clip.tag))
})

test('demo records and collection are immutable', () => {
  assert.ok(Object.isFrozen(evidenceClips))
  assert.ok(evidenceClips.every(Object.isFrozen))
})
