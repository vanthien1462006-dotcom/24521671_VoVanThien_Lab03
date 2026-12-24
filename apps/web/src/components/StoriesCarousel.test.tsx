import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Story } from '../data/sampleFeed.ts'
import { StoriesCarousel } from './StoriesCarousel.tsx'

const stories: Story[] = [
  { id: 's1', title: 'Story one', mediaUrl: 'https://res.cloudinary.com/sample-cloud/image/upload/s1.png' },
  { id: 's2', title: 'Story two', mediaUrl: 'https://res.cloudinary.com/sample-cloud/image/upload/s2.png' },
  { id: 's3', title: 'Story three', mediaUrl: 'https://res.cloudinary.com/sample-cloud/image/upload/s3.png' },
]

const STORY_WIDTH = 96
const GAP = 12

let scrollBy: ReturnType<typeof vi.fn>

function stubReducedMotion(reduced: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) => ({ matches: query.includes('no-preference') ? !reduced : reduced, media: query }) as MediaQueryList,
  )
}

beforeEach(() => {
  scrollBy = vi.fn()
  stubReducedMotion(true)
  Object.defineProperty(HTMLElement.prototype, 'scrollBy', { configurable: true, value: scrollBy })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    width: STORY_WIDTH,
    height: STORY_WIDTH,
    top: 0,
    left: 0,
    right: STORY_WIDTH,
    bottom: STORY_WIDTH,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  })
  // Keep the real computed style (Testing Library reads it) and only report the list gap.
  const realGetComputedStyle = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const style = realGetComputedStyle(element, pseudo)
    return new Proxy(style, {
      get(target, property) {
        if (property === 'columnGap') {
          return `${GAP}px`
        }
        const value: unknown = Reflect.get(target, property)
        return typeof value === 'function' ? value.bind(target) : value
      },
    })
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollBy')
})

function renderCarousel() {
  render(<StoriesCarousel stories={stories} />)
  const region = screen.getByRole('region', { name: 'Stories' })
  const list = within(region).getByRole('list')
  return { region, list }
}

describe('StoriesCarousel', () => {
  it('is a labelled carousel region with one list item per story, keyed by id', () => {
    const { region, list } = renderCarousel()
    expect(region.tagName).toBe('SECTION')
    expect(region.getAttribute('aria-roledescription')).toBe('carousel')
    expect(within(list).getAllByRole('listitem')).toHaveLength(3)
    expect(within(list).getByRole('img', { name: 'Story two' })).toBeTruthy()
  })

  it('has previous and next buttons that control the list', () => {
    const { list } = renderCarousel()
    for (const name of ['Previous story', 'Next story']) {
      const button = screen.getByRole('button', { name })
      expect(button.getAttribute('type')).toBe('button')
      expect(button.getAttribute('aria-controls')).toBe(list.id)
    }
    expect(list.id).not.toBe('')
  })

  it('scrolls by one story with the buttons', () => {
    renderCarousel()
    fireEvent.click(screen.getByRole('button', { name: 'Next story' }))
    expect(scrollBy).toHaveBeenLastCalledWith({ left: STORY_WIDTH + GAP, behavior: 'auto' })
    fireEvent.click(screen.getByRole('button', { name: 'Previous story' }))
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -(STORY_WIDTH + GAP), behavior: 'auto' })
  })

  it('scrolls by one story with the Left and Right arrow keys on the focusable list', () => {
    const { list } = renderCarousel()
    expect(list.tabIndex).toBe(0)
    fireEvent.keyDown(list, { key: 'ArrowRight' })
    expect(scrollBy).toHaveBeenLastCalledWith({ left: STORY_WIDTH + GAP, behavior: 'auto' })
    fireEvent.keyDown(list, { key: 'ArrowLeft' })
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -(STORY_WIDTH + GAP), behavior: 'auto' })
    fireEvent.keyDown(list, { key: 'Enter' })
    expect(scrollBy).toHaveBeenCalledTimes(2)
  })

  it('scrolls smoothly only when reduced motion is not requested', () => {
    stubReducedMotion(false)
    renderCarousel()
    fireEvent.click(screen.getByRole('button', { name: 'Next story' }))
    expect(scrollBy).toHaveBeenLastCalledWith({ left: STORY_WIDTH + GAP, behavior: 'smooth' })
  })

  it('renders no div', () => {
    const { region } = renderCarousel()
    expect(region.querySelector('div')).toBeNull()
  })
})
