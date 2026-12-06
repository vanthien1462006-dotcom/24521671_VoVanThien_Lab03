import assert from 'node:assert/strict'
import test from 'node:test'
import { appReducer, initialAppState } from './appReducer.js'

const clips = Object.freeze([
  Object.freeze({ _id: 'clip-1', player: 'Himass', tag: 'replay' }),
  Object.freeze({ _id: 'clip-2', player: 'TanVuu', tag: 'handcam' }),
  Object.freeze({ _id: 'clip-3', player: 'Himass', tag: 'replay' }),
])

function stateWithEvidence() {
  return appReducer(initialAppState, { type: 'SET_EVIDENCE_LIST', evidenceList: clips })
}

function stateWithMessages() {
  return appReducer(
    appReducer(initialAppState, {
      type: 'APPEND_MESSAGE',
      message: { _id: 'message-1', roomId: 'telemetry', text: 'Verified clip' },
    }),
    { type: 'APPEND_MESSAGE', message: { _id: 'message-2', roomId: 'telemetry', text: 'Review complete' } },
  )
}

test('initialAppState has the Lab 5 defaults and frozen empty collections', () => {
  assert.deepEqual(initialAppState, {
    theme: 'dark',
    activeTab: 'reels',
    activeRoom: 'appeals',
    evidenceList: [],
    filterTag: 'all',
    currentPage: 1,
    pageSize: 6,
    messages: [],
    reels: [],
    reelsSource: 'api',
    reelPlayer: 'all',
    reelStage: 'all',
    appealDraft: null,
  })
  assert.ok(Object.isFrozen(initialAppState))
  assert.ok(Object.isFrozen(initialAppState.evidenceList))
  assert.ok(Object.isFrozen(initialAppState.messages))
  assert.ok(Object.isFrozen(initialAppState.reels))
})

test('SET_THEME and SET_ACTIVE_TAB update only their fields', () => {
  const themed = appReducer(initialAppState, { type: 'SET_THEME', theme: 'light' })
  assert.equal(themed.theme, 'light')
  assert.equal(themed.activeTab, initialAppState.activeTab)
  assert.equal(appReducer(themed, { type: 'SET_ACTIVE_TAB', activeTab: 'evidence' }).activeTab, 'evidence')
  assert.equal(appReducer(themed, { type: 'SET_THEME', theme: 'light' }), themed)
  assert.throws(() => appReducer(themed, { type: 'SET_THEME', theme: 'blue' }), RangeError)
  assert.throws(() => appReducer(themed, { type: 'SET_ACTIVE_TAB', activeTab: 'settings' }), RangeError)
})

test('TOGGLE_THEME flips theme without requiring a state-reading consumer', () => {
  const light = appReducer(initialAppState, { type: 'TOGGLE_THEME' })
  const dark = appReducer(light, { type: 'TOGGLE_THEME' })
  assert.equal(light.theme, 'light')
  assert.equal(dark.theme, 'dark')
  assert.equal(initialAppState.theme, 'dark')
})

test('SET_ACTIVE_ROOM changes rooms and clears old messages', () => {
  const withMessages = stateWithMessages()
  const next = appReducer(withMessages, { type: 'SET_ACTIVE_ROOM', roomId: 'hen-ho' })
  assert.equal(next.activeRoom, 'hen-ho')
  assert.deepEqual(next.messages, [])
  assert.equal(withMessages.messages.length, 2)
  assert.equal(appReducer(next, { type: 'SET_ACTIVE_ROOM', roomId: 'hen-ho' }), next)
  assert.throws(() => appReducer(next, { type: 'SET_ACTIVE_ROOM', roomId: '  ' }), TypeError)
})

test('SET_ACTIVE_ROOM rejects rooms that are not in the room list and keeps the old state', () => {
  for (const roomId of ['telemetry', 'general', 'support', 'Appeals', '__proto__']) {
    assert.throws(() => appReducer(initialAppState, { type: 'SET_ACTIVE_ROOM', roomId }), RangeError, roomId)
  }
  assert.equal(initialAppState.activeRoom, 'appeals')
})

test('the default room is appeals', () => {
  assert.equal(initialAppState.activeRoom, 'appeals')
})

test('SET_EVIDENCE_LIST copies and freezes records and resets pagination', () => {
  const previous = Object.freeze({ ...initialAppState, currentPage: 3 })
  const next = appReducer(previous, { type: 'SET_EVIDENCE_LIST', evidenceList: clips })
  assert.equal(next.currentPage, 1)
  assert.notEqual(next.evidenceList, clips)
  assert.ok(Object.isFrozen(next.evidenceList))
  assert.ok(Object.isFrozen(next.evidenceList[0]))
  assert.equal(clips[0]._id, 'clip-1')
  assert.throws(() => appReducer(previous, { type: 'SET_EVIDENCE_LIST', evidenceList: [{ title: 'No id' }] }), TypeError)
  assert.throws(
    () => appReducer(previous, { type: 'SET_EVIDENCE_LIST', evidenceList: [{ _id: 'same' }, { _id: 'same' }] }),
    TypeError,
  )
})

