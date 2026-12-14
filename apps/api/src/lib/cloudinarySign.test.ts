import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { signUpload } from './cloudinarySign.ts'
import { SignResponseSchema } from './mediaSchemas.ts'

const config = {
  cloudName: 'sample-cloud',
  apiKey: 'sample-key-123',
  apiSecret: 'super-secret-value-DO-NOT-LEAK',
  uploadFolder: 'evidence-feed',
}
const now = 1765440000
/** 3600 s is how long Cloudinary accepts a signature after its timestamp; 3300 s of it is already spent (decision D21). */
const timestamp = now - 3300

/** Cloudinary's documented scheme, written out here so the test does not rely on the SDK: sorted "k=v" pairs joined by "&", the secret appended, SHA-1 as hex. */
function expectedSignature(params: Record<string, string | number>, secret: string): string {
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&')
  return createHash('sha1').update(toSign + secret).digest('hex')
}

describe('signUpload', () => {
  it('signs folder and a backdated timestamp with the API secret', () => {
    const result = signUpload(config, now)
    expect(result.signature).toBe(expectedSignature({ folder: 'evidence-feed', timestamp }, config.apiSecret))
    expect(result.signature).toMatch(/^[0-9a-f]{40}$/)
  })

  it('returns the public fields', () => {
    const result = signUpload(config, now)
    expect(result).toMatchObject({
      uploadUrl: 'https://api.cloudinary.com/v1_1/sample-cloud/image/upload',
      apiKey: 'sample-key-123',
      cloudName: 'sample-cloud',
      timestamp,
      folder: 'evidence-feed',
      expiresAt: timestamp + 3600,
    })
  })

  it('leaves the signature 300 seconds to live', () => {
    const result = signUpload(config, now)
    expect(result.timestamp).toBe(now - 3300)
    expect(result.expiresAt).toBe(now + 300)
  })

  it('never includes the API secret anywhere in the output', () => {
    const result = signUpload(config, now)
    expect(JSON.stringify(result)).not.toContain(config.apiSecret)
    expect(Object.keys(result).sort()).toEqual(
      ['apiKey', 'cloudName', 'expiresAt', 'folder', 'signature', 'timestamp', 'uploadUrl'],
    )
  })

  it('produces output that passes the strict response schema', () => {
    expect(SignResponseSchema.safeParse(signUpload(config, now)).success).toBe(true)
  })

  it('changes the signature when the time, folder or secret changes', () => {
    const base = signUpload(config, now).signature
    expect(signUpload(config, now + 1).signature).not.toBe(base)
    expect(signUpload({ ...config, uploadFolder: 'other' }, now).signature).not.toBe(base)
    expect(signUpload({ ...config, apiSecret: 'different' }, now).signature).not.toBe(base)
  })

  it('counts from the current time in whole seconds when none is given', () => {
    const before = Math.floor(Date.now() / 1000)
    const result = signUpload(config)
    const after = Math.floor(Date.now() / 1000)
    expect(Number.isInteger(result.expiresAt)).toBe(true)
    expect(result.expiresAt).toBeGreaterThanOrEqual(before + 300)
    expect(result.expiresAt).toBeLessThanOrEqual(after + 300)
  })
})
