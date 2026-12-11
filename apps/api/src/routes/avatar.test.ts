import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../app.ts'
import { createVerifyFirebaseToken } from '../middleware/verifyFirebaseToken.ts'
import { avatarFileFilter, createAvatarRouter } from './avatar.ts'
import type { UploadAvatar } from './avatar.ts'

const PNG_HEADER = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]
const JPEG_HEADER = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]
const MAX = 5 * 1024 * 1024

function pngBytes(size = 64): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(size)
  bytes.set(PNG_HEADER)
  return bytes
}

const closers: Array<() => Promise<void>> = []

async function start() {
  const uploadAvatar = vi.fn<UploadAvatar>(() => Promise.resolve('https://res.cloudinary.com/sample-cloud/image/upload/avatars/u1.png'))
  const verify = createVerifyFirebaseToken((token) =>
    token === 'good-token' ? Promise.resolve({ uid: 'uid-1', name: 'sample_user' }) : Promise.reject(new Error('bad')),
  )
  const app = createApp({
    registerRoutes: (instance) => {
      instance.use(createAvatarRouter({ verifyToken: verify, uploadAvatar }))
    },
  })
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', () => resolve()))
  closers.push(() => new Promise<void>((resolve) => server.close(() => resolve())))
  const { port } = server.address() as AddressInfo
  return { url: `http://127.0.0.1:${port}/api/v2/users/me/avatar`, uploadAvatar }
}

function post(url: string, form: FormData, token: string | undefined = 'good-token') {
  return fetch(url, { method: 'POST', body: form, headers: token ? { authorization: `Bearer ${token}` } : {} })
}

function avatarForm(bytes: Uint8Array<ArrayBuffer>, type: string, name = 'avatar.png', field = 'avatar') {
  const form = new FormData()
  form.append(field, new Blob([bytes], { type }), name)
  return form
}

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(closers.splice(0).map((close) => close()))
})

describe('POST /api/v2/users/me/avatar', () => {
  it('answers 401 first, even for a perfectly valid upload, and never uploads', async () => {
    const { url, uploadAvatar } = await start()
    const none = await post(url, avatarForm(pngBytes(), 'image/png'), '')
    const bad = await post(url, avatarForm(pngBytes(), 'image/png'), 'wrong-token')
    expect(none.status).toBe(401)
    expect(bad.status).toBe(401)
    expect(uploadAvatar).not.toHaveBeenCalled()
  })

  it('answers 400 for an oversize file', async () => {
    const { url, uploadAvatar } = await start()
    const response = await post(url, avatarForm(pngBytes(MAX + 1), 'image/png'))
    expect(response.status).toBe(400)
    expect(uploadAvatar).not.toHaveBeenCalled()
  })

  it('accepts a file of exactly the limit', async () => {
    const { url, uploadAvatar } = await start()
    const response = await post(url, avatarForm(pngBytes(MAX), 'image/png'))
    expect(response.status).toBe(200)
    expect(uploadAvatar).toHaveBeenCalledTimes(1)
  })

  it('answers 400 for a declared MIME type that is not allowed', async () => {
    const { url, uploadAvatar } = await start()
    for (const type of ['text/plain', 'application/pdf', 'image/gif', 'image/svg+xml']) {
      const response = await post(url, avatarForm(pngBytes(), type, 'avatar.bin'))
      expect(response.status, type).toBe(400)
    }
    expect(uploadAvatar).not.toHaveBeenCalled()
  })

  it('answers 400 when the bytes are not an image although the declared type is', async () => {
    const { url, uploadAvatar } = await start()
    const spoofed = new TextEncoder().encode('MZ this is an executable pretending to be a png')
    const response = await post(url, avatarForm(spoofed, 'image/png'))
    expect(response.status).toBe(400)
    expect(uploadAvatar).not.toHaveBeenCalled()
  })

  it('answers 400 when the bytes are an image of another type than declared', async () => {
    const { url, uploadAvatar } = await start()
    const jpeg = new Uint8Array(32)
    jpeg.set(JPEG_HEADER)
    const response = await post(url, avatarForm(jpeg, 'image/png'))
    expect(response.status).toBe(400)
    expect(uploadAvatar).not.toHaveBeenCalled()
  })

  it('answers 400 for two files, an unexpected field name, no file and too many fields', async () => {
    const { url, uploadAvatar } = await start()

    const two = avatarForm(pngBytes(), 'image/png')
    two.append('avatar', new Blob([pngBytes()], { type: 'image/png' }), 'second.png')
    expect((await post(url, two)).status).toBe(400)

    expect((await post(url, avatarForm(pngBytes(), 'image/png', 'a.png', 'other'))).status).toBe(400)

    const empty = new FormData()
    empty.append('note', 'no file here')
    expect((await post(url, empty)).status).toBe(400)

    const manyFields = avatarForm(pngBytes(), 'image/png')
    for (let index = 0; index < 6; index += 1) {
      manyFields.append(`field${index}`, 'x')
    }
    expect((await post(url, manyFields)).status).toBe(400)

    expect(uploadAvatar).not.toHaveBeenCalled()
  })

  it('answers 200 with the avatarUrl and passes the uid, bytes and type to the uploader', async () => {
    const { url, uploadAvatar } = await start()
    const response = await post(url, avatarForm(pngBytes(), 'image/png'))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      avatarUrl: 'https://res.cloudinary.com/sample-cloud/image/upload/avatars/u1.png',
    })
    expect(uploadAvatar).toHaveBeenCalledTimes(1)
    const [input] = uploadAvatar.mock.calls[0] ?? []
    expect(input?.uid).toBe('uid-1')
    expect(input?.mimeType).toBe('image/png')
    expect(input?.buffer.length).toBe(64)
  })

  it('answers 500 with a generic body when the uploader fails', async () => {
    const { url, uploadAvatar } = await start()
    uploadAvatar.mockRejectedValueOnce(new Error('cloud secret details'))
    const response = await post(url, avatarForm(pngBytes(), 'image/png'))
    expect(response.status).toBe(500)
    expect(await response.text()).not.toContain('cloud secret')
  })
})

describe('avatarFileFilter', () => {
  it('is a plain synchronous function, never async', () => {
    expect(avatarFileFilter.constructor.name).toBe('Function')
  })
})
