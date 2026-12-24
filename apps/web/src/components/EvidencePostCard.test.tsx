import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Post } from '../types/post.ts'
import { EvidencePostCard } from './EvidencePostCard.tsx'

const post: Post = {
  _id: 'sample-post-1',
  authorUid: 'sample-uid-1',
  username: 'sample_user_1',
  caption: 'Sample log entry 1. #JusticeForHimassTanVuu',
  mediaUrl: 'data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E',
  createdAt: '2026-12-08T12:00:00.000Z',
}

afterEach(() => {
  cleanup()
})

describe('EvidencePostCard', () => {
  it('renders an article named by a heading that contains the username', () => {
    render(<EvidencePostCard post={post} />)
    const article = screen.getByRole('article')
    const heading = within(article).getByRole('heading')
    expect(heading.textContent).toContain('sample_user_1')
    expect(article.getAttribute('aria-labelledby')).toBe(heading.id)
  })

  it('renders the caption and a machine-readable time', () => {
    render(<EvidencePostCard post={post} />)
    expect(screen.getByText(/Sample log entry 1/)).toBeTruthy()
    const time = document.querySelector('time')
    expect(time?.getAttribute('datetime')).toBe('2026-12-08T12:00:00.000Z')
    expect(time?.textContent).toMatch(/2026/)
  })

  it('renders an image with alt text, explicit size and lazy loading', () => {
    render(<EvidencePostCard post={post} />)
    const image = screen.getByRole('img')
    expect(image.getAttribute('alt')).toMatch(/sample_user_1/)
    expect(image.getAttribute('width')).toBe('640')
    expect(image.getAttribute('height')).toBe('360')
    expect(image.getAttribute('loading')).toBe('lazy')
  })

  it('has Like, Verify and Share as type=button with aria-pressed=false and a label naming the post', () => {
    render(<EvidencePostCard post={post} />)
    for (const action of ['Like', 'Verify', 'Share']) {
      const button = screen.getByRole('button', { name: `${action} post by sample_user_1` })
      expect(button.getAttribute('type')).toBe('button')
      expect(button.getAttribute('aria-pressed')).toBe('false')
    }
  })

  it('toggles aria-pressed on each click, independently per button', () => {
    render(<EvidencePostCard post={post} />)
    const like = screen.getByRole('button', { name: /^Like post/ })
    const verify = screen.getByRole('button', { name: /^Verify post/ })

    fireEvent.click(like)
    expect(like.getAttribute('aria-pressed')).toBe('true')
    expect(verify.getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(like)
    expect(like.getAttribute('aria-pressed')).toBe('false')
  })

  it('keeps the label stable when the state changes, so the state comes from aria-pressed only', () => {
    render(<EvidencePostCard post={post} />)
    const share = screen.getByRole('button', { name: /^Share post/ })
    const before = share.getAttribute('aria-label')
    fireEvent.click(share)
    expect(share.getAttribute('aria-label')).toBe(before)
  })

  it('contains no div', () => {
    render(<EvidencePostCard post={post} />)
    expect(screen.getByRole('article').querySelector('div')).toBeNull()
  })
})

describe('moderator verification badge', () => {
  const badgeText = 'Moderator verified (sample)'

  it('shows the badge as text, outside any button, when the post is marked verified', () => {
    render(<EvidencePostCard post={post} moderatorVerified />)
    const badge = within(screen.getByRole('article')).getByText(badgeText)
    expect(badge.closest('button')).toBeNull()
  })

  it('shows no badge by default', () => {
    render(<EvidencePostCard post={post} />)
    expect(screen.queryByText(badgeText)).toBeNull()
  })

  it('does not come from the Verify toggle', () => {
    render(<EvidencePostCard post={post} />)
    fireEvent.click(screen.getByRole('button', { name: /^Verify post/ }))
    expect(screen.queryByText(badgeText)).toBeNull()
  })
})

describe('pending post card', () => {
  it('is busy and shows a labelled progress bar with the given value instead of the actions', () => {
    render(<EvidencePostCard post={post} pending progress={0.4} />)
    const article = screen.getByRole('article')
    expect(article.getAttribute('aria-busy')).toBe('true')
    const bar = within(article).getByRole('progressbar', { name: 'Upload progress' })
    expect(bar.tagName).toBe('PROGRESS')
    expect(bar.getAttribute('value')).toBe('0.4')
    expect(within(article).queryAllByRole('button')).toHaveLength(0)
    expect(within(article).getByText(/not visible to others yet/)).toBeTruthy()
  })

  it('shows an indeterminate bar before any progress arrives', () => {
    render(<EvidencePostCard post={post} pending />)
    expect(screen.getByRole('progressbar', { name: 'Upload progress' }).hasAttribute('value')).toBe(false)
  })

  it('is not busy and has no progress bar when confirmed', () => {
    render(<EvidencePostCard post={post} />)
    expect(screen.getByRole('article').hasAttribute('aria-busy')).toBe(false)
    expect(screen.queryByRole('progressbar')).toBeNull()
  })
})

describe('real moderator verification', () => {
  it('shows "Moderator verified" when the post itself is verified', () => {
    render(<EvidencePostCard post={{ ...post, moderatorVerified: true }} />)
    const article = screen.getByRole('article')
    expect(within(article).getByText('Moderator verified')).toBeTruthy()
    expect(within(article).queryByText('Moderator verified (sample)')).toBeNull()
  })

  it('shows no moderator control to someone who cannot moderate', () => {
    render(<EvidencePostCard post={post} />)
    expect(screen.queryByRole('button', { name: /as moderator/i })).toBeNull()
  })

  it('offers a moderator "Verify as moderator", and "Remove verification" once verified', () => {
    const onModerate = vi.fn()
    const { rerender } = render(<EvidencePostCard post={post} canModerate onModerate={onModerate} />)
    fireEvent.click(screen.getByRole('button', { name: `Verify post by ${post.username} as moderator` }))
    expect(onModerate).toHaveBeenCalledWith(post._id, true)
    rerender(<EvidencePostCard post={{ ...post, moderatorVerified: true }} canModerate onModerate={onModerate} />)
    fireEvent.click(screen.getByRole('button', { name: `Remove moderator verification of post by ${post.username}` }))
    expect(onModerate).toHaveBeenLastCalledWith(post._id, false)
  })
})

