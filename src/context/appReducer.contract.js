/** @typedef {'dark' | 'light'} AppTheme */
/** @typedef {'reels' | 'evidence' | 'chat'} AppTab */
/** @typedef {'api' | 'demo'} ReelsSource */

/**
 * @typedef {Object} EvidenceClip
 * @property {string} _id
 * @property {string} [title]
 * @property {string} [player]
 * @property {string} [tag]
 */

/**
 * @typedef {Object} ChatMessage
 * @property {string} _id
 * @property {string} [text]
 * @property {string} [senderName]
 * @property {string} [roomId]
 */

/**
 * @typedef {Object} AppState
 * @property {AppTheme} theme
 * @property {AppTab} activeTab
 * @property {string} activeRoom
 * @property {readonly EvidenceClip[]} evidenceList
 * @property {string} filterTag
 * @property {number} currentPage
 * @property {number} pageSize
 * @property {readonly ChatMessage[]} messages
 * @property {readonly import('../components/recoilTelemetry.contract.js').TelemetryReel[]} reels
 * @property {ReelsSource} reelsSource
 * @property {string} reelPlayer Raw filter input; `'all'` means no filter.
 * @property {string} reelStage Raw filter input; `'all'` means no filter.
 * @property {AppealDraft | null} appealDraft A draft staged by the `draftCommunityAppeal` tool after human approval.
 */

/**
 * Text staged in the chat composer for a human to read and send. It is never sent by a tool.
 * `id` comes from the caller (`crypto.randomUUID()`), so the reducer stays pure.
 * @typedef {Object} AppealDraft
 * @property {string} id
 * @property {string} reelId
 * @property {string} text 1-2000 characters.
 */

/**
 * @typedef {{ type: 'SET_THEME', theme: AppTheme }} SetThemeAction
 * @typedef {{ type: 'TOGGLE_THEME' }} ToggleThemeAction
 * @typedef {{ type: 'SET_ACTIVE_TAB', activeTab: AppTab }} SetActiveTabAction
 * @typedef {{ type: 'SET_ACTIVE_ROOM', roomId: string }} SetActiveRoomAction
 * @typedef {{ type: 'SET_EVIDENCE_LIST', evidenceList: readonly EvidenceClip[] }} SetEvidenceListAction
 * @typedef {{ type: 'SET_FILTER_TAG', filterTag: string }} SetFilterTagAction
 * @typedef {{ type: 'SET_CURRENT_PAGE', currentPage: number }} SetCurrentPageAction
 * @typedef {{ type: 'SET_PAGE_SIZE', pageSize: number }} SetPageSizeAction
 * @typedef {{ type: 'SET_REELS', reels: readonly import('../components/recoilTelemetry.contract.js').TelemetryReel[], source: ReelsSource }} SetReelsAction
 * @typedef {{ type: 'SET_REEL_PLAYER', reelPlayer: string }} SetReelPlayerAction
 * @typedef {{ type: 'SET_REEL_STAGE', reelStage: string }} SetReelStageAction
 * @typedef {{ type: 'SET_APPEAL_DRAFT', id: string, reelId: string, text: string }} SetAppealDraftAction
 * @typedef {{ type: 'CLEAR_APPEAL_DRAFT' }} ClearAppealDraftAction
 * @typedef {{ type: 'APPEND_MESSAGE', message: ChatMessage }} AppendMessageAction
 * @typedef {{ type: 'CLEAR_MESSAGES' }} ClearMessagesAction
 * @typedef {SetThemeAction | ToggleThemeAction | SetActiveTabAction | SetActiveRoomAction | SetEvidenceListAction | SetFilterTagAction | SetCurrentPageAction | SetPageSizeAction | SetReelsAction | SetReelPlayerAction | SetReelStageAction | SetAppealDraftAction | ClearAppealDraftAction | AppendMessageAction | ClearMessagesAction} AppAction
 */

export {}
