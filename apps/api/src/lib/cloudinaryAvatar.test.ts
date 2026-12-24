import { createHash } from 'node:crypto'
import https from 'node:https'
import { PassThrough, Writable } from 'node:stream'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAvatarUploader, sendToCloudinary } from './cloudinaryAvatar.ts'
import type { AvatarUploadOptions, SendToCloudinary } from './cloudinaryAvatar.ts'

const config = {
  cloudName: 'demo-cloud',
  apiKey: 'public-key',
  apiSecret: 'test-only-secret',
  uploadFolder: 'evidence-feed',
}

const buffer = Buffer.from([0xff, 0xd8, 0xff, 0x01, 0x02])
const input = { uid: 'uid-123', buffer, mimeType: 'image/jpeg' as const }
const storedUrl = 'https://res.cloudinary.com/demo-cloud/image/upload/v1/evidence-feed/avatars/uid-123.jpg'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createAvatarUploader', () => {
  it('sends the buffer to the avatars folder under the uid and returns the stored URL', async () => {
    const sent: Array<{ buffer: Buffer; options: AvatarUploadOptions }> = []
    const send: SendToCloudinary = async (bytes, options) => {
      sent.push({ buffer: bytes, options })
      return { secure_url: storedUrl, signature: 'ignored' }
    }

    await expect(createAvatarUploader(config, send)(input)).resolves.toBe(storedUrl)
    expect(sent).toHaveLength(1)
    expect(sent[0]?.buffer).toBe(buffer)
    expect(sent[0]?.options).toMatchObject({
      folder: 'evidence-feed/avatars',
      public_id: 'uid-123',
      overwrite: true,
      resource_type: 'image',
      cloud_name: 'demo-cloud',
      api_key: 'public-key',
      api_secret: 'test-only-secret',
    })
  })

  it.each([
    ['another cloud', { secure_url: 'https://res.cloudinary.com/other/image/upload/a.jpg' }],
    ['an insecure scheme', { secure_url: ['http', '://res.cloudinary.com/demo-cloud/a.jpg'].join('') }],
    ['another host', { secure_url: 'https://evil.example/demo-cloud/a.jpg' }],
    ['no URL', {}],
    ['no response', undefined],
  ])('rejects a response with %s', async (_name, response) => {
    await expect(createAvatarUploader(config, async () => response)(input)).rejects.toThrow()
  })

  it('rejects when the upload itself fails', async () => {
    const send: SendToCloudinary = async () => {
      throw new Error('Cloudinary upload failed')
    }
    await expect(createAvatarUploader(config, send)(input)).rejects.toThrow('Cloudinary upload failed')
  })
})

interface FakeExchange {
  url: () => string
  body: () => string
}

/** Replaces only the HTTPS transport: the real SDK builds and signs the request, and nothing leaves the machine. */
function fakeCloudinary(statusCode: number, payload: unknown): FakeExchange {
  const chunks: Buffer[] = []
  let url = ''
  vi.spyOn(https, 'request').mockImplementation(((
    options: { hostname: string; path: string },
    onResponse: (response: PassThrough) => void,
  ) => {
    url = `${options.hostname}${options.path}`
    const request = new Writable({
      write(chunk: Buffer, _encoding, callback) {
        chunks.push(Buffer.from(chunk))
        callback()
      },
    })
    request.on('finish', () => {
      const response = Object.assign(new PassThrough(), { statusCode, headers: {} })
      onResponse(response)
      response.end(JSON.stringify(payload))
    })
    return Object.assign(request, { setTimeout: () => request, abort: () => undefined })
  }) as unknown as typeof https.request)
  return { url: () => url, body: () => Buffer.concat(chunks).toString('latin1') }
}

function field(body: string, name: string): string | undefined {
  return new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r]*)`).exec(body)?.[1]
}

const options: AvatarUploadOptions = {
  folder: 'evidence-feed/avatars',
  public_id: 'uid-123',
  overwrite: true,
  resource_type: 'image',
  cloud_name: config.cloudName,
  api_key: config.apiKey,
  api_secret: config.apiSecret,
}

describe('sendToCloudinary', () => {
  it('uploads the bytes in a request signed with the given secret, which is never sent', async () => {
    const exchange = fakeCloudinary(200, { secure_url: storedUrl })

    await expect(sendToCloudinary(buffer, options)).resolves.toMatchObject({ secure_url: storedUrl })

    const body = exchange.body()
    expect(exchange.url()).toBe('api.cloudinary.com/v1_1/demo-cloud/image/upload')
    expect(body).toContain(buffer.toString('latin1'))
    expect(field(body, 'api_key')).toBe('public-key')
    const signed = `folder=evidence-feed/avatars&overwrite=1&public_id=uid-123&timestamp=${field(body, 'timestamp')}`
    expect(field(body, 'signature')).toBe(
      createHash('sha1').update(`${signed}${config.apiSecret}`).digest('hex'),
    )
    expect(body).not.toContain(config.apiSecret)
  })

  it('turns an error status into one rejection without repeating the provider message', async () => {
    fakeCloudinary(401, { error: { message: 'Invalid Signature for this account' } })

    await expect(sendToCloudinary(buffer, options)).rejects.toThrow(/^Cloudinary upload failed$/)
  })
})
