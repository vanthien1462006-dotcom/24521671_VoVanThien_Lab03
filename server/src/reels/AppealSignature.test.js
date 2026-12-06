import test from 'node:test'
import assert from 'node:assert/strict'
import { AppealSignature, appealSignatureSchema } from './AppealSignature.js'

const valid = { reelId: '507f1f77bcf86cd799439011', voterHash: 'a'.repeat(64) }

test('a signature with a reel id and a SHA-256 hex digest is valid', () => {
  assert.equal(new AppealSignature(valid).validateSync(), undefined)
})

test('reelId and voterHash are required', () => {
  const errors = new AppealSignature().validateSync().errors
  assert.ok(errors.reelId)
  assert.ok(errors.voterHash)
})

test('reelId must be an ObjectId', () => {
  assert.ok(new AppealSignature({ ...valid, reelId: 'not-an-id' }).validateSync().errors.reelId)
})

test('voterHash must be 64 lowercase hex characters', () => {
  for (const bad of ['', 'abc', 'A'.repeat(64), 'g'.repeat(64), 'a'.repeat(65), '203.0.113.7:uid-1']) {
    assert.ok(new AppealSignature({ ...valid, voterHash: bad }).validateSync().errors.voterHash, `expected ${bad} to fail`)
  }
})

test('the unique compound index on reelId and voterHash is declared', () => {
  const unique = appealSignatureSchema
    .indexes()
    .find(([fields]) => JSON.stringify(fields) === JSON.stringify({ reelId: 1, voterHash: 1 }))
  assert.ok(unique, 'compound index missing')
  assert.equal(unique[1].unique, true)
})

test('timestamps are on and unknown fields are rejected', () => {
  assert.equal(appealSignatureSchema.options.timestamps, true)
  assert.throws(() => new AppealSignature({ ...valid, ip: '203.0.113.7' }), /ip/)
})
