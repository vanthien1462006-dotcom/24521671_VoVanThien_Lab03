/**
 * Contract for Homework 2, the WebMCP agent toolkit. Types only; no runtime logic.
 * Every record the tools return is synthetic sample data, not verified match telemetry,
 * and every tool result says so with `sample: true`.
 */

/** @typedef {import('../components/recoilTelemetry.contract.js').TelemetryBadge} TelemetryBadge */

/**
 * Subset of JSON Schema the validator supports: `type` (object or string), `properties`, `required`,
 * `minLength`, `maxLength`, `pattern`, `enum` and `additionalProperties`.
 * @typedef {Object} ToolInputSchema
 * @property {'object' | 'string'} type
 * @property {Record<string, ToolInputSchema>} [properties]
 * @property {string[]} [required]
 * @property {number} [minLength]
 * @property {number} [maxLength]
 * @property {string} [pattern] Source of a regular expression, matched against the whole value.
 * @property {string[]} [enum]
 * @property {boolean} [additionalProperties] Always `false` for tool inputs.
 * @property {string} [description]
 */

/**
 * @typedef {Object} ToolAnnotations
 * @property {boolean} readOnlyHint `true` for the two read tools, `false` for `draftCommunityAppeal`.
 * @property {boolean} [untrustedContentHint] `true` when the tool handles text written by someone else.
 * @property {boolean} [consequentialHint]
 */

/**
 * The client object a WebMCP runtime passes as the second argument of `execute`.
 * `requestUserInteraction` may be missing; `requestApproval` then falls back to the page dialog.
 * @typedef {Object} ToolClient
 * @property {(callback: () => Promise<boolean>) => Promise<boolean>} [requestUserInteraction]
 * @property {AbortSignal} [signal]
 */

/**
 * @typedef {Object} AgentTool
 * @property {string} name Stable name.
 * @property {string} description
 * @property {ToolInputSchema} inputSchema
 * @property {ToolAnnotations} annotations
 * @property {(input: unknown, client?: ToolClient) => unknown | Promise<unknown>} execute
 */

/**
 * `reelId` is 1-64 characters from `[A-Za-z0-9_-]`.
 * @typedef {Object} ReelIdInput
 * @property {string} reelId
 */

/**
 * Result of `queryEvidenceTelemetry`. `fpsStability` is the HW1 badge text.
 * @typedef {Object} TelemetryQueryResult
 * @property {string} reelId
 * @property {string} title
 * @property {number} fps
 * @property {TelemetryBadge} fpsStability
 * @property {number} verticalRecoilDeg
 * @property {number} syncOffsetMs
 * @property {true} sample
 */

/**
 * One synthetic ban-log record (`src/data/banTimeline.js`). Timestamps are ISO-8601 strings.
 * @typedef {Object} BanTimelineRecord
 * @property {string} reelId
 * @property {string} banLoggedAt
 * @property {string} proofStartedAt
 */

/**
 * Result of `compareBanTimeline`. `deltaMs` is `proofStartedAt - banLoggedAt` in milliseconds; a negative
 * value means the proof started first. `withinToleranceMs` is true when `|deltaMs| <= toleranceMs`.
 * It states numeric differences between sample timestamps only and makes no verdict about anyone.
 * @typedef {Object} BanTimelineComparison
 * @property {string} reelId
 * @property {string} banLoggedAt
 * @property {string} proofStartedAt
 * @property {number} deltaMs
 * @property {boolean} withinToleranceMs
 * @property {number} toleranceMs
 * @property {true} sample
 */

/**
 * Input of `draftCommunityAppeal`. `verifiedData` is 1-1000 characters after sanitising.
 * @typedef {Object} DraftAppealInput
 * @property {string} reelId
 * @property {string} verifiedData
 */

/**
 * What a human is asked to approve. The dialog shows `title` and the exact `payload` as plain text.
 * @typedef {Object} ApprovalDetails
 * @property {string} title
 * @property {string} payload
 */

/**
 * @typedef {Object} PendingApproval
 * @property {string} id
 * @property {ApprovalDetails} details
 */

/**
 * @typedef {Object} ApprovalGate
 * @property {(details: ApprovalDetails) => Promise<boolean>} request Resolves `true` only on approval. A new request while one is pending queues behind it.
 * @property {() => PendingApproval | null} getPending
 * @property {(id: string, approved: boolean) => void} resolve A stale or unknown id is ignored.
 * @property {(listener: () => void) => () => void} subscribe Returns the unsubscribe function.
 */

/**
 * @typedef {Object} RateLimiter
 * @property {() => boolean} tryAcquire `false` when the rolling window is full.
 */

/**
 * @typedef {Object} RateLimiterOptions
 * @property {number} limit Calls allowed per window. The read tools use 100.
 * @property {number} windowMs Rolling window length. The read tools use 60000.
 * @property {() => number} [now] Injected clock in milliseconds.
 */

export {}
