import test from 'node:test'
import assert from 'node:assert/strict'
import { searchEvidenceClips } from './useEvidenceMcp.js'

const clips = [
  { _id: 'a', title: 'Demo A', player: 'Himass (sample)', tag: 'positioning', secret: 'must not expose' },
  { _id: 'b', title: 'Demo B', player: 'TanVuu (sample)', tag: 'teamwork' },
]

test('searchEvidenceClips filters case-insensitively and exposes only safe fields', () => {
  assert.deepEqual(searchEvidenceClips(clips, 'HIMASS'), [{ _id: 'a', title: 'Demo A', player: 'Himass (sample)', tag: 'positioning' }])
  assert.equal(searchEvidenceClips(clips)[0].secret, undefined)
})

test('searchEvidenceClips validates input and caps results', () => {
  assert.throws(() => searchEvidenceClips({}, ''), TypeError)
  assert.throws(() => searchEvidenceClips(clips, 3), TypeError)
  assert.equal(searchEvidenceClips(Array.from({ length: 25 }, (_, index) => ({ _id: String(index) }))).length, 20)
})
