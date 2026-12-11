import { describe, expect, it } from 'vitest'
import type { Post } from '../types/post.ts'
import { mergePostDelta } from './mergePostDelta.ts'

function makePost(id: string): Post {
  return {
    _id: id,
    authorUid: 'uid-1',
    username: 'sample_user',
    caption: `caption ${id}`,
    mediaUrl: 'https://res.cloudinary.com/sample-cloud/image/upload/a.jpg',
    createdAt: '2026-12-11T07:00:00.000Z',
  }
}

describe('mergePostDelta', () => {
  it('prepends a post with a new _id', () => {
    const prev = [makePost('a'), makePost('b')]
    const next = mergePostDelta(prev, makePost('c'))
    expect(next.map((post) => post._id)).toEqual(['c', 'a', 'b'])
  })

  it('returns the same array reference for a known _id', () => {
    const prev = [makePost('a'), makePost('b')]
    expect(mergePostDelta(prev, makePost('b'))).toBe(prev)
  })

  it('never mutates the input array', () => {
    const prev = Object.freeze([makePost('a')]) as Post[]
    const next = mergePostDelta(prev, makePost('b'))
    expect(prev).toHaveLength(1)
    expect(next).not.toBe(prev)
  })

  it('works on an empty list', () => {
    expect(mergePostDelta([], makePost('a')).map((post) => post._id)).toEqual(['a'])
  })

  it('keeps the existing object when a duplicate arrives with different content', () => {
    const original = makePost('a')
    const prev = [original]
    const next = mergePostDelta(prev, { ...makePost('a'), caption: 'changed' })
    expect(next[0]).toBe(original)
  })
})
