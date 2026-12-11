import { Router } from 'express'
import type { RequestHandler } from 'express'
import multer from 'multer'
import type { FileFilterCallback } from 'multer'
import { detectImageType } from '../lib/imageSignature.ts'
import type { DetectedImageType } from '../lib/imageSignature.ts'

export const AVATAR_MAX_BYTES = 5 * 1024 * 1024
const ALLOWED_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp']
const INVALID_REQUEST = { error: 'Invalid request' }

export interface AvatarUpload {
  uid: string
  buffer: Buffer
  mimeType: DetectedImageType
}

/** Stores the avatar and returns its public URL. Production uploads to Cloudinary; tests inject a fake. */
export type UploadAvatar = (input: AvatarUpload) => Promise<string>

/**
 * Cheap early rejection by the declared MIME type. It is synchronous on purpose:
 * it runs before the file body arrives, so it cannot (and must not) read bytes.
 * The real content check happens in the handler.
 */
export function avatarFileFilter(
  _req: unknown,
  file: { mimetype: string },
  callback: FileFilterCallback,
): void {
  callback(null, ALLOWED_TYPES.includes(file.mimetype))
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: AVATAR_MAX_BYTES, files: 1, fields: 5, parts: 6 },
  fileFilter: avatarFileFilter,
})

export interface AvatarRouterOptions {
  /** The Firebase guard. It runs before Multer, so unauthenticated requests are never parsed. */
  verifyToken: RequestHandler
  uploadAvatar: UploadAvatar
}

export function createAvatarRouter({ verifyToken, uploadAvatar }: AvatarRouterOptions): Router {
  const router = Router()

  router.post('/api/v2/users/me/avatar', verifyToken, upload.single('avatar'), async (req, res) => {
    const { file, user } = req
    if (!file || !user) {
      res.status(400).json(INVALID_REQUEST)
      return
    }
    const detected = detectImageType(file.buffer)
    if (detected === null || detected !== file.mimetype) {
      res.status(400).json(INVALID_REQUEST)
      return
    }
    const avatarUrl = await uploadAvatar({ uid: user.uid, buffer: file.buffer, mimeType: detected })
    res.json({ avatarUrl })
  })

  return router
}
