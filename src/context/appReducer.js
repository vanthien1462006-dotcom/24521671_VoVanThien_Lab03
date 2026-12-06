import { DEFAULT_CHAT_ROOM_ID, isChatRoomId } from '../data/chatRooms.js'

/** @typedef {import('./appReducer.contract.js').AppState} AppState */
/** @typedef {import('./appReducer.contract.js').AppAction} AppAction */

const EMPTY_LIST = Object.freeze([])
const THEMES = new Set(['dark', 'light'])
const TABS = new Set(['reels', 'evidence', 'chat'])
const REEL_SOURCES = new Set(['api', 'demo'])
// Same cap as a chat message on the server, so a staged draft can always be sent.
const MAX_APPEAL_DRAFT_LENGTH = 2000

/** @type {AppState} */
export const initialAppState = Object.freeze({
  theme: 'dark',
  activeTab: 'reels',
  activeRoom: DEFAULT_CHAT_ROOM_ID,
  evidenceList: EMPTY_LIST,
  filterTag: 'all',
  currentPage: 1,
  pageSize: 6,
  messages: EMPTY_LIST,
  reels: EMPTY_LIST,
  reelsSource: 'api',
  reelPlayer: 'all',
  reelStage: 'all',
  appealDraft: null,
})

/** @param {unknown} value */
function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** @param {number} value @param {string} name */
function requirePositiveInteger(value, name) {
  if (!Number.isInteger(value) || value < 1) {
    throw new TypeError(`${name} must be a positive integer`)
  }
}

/** @param {number} pageSize @param {number} count */
function maxPage(pageSize, count) {
  return Math.max(1, Math.ceil(count / pageSize))
}

/** @param {number} page @param {number} pageSize @param {number} count */
function clampPage(page, pageSize, count) {
  return Math.min(page, maxPage(pageSize, count))
}

/** @param {unknown} evidenceList */
function copyEvidenceList(evidenceList) {
  if (!Array.isArray(evidenceList)) {
    throw new TypeError('evidenceList must be an array')
  }

  const ids = new Set()
  return Object.freeze(
    evidenceList.map((clip) => {
      if (!isRecord(clip) || typeof clip._id !== 'string' || clip._id.trim() === '') {
        throw new TypeError('Each evidence clip must have a non-empty _id')
      }
      if (ids.has(clip._id)) throw new TypeError(`Duplicate evidence clip _id: ${clip._id}`)
      ids.add(clip._id)
      return Object.freeze({ ...clip })
    }),
  )
}

/** @param {unknown} reels */
function copyReels(reels) {
  if (!Array.isArray(reels)) throw new TypeError('reels must be an array')

  const ids = new Set()
  return Object.freeze(
    reels.map((reel) => {
      if (!isRecord(reel) || typeof reel._id !== 'string' || reel._id.trim() === '') {
        throw new TypeError('Each reel must have a non-empty _id')
      }
      if (ids.has(reel._id)) throw new TypeError(`Duplicate reel _id: ${reel._id}`)
      ids.add(reel._id)
      return Object.freeze({ ...reel })
    }),
  )
}

/** @param {unknown} value @param {string} name */
function requireNonEmptyString(value, name) {
  if (typeof value !== 'string' || value.trim() === '') throw new TypeError(`${name} must be a non-empty string`)
}

/** @param {{ id?: unknown, reelId?: unknown, text?: unknown }} action */
function copyAppealDraft({ id, reelId, text }) {
  requireNonEmptyString(id, 'id')
  requireNonEmptyString(reelId, 'reelId')
  requireNonEmptyString(text, 'text')
  if (text.length > MAX_APPEAL_DRAFT_LENGTH) {
    throw new RangeError(`text must be at most ${MAX_APPEAL_DRAFT_LENGTH} characters`)
  }
  return Object.freeze({ id, reelId, text })
}

/** @param {unknown} message */
function copyMessage(message) {
  if (!isRecord(message) || typeof message._id !== 'string' || message._id.trim() === '') {
    throw new TypeError('message must have a non-empty _id')
  }
  return Object.freeze({ ...message })
}

