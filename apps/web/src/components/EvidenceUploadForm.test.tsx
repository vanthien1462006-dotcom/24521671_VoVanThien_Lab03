import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EvidenceUploadForm } from './EvidenceUploadForm.tsx'

const MEDIA_URL = 'https://res.cloudinary.com/sample-cloud/image/upload/a.png'
const png = new File([new Uint8Array(100)], 'photo.png', { type: 'image/png' })

afterEach(() => {
  cleanup()
})

function renderForm(overrides: { signedIn?: boolean; upload?: () => Promise<string>; onSubmit?: () => Promise<void> } = {}) {
  const upload = overrides.upload ?? vi.fn(() => Promise.resolve(MEDIA_URL))
  const onSubmit = overrides.onSubmit ?? vi.fn(() => Promise.resolve())
  render(<EvidenceUploadForm signedIn={overrides.signedIn ?? true} upload={upload} onSubmit={onSubmit} />)
  return { upload, onSubmit }
}

function fillCaption(value: string) {
  fireEvent.change(screen.getByLabelText('Caption'), { target: { value } })
}

function chooseImage() {
  fireEvent.change(screen.getByLabelText('Image'), { target: { files: [png] } })
}

describe('EvidenceUploadForm', () => {
  it('explains why it is unavailable when signed out, disables everything and sends nothing', () => {
    const { upload, onSubmit } = renderForm({ signedIn: false })
    expect(screen.getByText('Sign in to post evidence.')).toBeTruthy()
    expect(screen.getByLabelText('Caption')).toHaveProperty('disabled', true)
    expect(screen.getByLabelText('Image')).toHaveProperty('disabled', true)
    expect(screen.getByRole('button', { name: 'Post evidence' })).toHaveProperty('disabled', true)
    expect(upload).not.toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('keeps the submit button disabled until an image has been uploaded', async () => {
    renderForm()
    const submit = screen.getByRole('button', { name: 'Post evidence' })
    fillCaption('A caption')
    expect(submit).toHaveProperty('disabled', true)
    chooseImage()
    await waitFor(() => expect(submit).toHaveProperty('disabled', false))
  })

  it('creates the post with the caption and the uploaded URL, then resets', async () => {
    const { onSubmit } = renderForm()
    fillCaption('  A caption  ')
    chooseImage()
    const submit = screen.getByRole('button', { name: 'Post evidence' })
    await waitFor(() => expect(submit).toHaveProperty('disabled', false))

    fireEvent.click(submit)

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith({ caption: 'A caption', mediaUrl: MEDIA_URL })
    await waitFor(() => expect(screen.getByText('Post created.')).toBeTruthy())
    expect((screen.getByLabelText('Caption') as HTMLTextAreaElement).value).toBe('')
    expect(screen.getByRole('button', { name: 'Post evidence' })).toHaveProperty('disabled', true)
  })

  it('does not call onSubmit when the caption is empty', async () => {
    const { onSubmit } = renderForm()
    chooseImage()
    const submit = screen.getByRole('button', { name: 'Post evidence' })
    await waitFor(() => expect(screen.getByText('Image uploaded.')).toBeTruthy())
    fireEvent.submit(submit.closest('form') as HTMLFormElement)
    expect(onSubmit).not.toHaveBeenCalled()
    expect((await screen.findByRole('alert')).textContent).toMatch(/caption/i)
  })

  it('shows an alert and keeps the form when creating the post fails', async () => {
    const onSubmit = vi.fn(() => Promise.reject(new Error('status 500 secret-detail')))
    renderForm({ onSubmit })
    fillCaption('A caption')
    chooseImage()
    const submit = screen.getByRole('button', { name: 'Post evidence' })
    await waitFor(() => expect(submit).toHaveProperty('disabled', false))

    fireEvent.click(submit)

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toMatch(/could not create the post/i)
    expect(alert.textContent).not.toContain('secret-detail')
    expect((screen.getByLabelText('Caption') as HTMLTextAreaElement).value).toBe('A caption')
    expect(screen.queryByText('Post created.')).toBeNull()
  })

  it('stops at the upload step: a failed upload shows an alert and no post is created', async () => {
    const upload = vi.fn(() => Promise.reject(new Error('sign failed')))
    const { onSubmit } = renderForm({ upload })
    fillCaption('A caption')
    chooseImage()
    expect((await screen.findByRole('alert')).textContent).toMatch(/upload failed/i)
    expect(screen.getByRole('button', { name: 'Post evidence' })).toHaveProperty('disabled', true)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('does not submit twice while the first submit is pending', async () => {
    let finish: () => void = () => undefined
    const onSubmit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    )
    renderForm({ onSubmit })
    fillCaption('A caption')
    chooseImage()
    const submit = screen.getByRole('button', { name: 'Post evidence' })
    await waitFor(() => expect(submit).toHaveProperty('disabled', false))

    fireEvent.click(submit)
    fireEvent.submit(submit.closest('form') as HTMLFormElement)

    expect(onSubmit).toHaveBeenCalledTimes(1)
    finish()
    await waitFor(() => expect(screen.getByText('Post created.')).toBeTruthy())
  })
})
