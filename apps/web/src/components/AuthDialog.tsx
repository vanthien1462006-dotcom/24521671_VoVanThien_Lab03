import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { CredentialSchema, RegistrationSchema } from '../types/auth.ts'
import type { CredentialInput, RegistrationInput } from '../types/auth.ts'
import styles from './AuthDialog.module.css'

export type AuthSubmission =
  | { mode: 'signin'; values: CredentialInput }
  | { mode: 'register'; values: RegistrationInput }

export interface AuthDialogProps {
  open: boolean
  onClose: () => void
  onSubmit: (submission: AuthSubmission) => Promise<void>
}

type Mode = AuthSubmission['mode']
type FieldName = 'email' | 'password' | 'username'
type FieldErrors = Partial<Record<FieldName, string>>

const FIELD_MESSAGES: Record<FieldName, string> = {
  email: 'Enter a valid email address.',
  password: 'Use a password of 8 to 128 characters.',
  username: 'Use 3 to 24 characters: lowercase letters, digits and underscores.',
}

const SUBMIT_FAILURE = 'We could not sign you in. Check your details and try again.'

function isFieldName(value: unknown): value is FieldName {
  return value === 'email' || value === 'password' || value === 'username'
}

function readFields(form: HTMLFormElement, mode: Mode): Record<string, string> {
  const data = new FormData(form)
  const read = (name: FieldName): string => {
    const value = data.get(name)
    return typeof value === 'string' ? value.trim() : ''
  }
  const base = { email: read('email'), password: data.get('password')?.toString() ?? '' }
  return mode === 'register' ? { ...base, username: read('username') } : base
}

export function AuthDialog({ open, onClose, onSubmit }: AuthDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const submittingRef = useRef(false)
  const [mode, setMode] = useState<Mode>('signin')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const headingId = useId()
  const emailId = useId()
  const passwordId = useId()
  const usernameId = useId()
  const emailErrorId = useId()
  const passwordErrorId = useId()
  const usernameErrorId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) {
      return
    }
    if (open && !dialog.open) {
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  function reset() {
    formRef.current?.reset()
    setErrors({})
    setFailure(null)
    setMode('signin')
  }

  function handleClose() {
    reset()
    onClose()
  }

  function switchMode() {
    setMode((current) => (current === 'signin' ? 'register' : 'signin'))
    setErrors({})
    setFailure(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current) {
      return
    }
    setFailure(null)

    const fields = readFields(event.currentTarget, mode)
    const parsed =
      mode === 'register'
        ? RegistrationSchema.safeParse(fields)
        : CredentialSchema.safeParse(fields)

    if (!parsed.success) {
      const next: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        const field = issue.path[0]
        if (isFieldName(field)) {
          next[field] = FIELD_MESSAGES[field]
        }
      }
      setErrors(next)
      return
    }

    setErrors({})
    submittingRef.current = true
    setSubmitting(true)
    try {
      await onSubmit(
        mode === 'register'
          ? { mode, values: RegistrationSchema.parse(fields) }
          : { mode, values: CredentialSchema.parse(fields) },
      )
    } catch {
      setFailure(SUBMIT_FAILURE)
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  const isRegister = mode === 'register'
  const submitLabel = isRegister ? 'Create account' : 'Sign in'

  return (
    <dialog ref={dialogRef} className={styles.dialog} aria-labelledby={headingId} onClose={handleClose}>
      <form ref={formRef} className={styles.form} onSubmit={handleSubmit} noValidate>
        <h2 id={headingId}>{isRegister ? 'Create your account' : 'Sign in'}</h2>

        <p className={styles.field}>
          <label htmlFor={emailId}>Email</label>
          <input
            id={emailId}
            name="email"
            type="email"
            autoComplete="email"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? emailErrorId : undefined}
          />
          {errors.email ? (
            <span id={emailErrorId} className={styles.error} role="alert">
              {errors.email}
            </span>
          ) : null}
        </p>

        {isRegister ? (
          <p className={styles.field}>
            <label htmlFor={usernameId}>Username</label>
            <input
              id={usernameId}
              name="username"
              type="text"
              autoComplete="username"
              aria-invalid={errors.username ? true : undefined}
              aria-describedby={errors.username ? usernameErrorId : undefined}
            />
            {errors.username ? (
              <span id={usernameErrorId} className={styles.error} role="alert">
                {errors.username}
              </span>
            ) : null}
          </p>
        ) : null}

        <p className={styles.field}>
          <label htmlFor={passwordId}>Password</label>
          <input
            id={passwordId}
            name="password"
            type="password"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? passwordErrorId : undefined}
          />
          {errors.password ? (
            <span id={passwordErrorId} className={styles.error} role="alert">
              {errors.password}
            </span>
          ) : null}
        </p>

        {failure ? (
          <p className={styles.error} role="alert">
            {failure}
          </p>
        ) : null}

        <p className={styles.actions}>
          <button type="submit" disabled={submitting}>
            {submitLabel}
          </button>
          <button type="button" onClick={switchMode}>
            {isRegister ? 'Have an account? Sign in' : 'Need an account? Register'}
          </button>
          <button type="button" onClick={() => dialogRef.current?.close()}>
            Cancel
          </button>
        </p>
      </form>
    </dialog>
  )
}
