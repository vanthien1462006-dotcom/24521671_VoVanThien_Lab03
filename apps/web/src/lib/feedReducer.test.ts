import { describe, expect, it } from 'vitest'
import type { FeedState, PendingPost } from '../types/feedActions.ts'
import type { Post } from '../types/post.ts'
import { feedReducer, INITIAL_FEED_STATE } from './feedReducer.ts'

function post(id: string): Post {
  return {
    _id: id,
    authorUid: 'uid-1',
    username: 'sample_user',
    caption: `Caption ${id}`,
    mediaUrl: `https://res.cloudinary.com/sample-cloud/image/upload/${id}.png`,
    createdAt: '2026-12-24T08:00:00.000Z',
  }
}

function pending(id: string): PendingPost {
  return { ...post(id), pending: true }
}

function ids(state: FeedState): string[] {
  return state.posts.map((item) => item._id)
}

function frozen(state: FeedState): FeedState {
  return Object.freeze({ posts: Object.freeze([...state.posts]) })
}

describe('feedReducer', () => {
  it('starts empty', () => {
    expect(INITIAL_FEED_STATE.posts).toEqual([])
  })

  describe('LOADED', () => {
    it('fills an empty feed in the loaded order', () => {
      const next = feedReducer(INITIAL_FEED_STATE, { type: 'LOADED', posts: [post('b'), post('a')] })
      expect(ids(next)).toEqual(['b', 'a'])
    })

    it('keeps realtime and pending posts that the load lacks in front, without duplicates (D36)', () => {
      const state = frozen({ posts: [pending('pending-1'), post('c'), post('b')] })
      const next = feedReducer(state, { type: 'LOADED', posts: [post('b'), post('a')] })
      expect(ids(next)).toEqual(['pending-1', 'c', 'b', 'a'])
    })
  })

  describe('DELTA', () => {
    it('prepends a new post', () => {
      const state = frozen({ posts: [post('a')] })
      expect(ids(feedReducer(state, { type: 'DELTA', post: post('b') }))).toEqual(['b', 'a'])
    })

    it('returns the same state for a known _id', () => {
      const state = frozen({ posts: [post('a')] })
      expect(feedReducer(state, { type: 'DELTA', post: post('a') })).toBe(state)
    })
  })

  describe('OPTIMISTIC_ADD', () => {
    it('prepends the pending post', () => {
      const state = frozen({ posts: [post('a')] })
      const next = feedReducer(state, { type: 'OPTIMISTIC_ADD', pending: pending('pending-1') })
      expect(ids(next)).toEqual(['pending-1', 'a'])
      expect(next.posts[0]).toMatchObject({ pending: true })
    })

    it('returns the same state when the pending id is already shown', () => {
      const state = frozen({ posts: [pending('pending-1')] })
      expect(feedReducer(state, { type: 'OPTIMISTIC_ADD', pending: pending('pending-1') })).toBe(state)
    })
  })

  describe('CONFIRM', () => {
    it('replaces the pending post with the real one at the same place', () => {
      const state = frozen({ posts: [post('z'), pending('pending-1'), post('a')] })
      const next = feedReducer(state, { type: 'CONFIRM', pendingId: 'pending-1', post: post('b') })
      expect(ids(next)).toEqual(['z', 'b', 'a'])
      expect(next.posts[1]).not.toHaveProperty('pending')
    })

    it('gives one copy when the realtime insert arrives before the HTTP answer', () => {
      let state = feedReducer(INITIAL_FEED_STATE, { type: 'OPTIMISTIC_ADD', pending: pending('pending-1') })
      state = feedReducer(state, { type: 'DELTA', post: post('b') })
      state = feedReducer(state, { type: 'CONFIRM', pendingId: 'pending-1', post: post('b') })
      expect(ids(state)).toEqual(['b'])
    })

    it('gives one copy when the HTTP answer arrives before the realtime insert', () => {
      let state = feedReducer(INITIAL_FEED_STATE, { type: 'OPTIMISTIC_ADD', pending: pending('pending-1') })
      state = feedReducer(state, { type: 'CONFIRM', pendingId: 'pending-1', post: post('b') })
      state = feedReducer(state, { type: 'DELTA', post: post('b') })
      expect(ids(state)).toEqual(['b'])
    })

    it('inserts the post in front when the pending copy is already gone', () => {
      const state = frozen({ posts: [post('a')] })
      expect(ids(feedReducer(state, { type: 'CONFIRM', pendingId: 'pending-1', post: post('b') }))).toEqual(['b', 'a'])
    })

    it('returns the same state when nothing changes', () => {
      const state = frozen({ posts: [post('b')] })
      expect(feedReducer(state, { type: 'CONFIRM', pendingId: 'pending-1', post: post('b') })).toBe(state)
    })
  })

  describe('ROLLBACK', () => {
    it('removes the pending post', () => {
      const state = frozen({ posts: [pending('pending-1'), post('a')] })
      expect(ids(feedReducer(state, { type: 'ROLLBACK', pendingId: 'pending-1' }))).toEqual(['a'])
    })

    it('returns the same state for an unknown pending id', () => {
      const state = frozen({ posts: [post('a')] })
      expect(feedReducer(state, { type: 'ROLLBACK', pendingId: 'pending-1' })).toBe(state)
    })

    it('never removes a confirmed post that shares the id', () => {
      const state = frozen({ posts: [post('pending-1')] })
      expect(feedReducer(state, { type: 'ROLLBACK', pendingId: 'pending-1' })).toBe(state)
    })
  })

  it('never mutates its input', () => {
    const state = frozen({ posts: [pending('pending-1'), post('a')] })
    const before = JSON.stringify(state)
    feedReducer(state, { type: 'LOADED', posts: [post('b')] })
    feedReducer(state, { type: 'DELTA', post: post('c') })
    feedReducer(state, { type: 'OPTIMISTIC_ADD', pending: pending('pending-2') })
    feedReducer(state, { type: 'CONFIRM', pendingId: 'pending-1', post: post('d') })
    feedReducer(state, { type: 'ROLLBACK', pendingId: 'pending-1' })
    expect(JSON.stringify(state)).toBe(before)
  })
})
