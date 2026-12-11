import { describe, expect, it } from 'vitest'
import { buildFormData } from './buildFormData.ts'

describe('buildFormData', () => {
  it('builds a native FormData from strings and Blobs', () => {
    const blob = new Blob(['abc'], { type: 'image/png' })
    const form = buildFormData({ caption: 'hello', file: blob })
    expect(form).toBeInstanceOf(FormData)
    expect(form.get('caption')).toBe('hello')
    const file = form.get('file')
    expect(file).toBeInstanceOf(Blob)
    expect((file as Blob).type).toBe('image/png')
  })

  it('keeps the filename of a File', () => {
    const file = new File(['abc'], 'photo.png', { type: 'image/png' })
    const form = buildFormData({ avatar: file })
    expect((form.get('avatar') as File).name).toBe('photo.png')
  })

  it('skips undefined values', () => {
    const form = buildFormData({ caption: 'hello', note: undefined })
    expect([...form.keys()]).toEqual(['caption'])
  })

  it('rejects an empty record', () => {
    expect(() => buildFormData({})).toThrowError(/at least one field/i)
  })

  it('rejects a record whose values are all undefined', () => {
    expect(() => buildFormData({ a: undefined })).toThrowError(/at least one field/i)
  })

  it('exposes no header or boundary option', () => {
    expect(buildFormData.length).toBe(1)
  })
})
