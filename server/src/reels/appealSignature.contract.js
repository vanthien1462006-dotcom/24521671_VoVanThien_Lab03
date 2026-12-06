/**
 * Contract for Homework 1: idempotent reel endorsement. Types only; no runtime logic.
 */

/**
 * A stored endorsement. The pair (reelId, voterHash) is unique, so a voter can endorse a reel once.
 * @typedef {Object} AppealSignatureRecord
 * @property {string} reelId ObjectId of the endorsed reel.
 * @property {string} voterHash Lowercase SHA-256 hex digest (64 characters) of `${ip}:${uid}`. Raw IP and uid are never stored.
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * Inputs of the voter fingerprint helper.
 * @typedef {Object} VoterFingerprintInput
 * @property {string} ip Client IP as seen by Express (`req.ip`). Non-empty.
 * @property {string} uid Verified Firebase uid (`req.user.uid`). Non-empty.
 */

/**
 * Result of the shared endorsement handler, mounted at both
 * `PATCH /api/v2/reels/:id/endorse` and `POST /api/v2/reels/:id/signatures`.
 *
 * Order of work: invalid id -> 400; reel missing -> 404; insert signature; duplicate key (code 11000) -> 409
 * with no counter change; atomic `$inc`; on `$inc` failure or no document the inserted signature is deleted.
 * @typedef {{ status: 200, body: Record<string, unknown> }
 *   | { status: 400, body: { error: string } }
 *   | { status: 401, body: { error: string } }
 *   | { status: 404, body: { error: string } }
 *   | { status: 409, body: { error: 'Already endorsed' } }} EndorsementResponse
 */

export {}
