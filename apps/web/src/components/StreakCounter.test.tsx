import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { StreakCounter, streakText } from './StreakCounter.tsx'

afterEach(() => {
  cleanup()
})

describe('streakText', () => {
  it('words the counter for 0, 1 and several losses', () => {
    expect(streakText(0)).toBe('No losing streak: the last match was not a loss.')
    expect(streakText(1)).toBe('1 loss in a row')
    expect(streakText(3)).toBe('3 losses in a row')
  })
})

describe('StreakCounter', () => {
  it('announces the count politely in an output element, as text', () => {
    render(<StreakCounter team="Man Dan FC" streak={3} />)
    const region = screen.getByRole('region', { name: 'Man Dan FC losing streak' })
    const output = region.querySelector('output')
    expect(output).not.toBeNull()
    expect(output?.getAttribute('aria-live')).toBe('polite')
    expect(output?.textContent).toBe('3 losses in a row')
  })

  it('updates the announced text when the streak changes', () => {
    const { rerender } = render(<StreakCounter team="Man Dan FC" streak={1} />)
    expect(screen.getByText('1 loss in a row')).toBeTruthy()
    rerender(<StreakCounter team="Man Dan FC" streak={0} />)
    expect(screen.getByText('No losing streak: the last match was not a loss.')).toBeTruthy()
  })
})
