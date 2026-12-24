import * as z from 'zod/v4'
import { ClientRequestIdSchema } from './idempotency.ts'

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const CAPTION_MAX_LENGTH = 500

const CLOUDINARY_HOST = 'res.cloudinary.com'

export const SignRequestSchema = z
  .object({
    mimeType: z.enum(ALLOWED_IMAGE_TYPES),
    size: z.number().int().min(1).max(MAX_UPLOAD_BYTES),
  })
  .strict()

export type SignRequest = z.infer<typeof SignRequestSchema>

/** Strict on purpose: a stray field such as the API secret can never be part of a valid response. */
export const SignResponseSchema = z
  .object({
    uploadUrl: z.url(),
    apiKey: z.string().min(1),
    cloudName: z.string().min(1),
    timestamp: z.number().int(),
    folder: z.string().min(1),
    signature: z.string().min(1),
    expiresAt: z.number().int(),
  })
  .strict()

export type SignResponse = z.infer<typeof SignResponseSchema>

/** True only for an https URL on res.cloudinary.com (no port, no credentials) whose first path segment is the cloud. */
export function isCloudinaryUrlOf(cloudName: string, value: string): boolean {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return false
  }
  if (url.protocol !== 'https:' || url.hostname !== CLOUDINARY_HOST) {
    return false
  }
  if (url.port !== '' || url.username !== '' || url.password !== '') {
    return false
  }
  return url.pathname.split('/')[1] === cloudName
}

export function createPostSchema(cloudName: string) {
  return z
    .object({
      caption: z.string().trim().min(1).max(CAPTION_MAX_LENGTH),
      mediaUrl: z.string().refine((value) => isCloudinaryUrlOf(cloudName, value), {
        message: 'mediaUrl must be an https Cloudinary URL of this cloud',
      }),
      clientRequestId: ClientRequestIdSchema.optional(),
    })
    .strict()
}

export type CreatePostInput = z.infer<ReturnType<typeof createPostSchema>>
