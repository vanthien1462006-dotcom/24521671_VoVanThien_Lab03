/**
 * Contract for Homework 1 telemetry reels (client side). Types only; no runtime logic.
 * All telemetry in this project is labelled sample data, not verified match telemetry.
 */

/** @typedef {'himass' | 'tanvuu'} ReelPlayerTag */

/**
 * @typedef {Object} ReelTelemetry
 * @property {number} fps Frames per second of the handcam sample.
 * @property {number} verticalRecoilDeg Vertical recoil in degrees.
 * @property {number} syncOffsetMs Audio-video sync offset in milliseconds.
 * @property {string} [summary] Short label shown in the ticker.
 */

/**
 * @typedef {Object} TelemetryReel
 * @property {string} _id Stable key.
 * @property {string} title
 * @property {string} videoUrl
 * @property {ReelTelemetry} telemetry
 * @property {ReelPlayerTag} [playerTag]
 * @property {string} [stage] Lowercase slug such as `qualifier`, `group-stage` or `finals`.
 * @property {number} [endorsements]
 */

/**
 * `NOMINAL` when fps >= 59.4, `MARGINAL` when 55 <= fps < 59.4, otherwise `DESYNC`.
 * @typedef {'NOMINAL' | 'MARGINAL' | 'DESYNC'} TelemetryBadge
 */

/**
 * Raw filter inputs; `'all'` means no filter. The visible list is derived in render, never stored.
 * @typedef {Object} ReelFilter
 * @property {string} player
 * @property {string} stage
 */

/**
 * @typedef {Object} ReelFilterOptions
 * @property {readonly string[]} players Sorted unique player tags.
 * @property {readonly string[]} stages Sorted unique stages.
 */

/**
 * Result of the client endorsement call. A 409 is not an error: it means the user already endorsed.
 * @typedef {{ reel: TelemetryReel, alreadyEndorsed: false } | { reel: null, alreadyEndorsed: true }} EndorseResult
 */

export {}
