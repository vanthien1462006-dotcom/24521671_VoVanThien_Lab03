import test from 'node:test'
import assert from 'node:assert/strict'
import { EvidenceReel, evidenceReelSchema } from './EvidenceReel.js'
import { isEvidenceReelInput } from './evidenceReel.contract.js'

test('Reel schema requires title, http video URL and telemetry', () => {
  const reel = new EvidenceReel({ title: 'Sample', videoUrl: 'https://example.test/video.mp4', telemetry: { source: 'demo' } })
  assert.equal(reel.validateSync(), undefined)
  assert.ok(new EvidenceReel().validateSync().errors.title)
  assert.ok(new EvidenceReel({ title: 'x', videoUrl: 'file:///video', telemetry: {} }).validateSync().errors.videoUrl)
  assert.ok(new EvidenceReel({ title: 'x', videoUrl: 'https://example.test/v', telemetry: null }).validateSync().errors.telemetry)
})

test('endorsements is a non-negative number with a zero default', () => {
  const path = evidenceReelSchema.path('endorsements')
  assert.equal(path.instance, 'Number')
  assert.equal(new EvidenceReel().endorsements, 0)
  assert.ok(new EvidenceReel({ title: 'x', videoUrl: 'https://e.test/v', telemetry: {}, endorsements: -1 }).validateSync().errors.endorsements)
})

test('timestamps and a createdAt index are configured', () => {
  assert.equal(evidenceReelSchema.options.timestamps, true)
  assert.ok(evidenceReelSchema.indexes().some(([fields]) => fields.createdAt === -1))
})

test('input contract accepts records and rejects malformed values', () => {
  assert.equal(isEvidenceReelInput({ title: 'A', videoUrl: 'https://e.test/a', telemetry: {} }), true)
  assert.equal(isEvidenceReelInput({ title: ' ', videoUrl: 'ftp://e.test/a', telemetry: [] }), false)
})
