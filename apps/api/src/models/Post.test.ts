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

  it('has the four document fields, clientRequestId, moderatorVerified and the automatic ones', () => {
    const paths = Object.keys(postSchema.paths).sort()
    expect(paths).toEqual([
      '__v',
      '_id',
      'authorUid',
      'caption',
      'clientRequestId',
      'createdAt',
      'mediaUrl',
      'moderatorVerified',
      'updatedAt',
      'username',
    ])
  })

  it('keeps a document without clientRequestId valid', () => {
    expect(new PostModel(valid).validateSync()).toBeUndefined()
    expect(new PostModel(valid).get('clientRequestId')).toBeUndefined()
  })

  it('stores a clientRequestId as a string', () => {
    const id = '0f8fad5b-d9cb-469f-a165-70867728950e'
    const doc = new PostModel({ ...valid, clientRequestId: id })
    expect(doc.validateSync()).toBeUndefined()
    expect(doc.get('clientRequestId')).toBe(id)
  })

  it('has a unique index on clientRequestId limited to documents that have one', () => {
    const index = postSchema.indexes().find(([fields]) => JSON.stringify(fields) === JSON.stringify({ clientRequestId: 1 }))
    expect(index).toBeDefined()
    expect(index?.[1]).toMatchObject({
      unique: true,
      partialFilterExpression: { clientRequestId: { $type: 'string' } },
    })
  })

  it('has timestamps enabled', () => {
    expect(postSchema.get('timestamps')).toBe(true)
  })

  it('indexes createdAt descending', () => {
    const indexes = postSchema.indexes()
    expect(indexes.some(([fields]) => JSON.stringify(fields) === JSON.stringify({ createdAt: -1 }))).toBe(true)
  })

  it('defaults moderatorVerified to false and stores true', () => {
    expect(new PostModel(valid).get('moderatorVerified')).toBe(false)
    const doc = new PostModel({ ...valid, moderatorVerified: true })
    expect(doc.validateSync()).toBeUndefined()
    expect(doc.get('moderatorVerified')).toBe(true)
  })
})
