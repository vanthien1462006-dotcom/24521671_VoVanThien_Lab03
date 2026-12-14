import { v2 as cloudinary } from 'cloudinary'
import type { SignResponse } from './mediaSchemas.ts'

/** Cloudinary accepts a signature for one hour after its timestamp and has no TTL parameter. */
export const SIGNATURE_WINDOW_SECONDS = 3600
/** How long a signature stays usable after it is issued (decision D21, slide 11). */
export const SIGNATURE_LIFETIME_SECONDS = 300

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
 *
 * The signed `timestamp` is set in the past, so that only
 * `SIGNATURE_LIFETIME_SECONDS` of Cloudinary's window remain. A server clock
 * more than that far behind makes every signature stale on arrival.
 */
export function signUpload(
  config: CloudinarySigningConfig,
  now: number = Math.floor(Date.now() / 1000),
): SignResponse {
  const timestamp = now - (SIGNATURE_WINDOW_SECONDS - SIGNATURE_LIFETIME_SECONDS)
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
