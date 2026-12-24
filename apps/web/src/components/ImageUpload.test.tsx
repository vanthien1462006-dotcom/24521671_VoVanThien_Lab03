import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ImageUpload } from './ImageUpload.tsx'

const MB = 1024 * 1024

function makeFile(size: number, type: string, name = 'photo.png'): File {
  return new File([new Uint8Array(size)], name, { type })
}

function choose(file: File | undefined) {
  fireEvent.change(screen.getByLabelText('Image'), { target: { files: file ? [file] : [] } })
}

afterEach(() => {
  cleanup()
})

// D37: the image is only chosen and checked here; it is uploaded when the post is submitted.
describe('ImageUpload', () => {
  it('has a labelled file input that accepts only the three image types', () => {
    render(<ImageUpload onFileChange={vi.fn()} />)
    const input = screen.getByLabelText('Image')
    expect(input.getAttribute('type')).toBe('file')
    expect(input.getAttribute('accept')).toBe('image/jpeg,image/png,image/webp')
  })

  it('rejects a file over 5 MB with an alert and reports no file', () => {
    const onFileChange = vi.fn()
    render(<ImageUpload onFileChange={onFileChange} />)
    choose(makeFile(5 * MB + 1, 'image/png'))
    expect(screen.getByRole('alert').textContent).toMatch(/5 MB/)
    expect(onFileChange).toHaveBeenLastCalledWith(null)
  })

  it('rejects a wrong MIME type and an empty file', () => {
    const onFileChange = vi.fn()
    render(<ImageUpload onFileChange={onFileChange} />)
    choose(makeFile(100, 'image/gif', 'a.gif'))
    expect(screen.getByRole('alert').textContent).toMatch(/JPEG, PNG or WebP/)
    choose(makeFile(0, 'image/png'))
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(onFileChange).not.toHaveBeenCalledWith(expect.any(File))
  })

  it('reports a valid file of exactly 5 MB and shows no alert', () => {
    const onFileChange = vi.fn()
    render(<ImageUpload onFileChange={onFileChange} />)
    const file = makeFile(5 * MB, 'image/png')
    choose(file)
    expect(onFileChange).toHaveBeenLastCalledWith(file)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('clears an earlier alert when a valid file follows, and reports null when the choice is cleared', () => {
    const onFileChange = vi.fn()
    render(<ImageUpload onFileChange={onFileChange} />)
    choose(makeFile(100, 'image/gif', 'a.gif'))
    choose(makeFile(100, 'image/webp', 'a.webp'))
    expect(screen.queryByRole('alert')).toBeNull()
    choose(undefined)
    expect(onFileChange).toHaveBeenLastCalledWith(null)
  })

  it('starts no network request of its own', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    render(<ImageUpload onFileChange={vi.fn()} />)
    choose(makeFile(100, 'image/png'))
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })

  it('disables the input when disabled', () => {
    render(<ImageUpload onFileChange={vi.fn()} disabled />)
    expect(screen.getByLabelText('Image')).toHaveProperty('disabled', true)
  })
})
