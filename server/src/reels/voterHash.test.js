import test from 'node:test'
import assert from 'node:assert/strict'
import { computeVoterHash } from './voterHash.js'

test('matches a SHA-256 vector computed outside Node for ip:uid', () => {
  assert.equal(
    computeVoterHash('203.0.113.7', 'firebase-uid-123'),
    'fdef562e642cbfe9b2d8ef67344fbc35f58ddd7f008827f1ae4b963ea2f0952d',
  )
  assert.equal(
    computeVoterHash('2001:db8::1', 'uid-9'),
    'd8975fa71133fa565b378aecabd47110e509446adef855d7318918f3374d47b9',
  )
})

test('is deterministic and always 64 lowercase hex characters', () => {
  const first = computeVoterHash('198.51.100.4', 'uid-a')
  assert.equal(computeVoterHash('198.51.100.4', 'uid-a'), first)
  assert.match(first, /^[0-9a-f]{64}$/)
})

test('a different ip or a different uid gives a different digest', () => {
  const base = computeVoterHash('198.51.100.4', 'uid-a')
  assert.notEqual(computeVoterHash('198.51.100.5', 'uid-a'), base)
  assert.notEqual(computeVoterHash('198.51.100.4', 'uid-b'), base)
})

test('the separator keeps shifted boundaries from colliding', () => {
  assert.notEqual(computeVoterHash('1.2.3.4', '5abc'), computeVoterHash('1.2.3.45', 'abc'))
})

test('empty or non-string input throws TypeError', () => {
  for (const [ip, uid] of [['', 'uid'], ['1.2.3.4', ''], [undefined, 'uid'], ['1.2.3.4', null], [4, 'uid'], ['  ', 'uid']]) {
    assert.throws(() => computeVoterHash(ip, uid), TypeError, `expected (${String(ip)}, ${String(uid)}) to throw`)
  }
})
