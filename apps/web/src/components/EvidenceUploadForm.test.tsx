import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EvidenceUploadForm } from './EvidenceUploadForm.tsx'
import type { EvidenceDraft } from './EvidenceUploadForm.tsx'

const png = new File([new Uint8Array(100)], 'photo.png', { type: 'image/png' })

afterEach(() => {
  cleanup()
})

function renderForm(overrides: { signedIn?: boolean; onSubmit?: (draft: EvidenceDraft) => Promise<void> } = {}) {
  const onSubmit = vi.fn(overrides.onSubmit ?? (() => Promise.resolve()))
  render(<EvidenceUploadForm signedIn={overrides.signedIn ?? true} onSubmit={onSubmit} />)
  return { onSubmit }
}

function fillCaption(value: string) {
  fireEvent.change(screen.getByLabelText('Caption'), { target: { value } })
}

function chooseImage(file: File = png) {
  fireEvent.change(screen.getByLabelText('Image'), { target: { files: [file] } })
}

function submitButton(): HTMLElement {
  return screen.getByRole('button', { name: 'Post evidence' })
}

describe('EvidenceUploadForm', () => {
  it('explains why it is unavailable when signed out, disables everything and sends nothing', () => {
    const { onSubmit } = renderForm({ signedIn: false })
    expect(screen.getByText('Sign in to post evidence.')).toBeTruthy()
    expect(screen.getByLabelText('Caption')).toHaveProperty('disabled', true)
    expect(screen.getByLabelText('Image')).toHaveProperty('disabled', true)
    expect(submitButton()).toHaveProperty('disabled', true)
    expect(submitButton().getAttribute('aria-describedby')).not.toBeNull()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('keeps the submit button disabled until a valid image is chosen', () => {
    renderForm()
    fillCaption('A caption')
    expect(submitButton()).toHaveProperty('disabled', true)
    chooseImage(new File([new Uint8Array(10)], 'a.gif', { type: 'image/gif' }))
    expect(submitButton()).toHaveProperty('disabled', true)
    chooseImage()
    expect(submitButton()).toHaveProperty('disabled', false)
  })

  it('submits the trimmed caption with the chosen file, then resets', async () => {
    const { onSubmit } = renderForm()
    fillCaption('  A caption  ')
    chooseImage()

    fireEvent.click(submitButton())

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith({ caption: 'A caption', file: png })
    await waitFor(() => expect(screen.getByText('Post created.')).toBeTruthy())
    expect((screen.getByLabelText('Caption') as HTMLTextAreaElement).value).toBe('')
    expect(submitButton()).toHaveProperty('disabled', true)
  })

  it('does not call onSubmit when the caption is empty', async () => {
    const { onSubmit } = renderForm()
    chooseImage()
    fireEvent.submit(submitButton().closest('form') as HTMLFormElement)
    expect(onSubmit).not.toHaveBeenCalled()
    expect((await screen.findByRole('alert')).textContent).toMatch(/caption/i)
  })

  it('shows a generic alert and keeps the form when any step fails', async () => {
    renderForm({ onSubmit: () => Promise.reject(new Error('Upload failed with status 500 secret-detail')) })
    fillCaption('A caption')
    chooseImage()

    fireEvent.click(submitButton())

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toMatch(/could not create the post/i)
    expect(alert.textContent).not.toContain('secret-detail')
    expect((screen.getByLabelText('Caption') as HTMLTextAreaElement).value).toBe('A caption')
    expect(screen.queryByText('Post created.')).toBeNull()
    expect(submitButton()).toHaveProperty('disabled', false)
  })

  it('uses aria-disabled and a guard while posting, so focus stays and a second submit is ignored', async () => {
    let finish: () => void = () => undefined
    const { onSubmit } = renderForm({
      onSubmit: () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    })
    fillCaption('A caption')
    chooseImage()
    const button = submitButton()
    button.focus()

    fireEvent.click(button)
    await waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('true'))
    expect(button).toHaveProperty('disabled', false)
    expect(document.activeElement).toBe(button)
    fireEvent.submit(button.closest('form') as HTMLFormElement)
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('Image')).toHaveProperty('disabled', true)

    finish()
    await waitFor(() => expect(screen.getByText('Post created.')).toBeTruthy())
    expect(submitButton().getAttribute('aria-disabled')).toBeNull()
  })
})
