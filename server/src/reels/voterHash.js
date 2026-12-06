import { createHash } from 'node:crypto'

/**
 * Fingerprint of one voter for one endorsement: the lowercase SHA-256 hex digest of `${ip}:${uid}`.
 * The separator keeps ("1.2.3.4", "5abc") and ("1.2.3.45", "abc") apart. Only the digest is stored;
 * the raw IP and uid are never persisted or logged. A changed IP yields a new fingerprint.
 * @param {string} ip Client IP as seen by Express.
 * @param {string} uid Verified Firebase uid.
 * @returns {string}
 */
export function computeVoterHash(ip, uid) {
  if (typeof ip !== 'string' || ip.trim() === '') throw new TypeError('ip must be a non-empty string')
  if (typeof uid !== 'string' || uid.trim() === '') throw new TypeError('uid must be a non-empty string')
  return createHash('sha256').update(`${ip}:${uid}`).digest('hex')
}
