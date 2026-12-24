import { describe, expect, it } from 'vitest'
import { createPostSchema, SignRequestSchema, SignResponseSchema } from './mediaSchemas.ts'

describe('SignRequestSchema', () => {
  it('accepts each allowed MIME type with a size in range', () => {
    for (const mimeType of ['image/jpeg', 'image/png', 'image/webp']) {
      expect(SignRequestSchema.safeParse({ mimeType, size: 1024 }).success, mimeType).toBe(true)
    }
  })

  it('accepts the size limits 1 and 5242880', () => {
    expect(SignRequestSchema.safeParse({ mimeType: 'image/png', size: 1 }).success).toBe(true)
    expect(SignRequestSchema.safeParse({ mimeType: 'image/png', size: 5242880 }).success).toBe(true)
  })

  it('rejects size 0, 5242881, a float, a string and a negative number', () => {
    for (const size of [0, 5242881, 1.5, '100', -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(SignRequestSchema.safeParse({ mimeType: 'image/png', size }).success, String(size)).toBe(false)
    }
  })

  it('rejects a MIME type outside the list', () => {
    for (const mimeType of ['image/gif', 'image/svg+xml', 'application/pdf', 'IMAGE/PNG', '']) {
      expect(SignRequestSchema.safeParse({ mimeType, size: 100 }).success, mimeType).toBe(false)
    }
  })

  it('rejects missing and extra keys', () => {
    expect(SignRequestSchema.safeParse({ mimeType: 'image/png' }).success).toBe(false)
    expect(SignRequestSchema.safeParse({ size: 100 }).success).toBe(false)
    expect(SignRequestSchema.safeParse({ mimeType: 'image/png', size: 100, folder: 'other' }).success).toBe(false)
  })
})

describe('SignResponseSchema', () => {
  const valid = {
    uploadUrl: 'https://api.cloudinary.com/v1_1/sample-cloud/image/upload',
    apiKey: 'sample-key',
    cloudName: 'sample-cloud',
    timestamp: 1765440000,
    folder: 'evidence-feed',
    signature: 'abc123',
    expiresAt: 1765443600,
  }

  it('accepts a complete response', () => {
    expect(SignResponseSchema.safeParse(valid).success).toBe(true)
  })

  it('rejects an extra key, so a secret cannot ride along', () => {
    expect(SignResponseSchema.safeParse({ ...valid, apiSecret: 'x' }).success).toBe(false)
  })

  it('rejects a missing field and a non-integer timestamp', () => {
    const { signature: _unused, ...rest } = valid
    void _unused
    expect(SignResponseSchema.safeParse(rest).success).toBe(false)
    expect(SignResponseSchema.safeParse({ ...valid, timestamp: 1.5 }).success).toBe(false)
  })
})

describe('createPostSchema', () => {
  const schema = createPostSchema('sample-cloud')
  const valid = {
    caption: 'A sample caption',
    mediaUrl: 'https://res.cloudinary.com/sample-cloud/image/upload/v1/evidence-feed/a.jpg',
  }

  it('accepts a Cloudinary URL of this cloud', () => {
    expect(schema.safeParse(valid).success).toBe(true)
  })

  it('trims the caption', () => {
    const result = schema.safeParse({ ...valid, caption: '  hello  ' })
    expect(result.success && result.data.caption).toBe('hello')
  })

  it('rejects an empty or whitespace caption and a 501 character caption', () => {
    expect(schema.safeParse({ ...valid, caption: '' }).success).toBe(false)
    expect(schema.safeParse({ ...valid, caption: '   ' }).success).toBe(false)
    expect(schema.safeParse({ ...valid, caption: 'a'.repeat(501) }).success).toBe(false)
    expect(schema.safeParse({ ...valid, caption: 'a'.repeat(500) }).success).toBe(true)
  })

  it('rejects a non-https URL', () => {
    expect(schema.safeParse({ ...valid, mediaUrl: valid.mediaUrl.replace('https:', 'http:') }).success).toBe(false)
  })

  it('rejects a wrong host, including look-alikes and credentials tricks', () => {
    const bad = [
      'https://example.com/sample-cloud/image/upload/a.jpg',
      'https://res.cloudinary.com.evil.example/sample-cloud/image/upload/a.jpg',
      'https://evilres.cloudinary.com/sample-cloud/image/upload/a.jpg',
      'https://res.cloudinary.com@evil.example/sample-cloud/image/upload/a.jpg',
      'https://res.cloudinary.com:8443/sample-cloud/image/upload/a.jpg',
      'https://user:pass@res.cloudinary.com/sample-cloud/image/upload/a.jpg',
    ]
    for (const mediaUrl of bad) {
      expect(schema.safeParse({ ...valid, mediaUrl }).success, mediaUrl).toBe(false)
    }
  })

  it('rejects another cloud name in the first path segment', () => {
    for (const path of ['other-cloud/image/upload/a.jpg', 'sample-cloud2/image/upload/a.jpg', 'x/sample-cloud/a.jpg', '']) {
      expect(schema.safeParse({ ...valid, mediaUrl: `https://res.cloudinary.com/${path}` }).success, path).toBe(false)
    }
  })

  it('rejects things that are not URLs, and extra keys', () => {
    expect(schema.safeParse({ ...valid, mediaUrl: 'not a url' }).success).toBe(false)
    expect(schema.safeParse({ ...valid, authorUid: 'someone-else' }).success).toBe(false)
    expect(schema.safeParse({ ...valid, username: 'spoof' }).success).toBe(false)
  })

  it('accepts an optional UUID clientRequestId and rejects a non-UUID', () => {
    const id = '0f8fad5b-d9cb-469f-a165-70867728950e'
    const result = schema.safeParse({ ...valid, clientRequestId: id })
    expect(result.success && result.data.clientRequestId).toBe(id)
    expect(schema.safeParse(valid).success).toBe(true)
    for (const bad of ['', 'not-a-uuid', 7]) {
      expect(schema.safeParse({ ...valid, clientRequestId: bad }).success, String(bad)).toBe(false)
    }
  })
})
