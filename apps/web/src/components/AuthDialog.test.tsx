import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { AuthDialog } from './AuthDialog.tsx'
import type { AuthSubmission } from './AuthDialog.tsx'

// jsdom does not implement the modal methods of <dialog>. This minimal stand-in
// follows the specification: showModal sets `open`, close clears it and fires `close`.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (this.hasAttribute('open')) {
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }
  }
})

afterEach(() => {
  cleanup()
})

function renderDialog(overrides: { onSubmit?: (submission: AuthSubmission) => Promise<void>; onClose?: () => void } = {}) {
  const onSubmit = overrides.onSubmit ?? vi.fn(() => Promise.resolve())
  const onClose = overrides.onClose ?? vi.fn()
  render(<AuthDialog open onClose={onClose} onSubmit={onSubmit} />)
  return { onSubmit, onClose }
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

function submit() {
  fireEvent.click(screen.getByRole('button', { name: /^(sign in|create account)$/i }))
}

describe('AuthDialog', () => {
  it('opens as a modal dialog with visible labels for email and password', () => {
    renderDialog()
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveProperty('open', true)
    expect(within(dialog).getByLabelText('Email')).toHaveProperty('type', 'email')
    expect(within(dialog).getByLabelText('Password')).toHaveProperty('type', 'password')
    expect(within(dialog).queryByLabelText('Username')).toBeNull()
  })

  it('shows Zod errors in role=alert and never calls onSubmit for invalid input', async () => {
    const { onSubmit } = renderDialog()
    fill('Email', 'not-an-email')
    fill('Password', 'short')
    submit()

    const alerts = await screen.findAllByRole('alert')
    expect(alerts.length).toBeGreaterThanOrEqual(2)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true')
  })

  it('shows errors for an empty form', async () => {
    const { onSubmit } = renderDialog()
    submit()
    expect((await screen.findAllByRole('alert')).length).toBeGreaterThanOrEqual(2)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('calls onSubmit once with the parsed sign-in values', async () => {
    const { onSubmit } = renderDialog()
    fill('Email', 'sample@example.com')
    fill('Password', 'correct-horse')
    submit()

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith({
      mode: 'signin',
      values: { email: 'sample@example.com', password: 'correct-horse' },
    })
    expect(screen.queryAllByRole('alert')).toHaveLength(0)
  })

  it('switches to registration, validates the username and submits registration values', async () => {
    const { onSubmit } = renderDialog()
    fireEvent.click(screen.getByRole('button', { name: /need an account/i }))

    fill('Email', 'sample@example.com')
    fill('Password', 'correct-horse')
    fill('Username', 'Bad Name')
    submit()
    expect((await screen.findAllByRole('alert')).length).toBeGreaterThanOrEqual(1)
    expect(onSubmit).not.toHaveBeenCalled()

    fill('Username', 'sample_user')
    submit()
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith({
      mode: 'register',
      values: { email: 'sample@example.com', password: 'correct-horse', username: 'sample_user' },
    })
  })

  it('does not submit twice while the first submission is pending', async () => {
    let resolve: () => void = () => undefined
    const pending = new Promise<void>((done) => {
      resolve = done
    })
    const onSubmit = vi.fn(() => pending)
    renderDialog({ onSubmit })
    fill('Email', 'sample@example.com')
    fill('Password', 'correct-horse')

    submit()
    submit()

    expect(onSubmit).toHaveBeenCalledTimes(1)
    resolve()
    await waitFor(() => expect(screen.getByRole('button', { name: /^sign in$/i })).toHaveProperty('disabled', false))
  })

  it('shows a generic alert when onSubmit rejects, without echoing the error text', async () => {
    const onSubmit = vi.fn(() => Promise.reject(new Error('auth/internal: secret detail 12345')))
    renderDialog({ onSubmit })
    fill('Email', 'sample@example.com')
    fill('Password', 'correct-horse')
    submit()

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toMatch(/could not sign you in/i)
    expect(alert.textContent).not.toContain('12345')
  })

  it('calls onClose when the dialog closes, as it does on Escape', () => {
    const { onClose } = renderDialog()
    screen.getByRole<HTMLDialogElement>('dialog').close()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes the native dialog when open becomes false', () => {
    const onSubmit = vi.fn(() => Promise.resolve())
    const onClose = vi.fn()
    const { rerender } = render(<AuthDialog open onClose={onClose} onSubmit={onSubmit} />)
    const dialog = document.querySelector('dialog')
    expect(dialog?.hasAttribute('open')).toBe(true)

    rerender(<AuthDialog open={false} onClose={onClose} onSubmit={onSubmit} />)
    expect(dialog?.hasAttribute('open')).toBe(false)
  })
})
