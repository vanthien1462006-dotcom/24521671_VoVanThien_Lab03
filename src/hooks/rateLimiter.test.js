import test from 'node:test'
import assert from 'node:assert/strict'
import { createRateLimiter } from './rateLimiter.js'

function clock(start = 0) {
  let time = start
  return { now: () => time, set: (value) => { time = value } }
}

test('allows 100 calls in a window and refuses the 101st', () => {
  const time = clock()
  const limiter = createRateLimiter({ limit: 100, windowMs: 60000, now: time.now })
  for (let call = 1; call <= 100; call += 1) assert.equal(limiter.tryAcquire(), true, `call ${call}`)
  assert.equal(limiter.tryAcquire(), false)
  assert.equal(limiter.tryAcquire(), false)
})

test('a refused call does not use up capacity or extend the block', () => {
  const time = clock()
  const limiter = createRateLimiter({ limit: 2, windowMs: 1000, now: time.now })
  assert.equal(limiter.tryAcquire(), true)
  assert.equal(limiter.tryAcquire(), true)
  time.set(500)
  assert.equal(limiter.tryAcquire(), false)
  time.set(1000)
  assert.equal(limiter.tryAcquire(), true)
})

test('the window slides: capacity returns one call at a time as old calls age out', () => {
  const time = clock()
  const limiter = createRateLimiter({ limit: 3, windowMs: 1000, now: time.now })
  time.set(0); assert.equal(limiter.tryAcquire(), true)
  time.set(400); assert.equal(limiter.tryAcquire(), true)
  time.set(800); assert.equal(limiter.tryAcquire(), true)
  time.set(999); assert.equal(limiter.tryAcquire(), false)
  time.set(1000); assert.equal(limiter.tryAcquire(), true)
  time.set(1001); assert.equal(limiter.tryAcquire(), false)
  time.set(1400); assert.equal(limiter.tryAcquire(), true)
})

test('a call made exactly windowMs ago no longer counts', () => {
  const time = clock()
  const limiter = createRateLimiter({ limit: 1, windowMs: 60000, now: time.now })
  assert.equal(limiter.tryAcquire(), true)
  time.set(59999)
  assert.equal(limiter.tryAcquire(), false)
  time.set(60000)
  assert.equal(limiter.tryAcquire(), true)
})

test('limiters are independent of each other', () => {
  const time = clock()
  const first = createRateLimiter({ limit: 1, windowMs: 1000, now: time.now })
  const second = createRateLimiter({ limit: 1, windowMs: 1000, now: time.now })
  assert.equal(first.tryAcquire(), true)
  assert.equal(first.tryAcquire(), false)
  assert.equal(second.tryAcquire(), true)
})

test('uses Date.now when no clock is injected', () => {
  const limiter = createRateLimiter({ limit: 1, windowMs: 60000 })
  assert.equal(limiter.tryAcquire(), true)
  assert.equal(limiter.tryAcquire(), false)
})

test('invalid options throw', () => {
  for (const options of [undefined, {}, { limit: 0, windowMs: 1 }, { limit: 1.5, windowMs: 1 }, { limit: 1, windowMs: 0 }, { limit: 1, windowMs: Infinity }, { limit: '5', windowMs: 10 }]) {
    assert.throws(() => createRateLimiter(options), (error) => error instanceof TypeError || error instanceof RangeError)
  }
  assert.throws(() => createRateLimiter({ limit: 1, windowMs: 10, now: 'soon' }), TypeError)
})
