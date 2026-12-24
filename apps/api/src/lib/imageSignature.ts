export type DetectedImageType = 'image/jpeg' | 'image/png' | 'image/webp'

const JPEG_SIGNATURE = [0xff, 0xd8, 0xff]
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const RIFF = [0x52, 0x49, 0x46, 0x46]
const WEBP = [0x57, 0x45, 0x42, 0x50]
const WEBP_TAG_OFFSET = 8

function startsWith(buffer: Uint8Array, signature: readonly number[], offset = 0): boolean {
  if (buffer.length < offset + signature.length) {
    return false
  }
  return signature.every((byte, index) => buffer[offset + index] === byte)
}

/**
 * Identifies an image by its leading bytes (its magic number), not by what the
 * client claims. Returns null for anything that is not JPEG, PNG or WebP.
 */
export function detectImageType(buffer: Uint8Array): DetectedImageType | null {
  if (startsWith(buffer, JPEG_SIGNATURE)) {
    return 'image/jpeg'
  }
  if (startsWith(buffer, PNG_SIGNATURE)) {
    return 'image/png'
  }
  if (startsWith(buffer, RIFF) && startsWith(buffer, WEBP, WEBP_TAG_OFFSET)) {
    return 'image/webp'
  }
  return null
}
