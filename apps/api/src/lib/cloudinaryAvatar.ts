import { v2 as cloudinary } from 'cloudinary'
import * as z from 'zod/v4'
import type { UploadAvatar } from '../routes/avatar.ts'
import type { CloudinarySigningConfig } from './cloudinarySign.ts'
import { createPostSchema } from './mediaSchemas.ts'

export interface AvatarUploadOptions {
  folder: string
  public_id: string
  overwrite: boolean
  resource_type: 'image'
  cloud_name: string
  api_key: string
  api_secret: string
}

/** Sends one file to Cloudinary and resolves with its raw answer. Tests inject a fake. */
export type SendToCloudinary = (buffer: Buffer, options: AvatarUploadOptions) => Promise<unknown>

export const sendToCloudinary: SendToCloudinary = (buffer, options) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) {
        // The provider's message can name account details, so it is not passed on.
        reject(new Error('Cloudinary upload failed'))
        return
      }
      resolve(result)
    })
    stream.end(buffer)
  })

const UploadResultSchema = z.object({ secure_url: z.string() })

/**
 * The `UploadAvatar` of the avatar route. The server signs and sends the upload
 * itself. The public id is the verified uid, so each user has one avatar.
 */
export function createAvatarUploader(
  config: CloudinarySigningConfig,
  send: SendToCloudinary = sendToCloudinary,
): UploadAvatar {
  // The same rule as for post media: https, res.cloudinary.com, this cloud.
  const mediaUrl = createPostSchema(config.cloudName).shape.mediaUrl

  return async ({ uid, buffer }) => {
    const result = await send(buffer, {
      folder: `${config.uploadFolder}/avatars`,
      public_id: uid,
      overwrite: true,
      resource_type: 'image',
      cloud_name: config.cloudName,
      api_key: config.apiKey,
      api_secret: config.apiSecret,
    })
    return mediaUrl.parse(UploadResultSchema.parse(result).secure_url)
  }
}
