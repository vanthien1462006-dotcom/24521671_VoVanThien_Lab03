/** @typedef {'dark' | 'light'} AppTheme */
/** @typedef {'reels' | 'evidence' | 'chat'} AppTab */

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
 * @typedef {{ type: 'APPEND_MESSAGE', message: ChatMessage }} AppendMessageAction
 * @typedef {{ type: 'CLEAR_MESSAGES' }} ClearMessagesAction
 * @typedef {SetThemeAction | ToggleThemeAction | SetActiveTabAction | SetActiveRoomAction | SetEvidenceListAction | SetFilterTagAction | SetCurrentPageAction | SetPageSizeAction | AppendMessageAction | ClearMessagesAction} AppAction
 */

export {}
