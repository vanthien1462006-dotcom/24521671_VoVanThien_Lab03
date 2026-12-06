/** @typedef {import('./agentTools.contract.js').RateLimiter} RateLimiter */
/** @typedef {import('./agentTools.contract.js').RateLimiterOptions} RateLimiterOptions */

/**
 * Rolling-window limiter. A call made `windowMs` or more ago no longer counts. A refused call is not
 * recorded, so it neither uses capacity nor extends the block. The clock is injectable for tests.
 * @param {RateLimiterOptions} options
 * @returns {RateLimiter}
 */
export function createRateLimiter({ limit, windowMs, now = Date.now } = {}) {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError('limit must be a positive integer')
  if (!Number.isFinite(windowMs) || windowMs <= 0) throw new RangeError('windowMs must be a positive finite number')
  if (typeof now !== 'function') throw new TypeError('now must be a function')

  /** @type {number[]} Accepted call times, oldest first. */
  let accepted = []

  return {
    tryAcquire() {
      const current = now()
      accepted = accepted.filter((time) => current - time < windowMs)
      if (accepted.length >= limit) return false
      accepted.push(current)
      return true
    },
  }
}
