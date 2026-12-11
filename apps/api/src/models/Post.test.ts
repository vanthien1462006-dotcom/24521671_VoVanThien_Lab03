import { describe, expect, it } from 'vitest'
import { PostModel, postSchema } from './Post.ts'

const valid = {
  authorUid: 'uid-1',
  username: 'sample_user',
  caption: 'Sample caption',
  mediaUrl: 'https://res.cloudinary.com/sample-cloud/image/upload/a.jpg',
}

describe('Post model', () => {
  it('accepts a complete document', () => {
    expect(new PostModel(valid).validateSync()).toBeUndefined()
  })

  it('requires authorUid, username, caption and mediaUrl', () => {
    for (const key of ['authorUid', 'username', 'caption', 'mediaUrl'] as const) {
      const copy: Record<string, unknown> = { ...valid }
      delete copy[key]
      const error = new PostModel(copy).validateSync()
      expect(error?.errors[key], key).toBeDefined()
    }
  })

  it('has exactly the four document fields plus the automatic ones', () => {
    const paths = Object.keys(postSchema.paths).sort()
    expect(paths).toEqual(['__v', '_id', 'authorUid', 'caption', 'createdAt', 'mediaUrl', 'updatedAt', 'username'])
  })

  it('has timestamps enabled', () => {
    expect(postSchema.get('timestamps')).toBe(true)
  })

  it('indexes createdAt descending', () => {
    const indexes = postSchema.indexes()
    expect(indexes.some(([fields]) => JSON.stringify(fields) === JSON.stringify({ createdAt: -1 }))).toBe(true)
  })
})
