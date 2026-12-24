import { describe, expect, it } from 'vitest'
import { PostSchema } from '../types/post.ts'
import { SAMPLE_DATA_LABEL, SAMPLE_POSTS, SAMPLE_STORIES, SAMPLE_VERIFIED_POST_IDS } from './sampleFeed.ts'

describe('sample feed data', () => {
  it('exports the exact label', () => {
    expect(SAMPLE_DATA_LABEL).toBe('Sample data, not verified match evidence.')
  })

  it('has several posts and stories', () => {
    expect(SAMPLE_POSTS.length).toBeGreaterThanOrEqual(3)
    expect(SAMPLE_STORIES.length).toBeGreaterThanOrEqual(3)
  })

  it('is deeply frozen', () => {
    expect(Object.isFrozen(SAMPLE_POSTS)).toBe(true)
    expect(Object.isFrozen(SAMPLE_STORIES)).toBe(true)
    for (const item of [...SAMPLE_POSTS, ...SAMPLE_STORIES]) {
      expect(Object.isFrozen(item)).toBe(true)
    }
  })

  it('gives every post and story a unique, stable id', () => {
    const postIds = SAMPLE_POSTS.map((post) => post._id)
    const storyIds = SAMPLE_STORIES.map((story) => story.id)
    expect(new Set(postIds).size).toBe(postIds.length)
    expect(new Set(storyIds).size).toBe(storyIds.length)
    expect(postIds.every((id) => id.startsWith('sample-post-'))).toBe(true)
  })

  it('makes every post pass PostSchema', () => {
    for (const post of SAMPLE_POSTS) {
      expect(PostSchema.safeParse(post).success, post._id).toBe(true)
    }
  })

  it('marks some, but not all, sample posts as moderator verified', () => {
    const postIds = new Set(SAMPLE_POSTS.map((post) => post._id))
    expect(SAMPLE_VERIFIED_POST_IDS.size).toBeGreaterThan(0)
    expect(SAMPLE_VERIFIED_POST_IDS.size).toBeLessThan(postIds.size)
    for (const id of SAMPLE_VERIFIED_POST_IDS) {
      expect(postIds.has(id), id).toBe(true)
    }
  })

  it('orders posts newest first', () => {
    const times = SAMPLE_POSTS.map((post) => Date.parse(post.createdAt))
    expect(times).toEqual([...times].sort((a, b) => b - a))
  })

  it('uses self-contained media so the sample view makes no network request', () => {
    for (const item of [...SAMPLE_POSTS.map((post) => post.mediaUrl), ...SAMPLE_STORIES.map((story) => story.mediaUrl)]) {
      expect(item.startsWith('data:image/svg+xml')).toBe(true)
    }
  })

  it('mentions Himass and TanVuu only inside the hashtag', () => {
    const texts = [
      ...SAMPLE_POSTS.flatMap((post) => [post.caption, post.username]),
      ...SAMPLE_STORIES.map((story) => story.title),
    ]
    for (const text of texts) {
      const withoutHashtag = text.replaceAll('#JusticeForHimassTanVuu', '')
      expect(withoutHashtag).not.toMatch(/himass|tanvuu/i)
    }
  })

  it('states no accusation, ban or timeline in captions', () => {
    for (const post of SAMPLE_POSTS) {
      expect(post.caption).not.toMatch(/\b(banned|cheat(ed|er|ing)?|guilty|hack(ed|er|ing)?)\b/i)
    }
  })
})
