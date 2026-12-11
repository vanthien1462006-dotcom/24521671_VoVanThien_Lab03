import { useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ImageUpload } from './ImageUpload.tsx'
import type { ImageUploadProps } from './ImageUpload.tsx'
import styles from './EvidenceUploadForm.module.css'

export interface EvidenceDraft {
  caption: string
  mediaUrl: string
}

export interface EvidenceUploadFormProps {
  /** Only signed-in users can post. Otherwise the form explains why it is unavailable. */
  signedIn: boolean
  /** Signs and uploads one image, resolving with its public URL. */
  upload: ImageUploadProps['upload']
  /** Creates the post. A rejection is shown as an alert and the form keeps its content. */
  onSubmit: (draft: EvidenceDraft) => Promise<void>
}

const CAPTION_MAX_LENGTH = 500
const CREATE_FAILED = 'We could not create the post. Try again.'
const CAPTION_REQUIRED = 'Write a caption of 1 to 500 characters.'

export function EvidenceUploadForm({ signedIn, upload, onSubmit }: EvidenceUploadFormProps) {
  const headingId = useId()
  const captionId = useId()
  const hintId = useId()
  const submittingRef = useRef(false)
  const [mediaUrl, setMediaUrl] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState(false)
  // Changing the key gives the next post a fresh image field.
  const [resetCount, setResetCount] = useState(0)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!signedIn || submittingRef.current || mediaUrl === null) {
      return
    }
    const form = event.currentTarget
    const caption = String(new FormData(form).get('caption') ?? '').trim()
    setCreated(false)
    if (caption.length === 0 || caption.length > CAPTION_MAX_LENGTH) {
      setError(CAPTION_REQUIRED)
      return
    }

    setError(null)
    submittingRef.current = true
    setSubmitting(true)
    try {
      await onSubmit({ caption, mediaUrl })
      form.reset()
      setMediaUrl(null)
      setResetCount((count) => count + 1)
      setCreated(true)
    } catch {
      setError(CREATE_FAILED)
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        Share evidence
      </h2>
      <form className={styles.form} onSubmit={handleSubmit}>
        <p className={styles.field}>
          <label htmlFor={captionId}>Caption</label>
          <textarea id={captionId} name="caption" rows={3} maxLength={CAPTION_MAX_LENGTH} disabled={!signedIn} />
        </p>
        <ImageUpload key={resetCount} upload={upload} onUploaded={setMediaUrl} disabled={!signedIn} />
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        {created ? <output className={styles.hint}>Post created.</output> : null}
        <p className={styles.actions}>
          <button
            type="submit"
            disabled={!signedIn || mediaUrl === null || submitting}
            aria-describedby={signedIn ? undefined : hintId}
          >
            Post evidence
          </button>
          {signedIn ? null : (
            <span id={hintId} className={styles.hint}>
              Sign in to post evidence.
            </span>
          )}
        </p>
      </form>
    </section>
  )
}
