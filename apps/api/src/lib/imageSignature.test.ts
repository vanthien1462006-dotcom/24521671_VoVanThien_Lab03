import { describe, expect, it } from 'vitest'
import { detectImageType } from './imageSignature.ts'

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46])
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d])
const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x24, 0x00, 0x00, 0x00]), Buffer.from('WEBPVP8 ')])

describe('detectImageType', () => {
  it('detects JPEG, PNG and WebP', () => {
    expect(detectImageType(jpeg)).toBe('image/jpeg')
    expect(detectImageType(png)).toBe('image/png')
    expect(detectImageType(webp)).toBe('image/webp')
  })

  it('returns null for an executable header (MZ)', () => {
    expect(detectImageType(Buffer.from('MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00\xff\xff', 'latin1'))).toBeNull()
  })

  it('returns null for short and empty buffers', () => {
    expect(detectImageType(Buffer.alloc(0))).toBeNull()
    expect(detectImageType(Buffer.from([0xff, 0xd8]))).toBeNull()
    expect(detectImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBeNull()
    expect(detectImageType(Buffer.from('RIFF1234WEB'))).toBeNull()
  })

  it('returns null for a RIFF container that is not WebP', () => {
    expect(detectImageType(Buffer.concat([Buffer.from('RIFF'), Buffer.from([1, 0, 0, 0]), Buffer.from('WAVEfmt ')]))).toBeNull()
  })

  it('returns null for text that merely starts like a header', () => {
    expect(detectImageType(Buffer.from('<html><body>hello</body></html>'))).toBeNull()
    expect(detectImageType(Buffer.from([0xff, 0xd8, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]))).toBeNull()
  })

  it('does not accept a PNG signature with a corrupted tail', () => {
    const broken = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0b, 0x00, 0x00, 0x00, 0x0d])
    expect(detectImageType(broken)).toBeNull()
  })
})
