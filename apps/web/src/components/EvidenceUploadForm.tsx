import { useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createSubmitGuard } from '../lib/submitGuard.ts'
import type { ClientRequestId } from '../types/offlineQueue.ts'
import { ImageUpload } from './ImageUpload.tsx'
import styles from './EvidenceUploadForm.module.css'

export interface EvidenceDraft {
  caption: string
  file: File
  /** Made once per draft and reused when the same draft is submitted again (Bonus 1). */
  clientRequestId: ClientRequestId
}

/** `created`: the post exists, so the form resets. `kept`: its card shows Retry or Pending sync, so the form keeps the draft. */
export type SubmitAnswer = 'created' | 'kept'

export interface EvidenceUploadFormProps {
  /** Only signed-in users can post. Otherwise the form explains why it is unavailable. */
  signedIn: boolean
  /**
   * Signs, uploads and creates the post. It resolves `created` when the post exists and
   * `kept` when its pending card took over (failed with Retry, or queued); the card holds
   * the alert then, so the form shows none (D39). A rejection is shown as an alert.
   * Either way the form keeps its content until a post is created.
   */
  onSubmit: (draft: EvidenceDraft) => Promise<SubmitAnswer>
}

const CAPTION_MAX_LENGTH = 500
const CREATE_FAILED = 'We could not create the post. Try again.'
const CAPTION_REQUIRED = 'Write a caption of 1 to 500 characters.'

export function EvidenceUploadForm({ signedIn, onSubmit }: EvidenceUploadFormProps) {
  const headingId = useId()
  const captionId = useId()
  const hintId = useId()
  const guardRef = useRef(createSubmitGuard())
  // The id of the draft on screen; a new one is made only after a post was created.
  const draftIdRef = useRef<ClientRequestId | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState(false)
  const [kept, setKept] = useState(false)
  // Changing the key gives the next post a fresh image field.
  const [resetCount, setResetCount] = useState(0)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!signedIn || file === null) {
      return
    }
    draftIdRef.current ??= crypto.randomUUID()
    const clientRequestId = draftIdRef.current
    // The guard, not `disabled`, blocks a second submit, so focus stays on the button.
    if (guardRef.current.isRunning(clientRequestId)) {
      return
    }
    const form = event.currentTarget
    const caption = String(new FormData(form).get('caption') ?? '').trim()
    setCreated(false)
    setKept(false)
    if (caption.length === 0 || caption.length > CAPTION_MAX_LENGTH) {
      setError(CAPTION_REQUIRED)
      return
    }

    setError(null)
    setSubmitting(true)
    try {
      const answer = await guardRef.current.run(clientRequestId, () => onSubmit({ caption, file, clientRequestId }))
      if (answer === 'kept') {
        setKept(true)
        return
      }
      draftIdRef.current = null
      form.reset()
      setFile(null)
      setResetCount((count) => count + 1)
      setCreated(true)
    } catch {
      setError(CREATE_FAILED)
    } finally {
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
        <ImageUpload key={resetCount} onFileChange={setFile} disabled={!signedIn || submitting} />
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        {submitting ? <output className={styles.hint}>Posting… the progress shows on the new card.</output> : null}
        {created ? <output className={styles.hint}>Post created.</output> : null}
        {kept ? <output className={styles.hint}>Not posted yet. See the card in the feed.</output> : null}
        <p className={styles.actions}>
          <button
            type="submit"
            disabled={!signedIn || file === null}
            aria-disabled={submitting ? true : undefined}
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
