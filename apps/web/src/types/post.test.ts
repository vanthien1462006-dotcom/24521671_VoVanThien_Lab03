import { describe, expect, it } from 'vitest'
import { PostSchema } from './post.ts'

const validPost = {
  _id: '6650f0c2a1b2c3d4e5f60718',
  authorUid: 'uid-sample-1',
  username: 'sample_user',
  caption: 'Sample caption',
  mediaUrl: 'https://res.cloudinary.com/sample-cloud/image/upload/v1/evidence-feed/a.jpg',
  createdAt: '2026-12-11T07:00:00.000Z',
}

describe('PostSchema', () => {
  it('accepts a valid post', () => {
    expect(PostSchema.safeParse(validPost).success).toBe(true)
  })

  it('accepts and ignores updatedAt', () => {
    const result = PostSchema.safeParse({ ...validPost, updatedAt: '2026-12-11T08:00:00.000Z' })
    expect(result.success).toBe(true)
    if (result.success) {
      expect('updatedAt' in result.data).toBe(false)
    }
  })

  it('rejects a mediaUrl that is not a URL', () => {
    expect(PostSchema.safeParse({ ...validPost, mediaUrl: 'not a url' }).success).toBe(false)
  })

  it('rejects a createdAt that is not an ISO datetime', () => {
    expect(PostSchema.safeParse({ ...validPost, createdAt: 'yesterday' }).success).toBe(false)
  })

  it('rejects a missing _id', () => {
    const withoutId: Record<string, unknown> = { ...validPost }
    delete withoutId._id
    expect(PostSchema.safeParse(withoutId).success).toBe(false)
  })

  it('rejects an empty _id', () => {
    expect(PostSchema.safeParse({ ...validPost, _id: '' }).success).toBe(false)
  })

  it('rejects a missing caption, username or authorUid', () => {
    for (const key of ['caption', 'username', 'authorUid'] as const) {
      const copy: Record<string, unknown> = { ...validPost }
      delete copy[key]
      expect(PostSchema.safeParse(copy).success, key).toBe(false)
    }
  })
})
