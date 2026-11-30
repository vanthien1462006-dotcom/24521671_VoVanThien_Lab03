import assert from 'node:assert/strict'
import test from 'node:test'
import { filterEvidenceClips, selectEvidencePage } from './evidenceSelectors.js'

const clips = Object.freeze([
  Object.freeze({ _id: 'clip-1', title: 'Round one', tag: 'replay' }),
  Object.freeze({ _id: 'clip-2', title: 'Handcam', tag: 'handcam' }),
  Object.freeze({ _id: 'clip-3', title: 'Round two', tag: 'replay' }),
  Object.freeze({ _id: 'clip-4', title: 'Telemetry', tag: 'telemetry' }),
  Object.freeze({ _id: 'clip-5', title: 'Final', tag: 'replay' }),
])

test('filterEvidenceClips with all returns every item in the original order', () => {
  assert.deepEqual(filterEvidenceClips(clips, 'all'), clips)
})

test('filterEvidenceClips returns only matching tags without mutating the list', () => {
  assert.deepEqual(filterEvidenceClips(clips, 'replay').map((clip) => clip._id), ['clip-1', 'clip-3', 'clip-5'])
  assert.deepEqual(clips.map((clip) => clip._id), ['clip-1', 'clip-2', 'clip-3', 'clip-4', 'clip-5'])
})

test('filterEvidenceClips returns an empty list for an unknown tag', () => {
  assert.deepEqual(filterEvidenceClips(clips, 'unknown'), [])
})

test('filterEvidenceClips rejects invalid arguments', () => {
  assert.throws(() => filterEvidenceClips(null, 'all'), TypeError)
  assert.throws(() => filterEvidenceClips(clips, 1), TypeError)
})

test('selectEvidencePage returns the first page and total page count', () => {
  const result = selectEvidencePage(clips, 1, 2)
  assert.deepEqual(result, { totalPages: 3, currentPage: 1, visibleItems: [clips[0], clips[1]] })
  assert.ok(Object.isFrozen(result))
  assert.ok(Object.isFrozen(result.visibleItems))
})

test('selectEvidencePage returns a partial final page', () => {
  const result = selectEvidencePage(clips, 3, 2)
  assert.deepEqual(result.visibleItems, [clips[4]])
})

test('selectEvidencePage clamps a page that exceeds the available range', () => {
  const result = selectEvidencePage(clips, 99, 2)
  assert.equal(result.currentPage, 3)
  assert.deepEqual(result.visibleItems, [clips[4]])
})

test('selectEvidencePage represents an empty list as one empty page', () => {
  assert.deepEqual(selectEvidencePage([], 1, 6), { totalPages: 1, currentPage: 1, visibleItems: [] })
})

test('selectEvidencePage rejects invalid page arguments', () => {
  assert.throws(() => selectEvidencePage(clips, 0, 2), TypeError)
  assert.throws(() => selectEvidencePage(clips, 1.5, 2), TypeError)
  assert.throws(() => selectEvidencePage(clips, 1, 0), TypeError)
})
