import { describe, expect, it } from 'vitest'
import type { FeedState } from '../types/feedActions.ts'
import type { Post } from '../types/post.ts'
import { feedReducer, INITIAL_FEED_STATE } from './feedReducer.ts'

const REQUEST_ID = '0f8fad5b-d9cb-469f-a165-70867728950e'

function post(id: string, clientRequestId?: string): Post {
  return {
    _id: id,
    authorUid: 'uid-1',
    username: 'sample_user',
    caption: `Caption ${id}`,
    mediaUrl: `https://res.cloudinary.com/sample-cloud/image/upload/${id}.png`,
    createdAt: '2026-12-24T08:00:00.000Z',
    ...(clientRequestId === undefined ? {} : { clientRequestId }),
  }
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

    it('keeps realtime and confirmed posts that the load lacks in front, without duplicates (D36)', () => {
      const state = frozen({ posts: [post('mine'), post('c'), post('b')] })
      const next = feedReducer(state, { type: 'LOADED', posts: [post('b'), post('a')] })
      expect(ids(next)).toEqual(['mine', 'c', 'b', 'a'])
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

  describe('CONFIRMED', () => {
    it('prepends the created post', () => {
      const state = frozen({ posts: [post('a')] })
      expect(ids(feedReducer(state, { type: 'CONFIRMED', post: post('b', REQUEST_ID) }))).toEqual(['b', 'a'])
    })

    it('gives one copy when the realtime insert arrives before the HTTP answer', () => {
      let state = feedReducer(INITIAL_FEED_STATE, { type: 'DELTA', post: post('b', REQUEST_ID) })
      state = feedReducer(state, { type: 'CONFIRMED', post: post('b', REQUEST_ID) })
      expect(ids(state)).toEqual(['b'])
    })

    it('gives one copy when the HTTP answer arrives before the realtime insert', () => {
      let state = feedReducer(INITIAL_FEED_STATE, { type: 'CONFIRMED', post: post('b', REQUEST_ID) })
      state = feedReducer(state, { type: 'DELTA', post: post('b', REQUEST_ID) })
      expect(ids(state)).toEqual(['b'])
    })

    it('returns the same state when the _id is already shown', () => {
      const state = frozen({ posts: [post('b')] })
      expect(feedReducer(state, { type: 'CONFIRMED', post: post('b') })).toBe(state)
    })

    it('returns the same state when a post with the same clientRequestId is already shown', () => {
      const state = frozen({ posts: [post('b', REQUEST_ID)] })
      expect(feedReducer(state, { type: 'CONFIRMED', post: post('other', REQUEST_ID) })).toBe(state)
    })

    it('inserts posts without a clientRequestId by _id only', () => {
      const state = frozen({ posts: [post('a')] })
      expect(ids(feedReducer(state, { type: 'CONFIRMED', post: post('b') }))).toEqual(['b', 'a'])
    })
  })

  describe('UPDATED', () => {
    it('replaces the post with the same _id in place', () => {
      const state = frozen({ posts: [post('a'), post('b'), post('c')] })
      const next = feedReducer(state, { type: 'UPDATED', post: { ...post('b'), caption: 'new caption' } })
      expect(ids(next)).toEqual(['a', 'b', 'c'])
      expect(next.posts[1]?.caption).toBe('new caption')
    })

    it('returns the same state for an unknown _id', () => {
      const state = frozen({ posts: [post('a')] })
      expect(feedReducer(state, { type: 'UPDATED', post: post('z') })).toBe(state)
    })
  })

  it('never mutates its input', () => {
    const state = frozen({ posts: [post('a', REQUEST_ID)] })
    const before = JSON.stringify(state)
    feedReducer(state, { type: 'LOADED', posts: [post('b')] })
    feedReducer(state, { type: 'DELTA', post: post('c') })
    feedReducer(state, { type: 'CONFIRMED', post: post('d') })
    feedReducer(state, { type: 'UPDATED', post: { ...post('a'), caption: 'x' } })
    expect(JSON.stringify(state)).toBe(before)
  })
})
