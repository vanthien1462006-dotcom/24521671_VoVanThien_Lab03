/** @typedef {import('../hooks/agentTools.contract.js').BanTimelineRecord} BanTimelineRecord */

export const BAN_TIMELINE_LABEL = 'Synthetic ban-log sample. Not verified; it describes no real account, match or event.'

// Placeholder instants in the year 2000, so nothing here can be mistaken for a real log entry.
// Each record differs from its ban-log time by the delta noted next to it.
const BAN_LOGGED_AT = '2000-01-01T00:00:00.000Z'

/** @param {string} reelId @param {string} proofStartedAt @returns {Readonly<BanTimelineRecord>} */
function record(reelId, proofStartedAt) {
  return Object.freeze({ reelId, banLoggedAt: BAN_LOGGED_AT, proofStartedAt })
}

/** One record per sample reel (`demo-reel-01` to `demo-reel-06`). */
export const banTimeline = Object.freeze([
  record('demo-reel-01', '2000-01-01T00:00:00.000Z'), //     0 ms
  record('demo-reel-02', '2000-01-01T00:00:00.250Z'), //   250 ms
  record('demo-reel-03', '1999-12-31T23:59:59.600Z'), //  -400 ms
  record('demo-reel-04', '2000-01-01T00:00:01.800Z'), //  1800 ms
  record('demo-reel-05', '2000-01-01T00:00:05.200Z'), //  5200 ms
  record('demo-reel-06', '1999-12-31T23:59:59.910Z'), //   -90 ms
])
