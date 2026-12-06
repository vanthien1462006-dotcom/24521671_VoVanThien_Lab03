import test from 'node:test'
import assert from 'node:assert/strict'
import { EvidenceReel, evidenceReelSchema } from './EvidenceReel.js'
import { isEvidenceReelInput } from './evidenceReel.contract.js'

const telemetry = { fps: 60, verticalRecoilDeg: 14.2, syncOffsetMs: 0, summary: 'Synthetic UI sample only.' }
const valid = { title: 'Sample', videoUrl: 'https://example.test/video.mp4', telemetry }

test('Reel schema requires title, http video URL and typed telemetry', () => {
  const reel = new EvidenceReel(valid)
  assert.equal(reel.validateSync(), undefined)
  assert.ok(new EvidenceReel().validateSync().errors.title)
  assert.ok(new EvidenceReel({ ...valid, videoUrl: 'file:///video' }).validateSync().errors.videoUrl)
  assert.ok(new EvidenceReel({ ...valid, telemetry: null }).validateSync().errors.telemetry)
})

test('telemetry requires numeric fps and verticalRecoilDeg and defaults syncOffsetMs to 0', () => {
  const missing = new EvidenceReel({ ...valid, telemetry: { summary: 'only a label' } }).validateSync()
  assert.ok(missing.errors['telemetry.fps'])
  assert.ok(missing.errors['telemetry.verticalRecoilDeg'])
  assert.equal(new EvidenceReel({ ...valid, telemetry: { fps: 60, verticalRecoilDeg: 1 } }).telemetry.syncOffsetMs, 0)
  assert.ok(new EvidenceReel({ ...valid, telemetry: { ...telemetry, fps: 'fast' } }).validateSync().errors['telemetry.fps'])
  assert.ok(new EvidenceReel({ ...valid, telemetry: { ...telemetry, fps: -1 } }).validateSync().errors['telemetry.fps'])
})

test('telemetry rejects unknown keys', () => {
  const error = new EvidenceReel({ ...valid, telemetry: { ...telemetry, source: 'demo' } }).validateSync()
  assert.match(error.errors.telemetry.message, /StrictModeError/)
})

test('playerTag is limited to himass and tanvuu and stage is a lowercase slug', () => {
  assert.equal(new EvidenceReel({ ...valid, playerTag: 'himass', stage: 'group-stage' }).validateSync(), undefined)
  assert.equal(new EvidenceReel({ ...valid, playerTag: 'tanvuu', stage: 'Finals' }).stage, 'finals')
  assert.ok(new EvidenceReel({ ...valid, playerTag: 'someone' }).validateSync().errors.playerTag)
  assert.ok(new EvidenceReel({ ...valid, stage: 'Group Stage!' }).validateSync().errors.stage)
})

test('endorsements is a non-negative number with a zero default', () => {
  const path = evidenceReelSchema.path('endorsements')
  assert.equal(path.instance, 'Number')
  assert.equal(new EvidenceReel().endorsements, 0)
  assert.ok(new EvidenceReel({ ...valid, endorsements: -1 }).validateSync().errors.endorsements)
})

test('timestamps and the createdAt and endorsements compound index are configured', () => {
  assert.equal(evidenceReelSchema.options.timestamps, true)
  assert.ok(
    evidenceReelSchema.indexes().some(([fields]) => (
      JSON.stringify(fields) === JSON.stringify({ createdAt: -1, endorsements: -1 })
    )),
  )
})

test('input contract accepts records and rejects malformed values', () => {
  assert.equal(isEvidenceReelInput(valid), true)
  assert.equal(isEvidenceReelInput({ ...valid, telemetry: { fps: 60, verticalRecoilDeg: 1 } }), true)
  assert.equal(isEvidenceReelInput({ title: ' ', videoUrl: 'ftp://e.test/a', telemetry: [] }), false)
  assert.equal(isEvidenceReelInput({ ...valid, telemetry: {} }), false)
  assert.equal(isEvidenceReelInput({ ...valid, telemetry: { fps: '60', verticalRecoilDeg: 1 } }), false)
  assert.equal(isEvidenceReelInput({ ...valid, playerTag: 'someone' }), false)
})