/**
 * Pure Lab 5 application state transition. This function never mutates its inputs and performs no
 * effects; DOM synchronization and network subscriptions belong in their owning components/hooks.
 * @param {AppState} state
 * @param {AppAction} action
 * @returns {AppState}
 */
export function appReducer(state, action) {
  if (!isRecord(state) || !isRecord(action) || typeof action.type !== 'string') {
    throw new TypeError('appReducer expects a state object and an action with a type')
  }

  switch (action.type) {
    case 'SET_THEME': {
      if (!THEMES.has(action.theme)) throw new RangeError(`Unknown theme: ${action.theme}`)
      return state.theme === action.theme ? state : { ...state, theme: action.theme }
    }
    case 'TOGGLE_THEME':
      return { ...state, theme: state.theme === 'dark' ? 'light' : 'dark' }
    case 'SET_ACTIVE_TAB': {
      if (!TABS.has(action.activeTab)) throw new RangeError(`Unknown tab: ${action.activeTab}`)
      return state.activeTab === action.activeTab ? state : { ...state, activeTab: action.activeTab }
    }
    case 'SET_ACTIVE_ROOM': {
      if (typeof action.roomId !== 'string' || action.roomId.trim() === '') {
        throw new TypeError('roomId must be a non-empty string')
      }
      if (!isChatRoomId(action.roomId)) throw new RangeError(`Unknown chat room: ${action.roomId}`)
      if (state.activeRoom === action.roomId) return state
      return { ...state, activeRoom: action.roomId, messages: EMPTY_LIST }
    }
    case 'SET_EVIDENCE_LIST': {
      const evidenceList = copyEvidenceList(action.evidenceList)
      return { ...state, evidenceList, currentPage: 1 }
    }
    case 'SET_FILTER_TAG': {
      if (typeof action.filterTag !== 'string') throw new TypeError('filterTag must be a string')
      return state.filterTag === action.filterTag ? state : { ...state, filterTag: action.filterTag, currentPage: 1 }
    }
    case 'SET_CURRENT_PAGE': {
      requirePositiveInteger(action.currentPage, 'currentPage')
      const currentPage = clampPage(action.currentPage, state.pageSize, state.evidenceList.length)
      return state.currentPage === currentPage ? state : { ...state, currentPage }
    }
    case 'SET_PAGE_SIZE': {
      requirePositiveInteger(action.pageSize, 'pageSize')
      const currentPage = clampPage(state.currentPage, action.pageSize, state.evidenceList.length)
      return state.pageSize === action.pageSize && state.currentPage === currentPage
        ? state
        : { ...state, pageSize: action.pageSize, currentPage }
    }
    case 'SET_REELS': {
      if (!REEL_SOURCES.has(action.source)) throw new RangeError(`Unknown reel source: ${action.source}`)
      return { ...state, reels: copyReels(action.reels), reelsSource: action.source }
    }
    case 'SET_REEL_PLAYER': {
      if (typeof action.reelPlayer !== 'string') throw new TypeError('reelPlayer must be a string')
      return state.reelPlayer === action.reelPlayer ? state : { ...state, reelPlayer: action.reelPlayer }
    }
    case 'SET_REEL_STAGE': {
      if (typeof action.reelStage !== 'string') throw new TypeError('reelStage must be a string')
      return state.reelStage === action.reelStage ? state : { ...state, reelStage: action.reelStage }
    }
    case 'SET_APPEAL_DRAFT': {
      const appealDraft = copyAppealDraft(action)
      const current = state.appealDraft
      if (current && current.id === appealDraft.id && current.reelId === appealDraft.reelId && current.text === appealDraft.text) {
        return state
      }
      return { ...state, appealDraft }
    }
    case 'CLEAR_APPEAL_DRAFT':
      return state.appealDraft === null ? state : { ...state, appealDraft: null }
    case 'APPEND_MESSAGE': {
      const message = copyMessage(action.message)
      if (state.messages.some((existing) => existing._id === message._id)) return state
      return { ...state, messages: Object.freeze([...state.messages, message]) }
    }
    case 'CLEAR_MESSAGES':
      return state.messages.length === 0 ? state : { ...state, messages: EMPTY_LIST }
    default:
      throw new RangeError(`Unknown app action: ${action.type}`)
  }
}