test('SET_FILTER_TAG resets pagination and rejects non-string input', () => {
  const previous = Object.freeze({ ...stateWithEvidence(), currentPage: 2 })
  const next = appReducer(previous, { type: 'SET_FILTER_TAG', filterTag: 'handcam' })
  assert.equal(next.filterTag, 'handcam')
  assert.equal(next.currentPage, 1)
  assert.equal(previous.currentPage, 2)
  assert.throws(() => appReducer(previous, { type: 'SET_FILTER_TAG', filterTag: 3 }), TypeError)
})

test('SET_CURRENT_PAGE validates and clamps to the available pages', () => {
  const state = stateWithEvidence()
  assert.equal(appReducer(state, { type: 'SET_CURRENT_PAGE', currentPage: 99 }).currentPage, 1)
  const paged = appReducer(state, { type: 'SET_PAGE_SIZE', pageSize: 1 })
  assert.equal(appReducer(paged, { type: 'SET_CURRENT_PAGE', currentPage: 3 }).currentPage, 3)
  assert.equal(appReducer(paged, { type: 'SET_CURRENT_PAGE', currentPage: 4 }).currentPage, 3)
  assert.throws(() => appReducer(state, { type: 'SET_CURRENT_PAGE', currentPage: 0 }), TypeError)
  assert.throws(() => appReducer(state, { type: 'SET_CURRENT_PAGE', currentPage: 1.5 }), TypeError)
})

test('SET_PAGE_SIZE validates and clamps the current page', () => {
  const state = appReducer(stateWithEvidence(), { type: 'SET_PAGE_SIZE', pageSize: 1 })
  const lastPage = appReducer(state, { type: 'SET_CURRENT_PAGE', currentPage: 3 })
  const next = appReducer(lastPage, { type: 'SET_PAGE_SIZE', pageSize: 2 })
  assert.equal(next.pageSize, 2)
  assert.equal(next.currentPage, 2)
  assert.throws(() => appReducer(state, { type: 'SET_PAGE_SIZE', pageSize: 0 }), TypeError)
})

test('APPEND_MESSAGE copies and freezes each message without mutating prior state', () => {
  const previous = initialAppState
  const message = { _id: 'message-1', text: 'New evidence' }
  const next = appReducer(previous, { type: 'APPEND_MESSAGE', message })
  assert.deepEqual(next.messages, [message])
  assert.ok(Object.isFrozen(next.messages))
  assert.ok(Object.isFrozen(next.messages[0]))
  assert.deepEqual(previous.messages, [])
  assert.equal(message._id, 'message-1')
  assert.equal(appReducer(next, { type: 'APPEND_MESSAGE', message }), next)
  assert.throws(() => appReducer(next, { type: 'APPEND_MESSAGE', message: { text: 'No id' } }), TypeError)
})

test('CLEAR_MESSAGES drops the room history without mutating it', () => {
  const previous = stateWithMessages()
  const next = appReducer(previous, { type: 'CLEAR_MESSAGES' })
  assert.deepEqual(next.messages, [])
  assert.equal(previous.messages.length, 2)
  assert.equal(appReducer(next, { type: 'CLEAR_MESSAGES' }), next)
})

const reelRecords = Object.freeze([
  Object.freeze({ _id: 'reel-1', title: 'One', playerTag: 'himass', stage: 'finals' }),
  Object.freeze({ _id: 'reel-2', title: 'Two', playerTag: 'tanvuu', stage: 'qualifier' }),
])

test('SET_REELS copies and freezes the reels and records their source', () => {
  const input = [{ _id: 'reel-1', title: 'One' }, { _id: 'reel-2', title: 'Two' }]
  const next = appReducer(initialAppState, { type: 'SET_REELS', reels: input, source: 'demo' })
  assert.deepEqual(next.reels, input)
  assert.notEqual(next.reels, input)
  assert.equal(next.reelsSource, 'demo')
  assert.ok(Object.isFrozen(next.reels))
  assert.ok(next.reels.every((reel) => Object.isFrozen(reel)))
  assert.deepEqual(initialAppState.reels, [])
  assert.equal(input.length, 2)
})

test('SET_REELS keeps the current filter values', () => {
  const filtered = appReducer(
    appReducer(initialAppState, { type: 'SET_REEL_PLAYER', reelPlayer: 'himass' }),
    { type: 'SET_REEL_STAGE', reelStage: 'finals' },
  )
  const next = appReducer(filtered, { type: 'SET_REELS', reels: reelRecords, source: 'api' })
  assert.equal(next.reelPlayer, 'himass')
  assert.equal(next.reelStage, 'finals')
})

test('SET_REELS rejects bad lists, duplicate or empty ids and unknown sources', () => {
  assert.throws(() => appReducer(initialAppState, { type: 'SET_REELS', reels: null, source: 'api' }), TypeError)
  assert.throws(() => appReducer(initialAppState, { type: 'SET_REELS', reels: [{ title: 'x' }], source: 'api' }), TypeError)
  assert.throws(() => appReducer(initialAppState, { type: 'SET_REELS', reels: [{ _id: ' ' }], source: 'api' }), TypeError)
  assert.throws(
    () => appReducer(initialAppState, { type: 'SET_REELS', reels: [{ _id: 'a' }, { _id: 'a' }], source: 'api' }),
    TypeError,
  )
  assert.throws(() => appReducer(initialAppState, { type: 'SET_REELS', reels: reelRecords, source: 'cache' }), RangeError)
})

