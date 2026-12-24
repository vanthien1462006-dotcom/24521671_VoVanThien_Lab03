import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PendingEntry } from '../types/offlineQueue.ts'
import { PendingPostCard } from './PendingPostCard.tsx'

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e'

function entry(overrides: Partial<PendingEntry> = {}): PendingEntry {
  return { clientRequestId: ID, caption: 'Sample caption', previewUrl: 'blob:local/1', status: 'sending', ...overrides }
}

function renderCard(value: PendingEntry, progress?: number) {
  const onRetry = vi.fn()
  const onDiscard = vi.fn()
  render(
    <PendingPostCard
      entry={value}
      username="sample_user"
      createdAt="2026-12-24T08:00:00.000Z"
      onRetry={onRetry}
      onDiscard={onDiscard}
      {...(progress === undefined ? {} : { progress })}
    />,
  )
  return { onRetry, onDiscard, card: screen.getByRole('article', { name: 'sample_user' }) }
}

afterEach(() => {
  cleanup()
})

describe('PendingPostCard', () => {
  it('is busy with a progress bar while sending, and offers no actions', () => {
    const { card } = renderCard(entry(), 0.4)
    expect(card.getAttribute('aria-busy')).toBe('true')
    expect(within(card).getByRole('progressbar', { name: 'Upload progress' })).toHaveProperty('value', 0.4)
    expect(within(card).getByText('Sample caption')).toBeTruthy()
    expect(within(card).queryByRole('button')).toBeNull()
    expect(within(card).queryByRole('alert')).toBeNull()
  })

  it.each([
    ['sign', /signing/i],
    ['upload', /upload/i],
    ['create', /saving/i],
  ] as const)('names the failed %s step in an alert and offers Retry and Discard', (failedStep, text) => {
    const { card } = renderCard(entry({ status: 'failed', failedStep }))
    expect(card.getAttribute('aria-busy')).toBeNull()
    expect(within(card).getByRole('alert').textContent).toMatch(text)
    expect(within(card).getByRole('button', { name: 'Retry post' })).toBeTruthy()
    expect(within(card).getByRole('button', { name: 'Discard post' })).toBeTruthy()
    expect(within(card).queryByRole('progressbar')).toBeNull()
  })

  it('still shows an alert when the failed step is unknown', () => {
    const { card } = renderCard(entry({ status: 'failed' }))
    expect(within(card).getByRole('alert').textContent).toMatch(/could not be posted/i)
  })

  it('calls Retry and Discard with the clientRequestId', () => {
    const { card, onRetry, onDiscard } = renderCard(entry({ status: 'failed', failedStep: 'create' }))
    fireEvent.click(within(card).getByRole('button', { name: 'Retry post' }))
    fireEvent.click(within(card).getByRole('button', { name: 'Discard post' }))
    expect(onRetry).toHaveBeenCalledWith(ID)
    expect(onDiscard).toHaveBeenCalledWith(ID)
  })

  it('shows a Pending sync text badge when queued, with Discard', () => {
    const { card } = renderCard(entry({ status: 'queued' }))
    expect(within(card).getByText('Pending sync')).toBeTruthy()
    expect(within(card).getByRole('button', { name: 'Discard post' })).toBeTruthy()
    expect(within(card).queryByRole('button', { name: 'Retry post' })).toBeNull()
  })

  it('shows the local preview with a text alternative', () => {
    const { card } = renderCard(entry())
    const image = within(card).getByRole('img')
    expect(image.getAttribute('src')).toBe('blob:local/1')
    expect(image.getAttribute('alt')).toBe('Image attached by sample_user')
  })
})
