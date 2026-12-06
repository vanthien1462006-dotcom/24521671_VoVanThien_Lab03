import test from 'node:test'
import assert from 'node:assert/strict'
import { createEvidenceSearchTool, searchEvidenceClips } from './useEvidenceMcp.js'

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

test('the search tool schema forbids extra properties and caps the player filter', () => {
  const { inputSchema, annotations } = createEvidenceSearchTool({ clips })
  assert.equal(inputSchema.additionalProperties, false)
  assert.equal(inputSchema.properties.player.maxLength, 100)
  assert.equal(annotations.readOnlyHint, true)
})

test('the search tool keeps its behaviour for valid input, with or without a player', () => {
  const { execute } = createEvidenceSearchTool({ clips })
  assert.deepEqual(execute({ player: 'tanvuu' }), [{ _id: 'b', title: 'Demo B', player: 'TanVuu (sample)', tag: 'teamwork' }])
  assert.equal(execute({}).length, 2)
  assert.equal(execute(undefined).length, 2)
  assert.deepEqual(execute({ player: '  HIMASS‮ ' }).map((clip) => clip._id), ['a'])
})

test('the search tool rejects extra properties, wrong types and over-long filters', () => {
  const { execute } = createEvidenceSearchTool({ clips })
  assert.throws(() => execute({ player: 'x', extra: 1 }), TypeError)
  assert.throws(() => execute({ player: 3 }), TypeError)
  assert.throws(() => execute({ player: 'x'.repeat(101) }), RangeError)
  assert.throws(() => execute('Himass'), TypeError)
})

test('the search tool allows 100 calls per minute, refuses the 101st, and recovers as the window slides', () => {
  let time = 0
  const { execute } = createEvidenceSearchTool({ clips, now: () => time })
  for (let call = 0; call < 100; call += 1) execute({})
  assert.throws(() => execute({}), /rate limit/i)
  time = 60000
  assert.equal(execute({}).length, 2)
})
