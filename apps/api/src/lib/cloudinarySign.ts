import { v2 as cloudinary } from 'cloudinary'
import type { SignResponse } from './mediaSchemas.ts'

/** Cloudinary accepts a signature for one hour after its timestamp. The server cannot shorten that. */
export const SIGNATURE_WINDOW_SECONDS = 3600

export interface CloudinarySigningConfig {
  cloudName: string
  apiKey: string
  apiSecret: string
  uploadFolder: string
}

/**
 * Signs `folder` and `timestamp` for a direct browser upload. Only these two
 * parameters are signed; the browser sends exactly them plus the file and the key.
 * The API secret is used here and never returned.
 */
export function signUpload(
  config: CloudinarySigningConfig,
  timestamp: number = Math.floor(Date.now() / 1000),
): SignResponse {
  const signature = cloudinary.utils.api_sign_request(
    { folder: config.uploadFolder, timestamp },
    config.apiSecret,
  )
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
    apiKey: config.apiKey,
    cloudName: config.cloudName,
    timestamp,
    folder: config.uploadFolder,
    signature,
    expiresAt: timestamp + SIGNATURE_WINDOW_SECONDS,
  }
}
