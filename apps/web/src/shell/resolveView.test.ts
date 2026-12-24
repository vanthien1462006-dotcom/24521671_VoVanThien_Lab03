import { describe, expect, it } from 'vitest'
import { resolveView } from './resolveView.ts'

describe('resolveView', () => {
  it('maps #feed to the feed view', () => {
    expect(resolveView('#feed')).toBe('feed')
  })

  it('maps #streak to the streak view', () => {
    expect(resolveView('#streak')).toBe('streak')
    expect(resolveView('#/STREAK')).toBe('streak')
  })

  it('shows the feed for an empty hash', () => {
    expect(resolveView('')).toBe('feed')
    expect(resolveView('#')).toBe('feed')
  })

  it('shows the feed for an unknown hash', () => {
    for (const hash of ['#unknown', '#admin', '#/feed/extra', '#feedback', '#streaks', '#streak/1', '#__proto__', '#constructor']) {
      expect(resolveView(hash), hash).toBe('feed')
    }
  })

  it('ignores case and surrounding noise in the known name', () => {
    expect(resolveView('#FEED')).toBe('feed')
    expect(resolveView('#/feed')).toBe('feed')
  })
})
