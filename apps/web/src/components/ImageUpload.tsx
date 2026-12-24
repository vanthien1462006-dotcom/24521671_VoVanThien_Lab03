import { useId, useState } from 'react'
import type { ChangeEvent } from 'react'
import styles from './ImageUpload.module.css'

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export interface ImageUploadProps {
  /** Receives the chosen file once it passes the checks, or null when there is no valid file. */
  onFileChange: (file: File | null) => void
  disabled?: boolean
}

function isAcceptedType(type: string): boolean {
  return (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(type)
}

function validate(file: File): string | null {
  if (!isAcceptedType(file.type)) {
    return 'Choose a JPEG, PNG or WebP image.'
  }
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    return 'Choose an image of at most 5 MB.'
  }
  return null
}

/**
 * Picks one image and checks its type and size before anything is sent (decision
 * D37). The upload itself starts when the post is submitted, so its progress can
 * be shown on the pending post card.
 */
export function ImageUpload({ onFileChange, disabled = false }: ImageUploadProps) {
  const inputId = useId()
  const [error, setError] = useState<string | null>(null)

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    if (!file) {
      setError(null)
      onFileChange(null)
      return
    }
    const problem = validate(file)
    setError(problem)
    onFileChange(problem === null ? file : null)
  }

  return (
    <p className={styles.field}>
      <label htmlFor={inputId}>Image</label>
      <input
        id={inputId}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        disabled={disabled}
        onChange={handleChange}
      />
      {error ? (
        <span className={styles.error} role="alert">
          {error}
        </span>
      ) : null}
    </p>
  )
}
