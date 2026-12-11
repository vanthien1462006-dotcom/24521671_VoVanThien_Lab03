import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ImageUpload } from './ImageUpload.tsx'
import type { UploadHandlers } from './ImageUpload.tsx'

const MB = 1024 * 1024
const MEDIA_URL = 'https://res.cloudinary.com/sample-cloud/image/upload/a.png'

function makeFile(size: number, type: string, name = 'photo.png'): File {
  return new File([new Uint8Array(size)], name, { type })
}

function choose(file: File) {
  fireEvent.change(screen.getByLabelText('Image'), { target: { files: [file] } })
}

afterEach(() => {
  cleanup()
})

describe('ImageUpload', () => {
  it('has a labelled file input that accepts only the three image types', () => {
    render(<ImageUpload upload={vi.fn()} onUploaded={vi.fn()} />)
    const input = screen.getByLabelText('Image')
    expect(input.getAttribute('type')).toBe('file')
    expect(input.getAttribute('accept')).toBe('image/jpeg,image/png,image/webp')
  })

  it('rejects a file over 5 MB before any request and shows an alert', () => {
    const upload = vi.fn()
    render(<ImageUpload upload={upload} onUploaded={vi.fn()} />)
    choose(makeFile(5 * MB + 1, 'image/png'))
    expect(screen.getByRole('alert').textContent).toMatch(/5 MB/)
    expect(upload).not.toHaveBeenCalled()
  })

  it('rejects a wrong MIME type and an empty file before any request', () => {
    const upload = vi.fn()
    render(<ImageUpload upload={upload} onUploaded={vi.fn()} />)
    choose(makeFile(100, 'image/gif', 'a.gif'))
    expect(screen.getByRole('alert').textContent).toMatch(/JPEG, PNG or WebP/)
    choose(makeFile(0, 'image/png'))
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(upload).not.toHaveBeenCalled()
  })

  it('accepts a file of exactly 5 MB', async () => {
    const upload = vi.fn(() => Promise.resolve(MEDIA_URL))
    render(<ImageUpload upload={upload} onUploaded={vi.fn()} />)
    choose(makeFile(5 * MB, 'image/png'))
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows a labelled progress bar that follows the reported fraction, then reports the URL', async () => {
    let handlers: UploadHandlers | undefined
    let finish: (url: string) => void = () => undefined
    const upload = vi.fn((_file: File, given: UploadHandlers) => {
      handlers = given
      return new Promise<string>((resolve) => {
        finish = resolve
      })
    })
    const onUploaded = vi.fn()
    render(<ImageUpload upload={upload} onUploaded={onUploaded} />)

    expect(screen.queryByRole('progressbar')).toBeNull()
    choose(makeFile(1000, 'image/png'))

    const bar = await screen.findByRole('progressbar', { name: 'Upload progress' })
    expect(bar.getAttribute('max')).toBe('1')
    act(() => handlers?.onProgress(0.4))
    expect(bar.getAttribute('value')).toBe('0.4')

    await act(async () => {
      finish(MEDIA_URL)
      await Promise.resolve()
    })
    await waitFor(() => expect(onUploaded).toHaveBeenCalledWith(MEDIA_URL))
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(screen.getByRole('status').textContent).toMatch(/uploaded/i)
  })

  it('shows a generic alert when the upload fails, without echoing the error', async () => {
    const upload = vi.fn(() => Promise.reject(new Error('Invalid Signature secret-detail')))
    const onUploaded = vi.fn()
    render(<ImageUpload upload={upload} onUploaded={onUploaded} />)
    choose(makeFile(1000, 'image/png'))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toMatch(/upload failed/i)
    expect(alert.textContent).not.toContain('secret-detail')
    expect(onUploaded).not.toHaveBeenCalled()
  })

  it('aborts the running upload on unmount and stays silent about it', async () => {
    let received: AbortSignal | undefined
    const upload = vi.fn(
      (_file: File, given: UploadHandlers) =>
        new Promise<string>((_resolve, reject) => {
          received = given.signal
          given.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
        }),
    )
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const onUploaded = vi.fn()
    const { unmount } = render(<ImageUpload upload={upload} onUploaded={onUploaded} />)
    choose(makeFile(1000, 'image/png'))
    await waitFor(() => expect(upload).toHaveBeenCalled())

    unmount()
    await Promise.resolve()

    expect(received?.aborted).toBe(true)
    expect(onUploaded).not.toHaveBeenCalled()
    expect(consoleError).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it('aborts the previous upload when another file is chosen', async () => {
    const signals: AbortSignal[] = []
    const upload = vi.fn(
      (_file: File, given: UploadHandlers) =>
        new Promise<string>((_resolve, reject) => {
          signals.push(given.signal)
          given.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
        }),
    )
    render(<ImageUpload upload={upload} onUploaded={vi.fn()} />)
    choose(makeFile(1000, 'image/png', 'one.png'))
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1))
    choose(makeFile(1000, 'image/png', 'two.png'))
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(2))
    expect(signals[0]?.aborted).toBe(true)
    expect(signals[1]?.aborted).toBe(false)
  })

  it('disables the input when disabled', () => {
    render(<ImageUpload upload={vi.fn()} onUploaded={vi.fn()} disabled />)
    expect(screen.getByLabelText('Image')).toHaveProperty('disabled', true)
  })
})