test('SET_REEL_PLAYER stores the raw filter value and ignores a repeat', () => {
  const next = appReducer(initialAppState, { type: 'SET_REEL_PLAYER', reelPlayer: 'tanvuu' })
  assert.equal(next.reelPlayer, 'tanvuu')
  assert.equal(initialAppState.reelPlayer, 'all')
  assert.equal(appReducer(next, { type: 'SET_REEL_PLAYER', reelPlayer: 'tanvuu' }), next)
  assert.throws(() => appReducer(next, { type: 'SET_REEL_PLAYER', reelPlayer: 3 }), TypeError)
})

test('SET_REEL_STAGE stores the raw filter value and ignores a repeat', () => {
  const next = appReducer(initialAppState, { type: 'SET_REEL_STAGE', reelStage: 'finals' })
  assert.equal(next.reelStage, 'finals')
  assert.equal(initialAppState.reelStage, 'all')
  assert.equal(appReducer(next, { type: 'SET_REEL_STAGE', reelStage: 'finals' }), next)
  assert.throws(() => appReducer(next, { type: 'SET_REEL_STAGE', reelStage: undefined }), TypeError)
})

test('reel filters do not store a derived list and leave other state untouched', () => {
  const next = appReducer(initialAppState, { type: 'SET_REEL_PLAYER', reelPlayer: 'himass' })
  assert.deepEqual(Object.keys(next), Object.keys(initialAppState))
  assert.equal(next.evidenceList, initialAppState.evidenceList)
  assert.equal(next.messages, initialAppState.messages)
})

const draft = { id: 'draft-1', reelId: 'demo-reel-01', text: 'Sample appeal text for review.' }

test('SET_APPEAL_DRAFT stores a frozen copy of the draft without mutating prior state', () => {
  const next = appReducer(initialAppState, { type: 'SET_APPEAL_DRAFT', ...draft })
  assert.deepEqual(next.appealDraft, draft)
  assert.ok(Object.isFrozen(next.appealDraft))
  assert.equal(initialAppState.appealDraft, null)
  assert.deepEqual(Object.keys(next), Object.keys(initialAppState))
  assert.equal(next.messages, initialAppState.messages)
})

test('SET_APPEAL_DRAFT keeps only id, reelId and text', () => {
  const next = appReducer(initialAppState, { type: 'SET_APPEAL_DRAFT', ...draft, extra: 'ignored', type2: 'x' })
  assert.deepEqual(Object.keys(next.appealDraft).toSorted(), ['id', 'reelId', 'text'])
})

test('SET_APPEAL_DRAFT replaces an earlier draft and ignores an identical repeat', () => {
  const first = appReducer(initialAppState, { type: 'SET_APPEAL_DRAFT', ...draft })
  assert.equal(appReducer(first, { type: 'SET_APPEAL_DRAFT', ...draft }), first)
  const second = appReducer(first, { type: 'SET_APPEAL_DRAFT', ...draft, id: 'draft-2', text: 'Another draft.' })
  assert.equal(second.appealDraft.id, 'draft-2')
  assert.equal(first.appealDraft.id, 'draft-1')
})

test('SET_APPEAL_DRAFT rejects empty or malformed fields and over-long text', () => {
  const run = (patch) => () => appReducer(initialAppState, { type: 'SET_APPEAL_DRAFT', ...draft, ...patch })
  assert.throws(run({ text: '' }), TypeError)
  assert.throws(run({ text: '   \n ' }), TypeError)
  assert.throws(run({ text: 42 }), TypeError)
  assert.throws(run({ id: '' }), TypeError)
  assert.throws(run({ id: undefined }), TypeError)
  assert.throws(run({ reelId: ' ' }), TypeError)
  assert.throws(run({ reelId: null }), TypeError)
  assert.throws(run({ text: 'x'.repeat(2001) }), RangeError)
  assert.equal(appReducer(initialAppState, { type: 'SET_APPEAL_DRAFT', ...draft, text: 'x'.repeat(2000) }).appealDraft.text.length, 2000)
})

test('CLEAR_APPEAL_DRAFT removes the draft and ignores a repeat', () => {
  const withDraft = appReducer(initialAppState, { type: 'SET_APPEAL_DRAFT', ...draft })
  const cleared = appReducer(withDraft, { type: 'CLEAR_APPEAL_DRAFT' })
  assert.equal(cleared.appealDraft, null)
  assert.deepEqual(withDraft.appealDraft, draft)
  assert.equal(appReducer(cleared, { type: 'CLEAR_APPEAL_DRAFT' }), cleared)
})

test('appReducer rejects malformed and unknown actions', () => {
  assert.throws(() => appReducer(initialAppState, null), TypeError)
  assert.throws(() => appReducer(initialAppState, { type: 'UNKNOWN' }), RangeError)
})
