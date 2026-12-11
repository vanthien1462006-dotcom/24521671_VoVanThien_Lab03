import { useId } from 'react'
import type { FormEvent } from 'react'
import styles from './EvidenceUploadForm.module.css'

export interface EvidenceDraft {
  caption: string
  file: File | undefined
}

export interface EvidenceUploadFormProps {
  /** Only signed-in users can post. Otherwise the form explains why it is unavailable. */
  signedIn: boolean
  onSubmit: (draft: EvidenceDraft) => void
}

const CAPTION_MAX_LENGTH = 500

export function EvidenceUploadForm({ signedIn, onSubmit }: EvidenceUploadFormProps) {
  const headingId = useId()
  const captionId = useId()
  const fileId = useId()
  const hintId = useId()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!signedIn) {
      return
    }
    const data = new FormData(event.currentTarget)
    const caption = data.get('caption')
    const file = data.get('file')
    onSubmit({
      caption: typeof caption === 'string' ? caption.trim() : '',
      file: file instanceof File && file.size > 0 ? file : undefined,
    })
  }

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        Share evidence
      </h2>
      <form className={styles.form} onSubmit={handleSubmit}>
        <p className={styles.field}>
          <label htmlFor={captionId}>Caption</label>
          <textarea
            id={captionId}
            name="caption"
            rows={3}
            maxLength={CAPTION_MAX_LENGTH}
            required
            disabled={!signedIn}
          />
        </p>
        <p className={styles.field}>
          <label htmlFor={fileId}>Image</label>
          <input
            id={fileId}
            name="file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={!signedIn}
          />
        </p>
        <p className={styles.actions}>
          <button type="submit" disabled={!signedIn} aria-describedby={signedIn ? undefined : hintId}>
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
