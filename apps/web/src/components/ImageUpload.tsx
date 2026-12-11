import { useEffect, useId, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import styles from './ImageUpload.module.css'

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export interface UploadHandlers {
  signal: AbortSignal
  /** Fraction from 0 to 1. */
  onProgress: (fraction: number) => void
}

export interface ImageUploadProps {
  /** Runs the whole transfer for one validated file and resolves with its public URL. */
  upload: (file: File, handlers: UploadHandlers) => Promise<string>
  onUploaded: (mediaUrl: string) => void
  disabled?: boolean
}

type Phase = 'idle' | 'uploading' | 'done'

function isAcceptedType(type: string): boolean {
  return (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(type)
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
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

export function ImageUpload({ upload, onUploaded, disabled = false }: ImageUploadProps) {
  const inputId = useId()
  const progressId = useId()
  const controllerRef = useRef<AbortController | null>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [fraction, setFraction] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      controllerRef.current?.abort()
    }
  }, [])

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    controllerRef.current?.abort()
    controllerRef.current = null
    setError(null)
    setPhase('idle')
    setFraction(0)
    if (!file) {
      return
    }

    const problem = validate(file)
    if (problem) {
      setError(problem)
      return
    }

    const controller = new AbortController()
    controllerRef.current = controller
    setPhase('uploading')
    try {
      const mediaUrl = await upload(file, {
        signal: controller.signal,
        onProgress: (value) => {
          if (!controller.signal.aborted) {
            setFraction(value)
          }
        },
      })
      if (controller.signal.aborted) {
        return
      }
      setPhase('done')
      onUploaded(mediaUrl)
    } catch (caught) {
      if (controller.signal.aborted || isAbortError(caught)) {
        return
      }
      setPhase('idle')
      setError('The upload failed. Try again.')
    }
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
      {phase === 'uploading' ? (
        <progress id={progressId} className={styles.progress} max={1} value={fraction} aria-label="Upload progress" />
      ) : null}
      {phase === 'done' ? <output className={styles.done}>Image uploaded.</output> : null}
      {error ? (
        <span className={styles.error} role="alert">
          {error}
        </span>
      ) : null}
    </p>
  )
}
