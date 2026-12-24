import type { Post } from '../types/post.ts'

/** Shown wherever sample data is displayed. Every post and story below is synthetic. */
export const SAMPLE_DATA_LABEL = 'Sample data, not verified match evidence.'

export interface Story {
  id: string
  title: string
  mediaUrl: string
}

/** A small inline SVG, so the sample view needs no network. Not a photo of anything real. */
function placeholderImage(label: string, hue: number): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">` +
    `<rect width="640" height="360" fill="hsl(${hue} 45% 28%)"/>` +
    `<text x="320" y="170" text-anchor="middle" font-family="sans-serif" font-size="32" fill="white">${label}</text>` +
    `<text x="320" y="214" text-anchor="middle" font-family="sans-serif" font-size="20" fill="white">Sample image</text>` +
    `</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function post(index: number, hue: number, caption: string, createdAt: string): Readonly<Post> {
  return Object.freeze({
    _id: `sample-post-${index}`,
    authorUid: `sample-uid-${index}`,
    username: `sample_user_${index}`,
    caption,
    mediaUrl: placeholderImage(`Sample post ${index}`, hue),
    createdAt,
  })
}

function story(index: number, hue: number, title: string): Readonly<Story> {
  return Object.freeze({
    id: `sample-story-${index}`,
    title,
    mediaUrl: placeholderImage(`Story ${index}`, hue),
  })
}

export const SAMPLE_POSTS: readonly Readonly<Post>[] = Object.freeze([
  post(3, 210, 'Sample log entry 3: a placeholder for a community clip. #JusticeForHimassTanVuu', '2026-12-10T09:30:00.000Z'),
  post(2, 150, 'Sample log entry 2: a placeholder for a screenshot description. #JusticeForHimassTanVuu', '2026-12-09T18:15:00.000Z'),
  post(1, 20, 'Sample log entry 1: a placeholder for a community note. #JusticeForHimassTanVuu', '2026-12-08T12:00:00.000Z'),
])

/** Sample posts shown with the moderator badge. Never applied to posts from the API. */
export const SAMPLE_VERIFIED_POST_IDS: ReadonlySet<string> = new Set(['sample-post-2'])

export const SAMPLE_STORIES: readonly Readonly<Story>[] = Object.freeze([
  story(1, 280, 'Sample story 1'),
  story(2, 330, 'Sample story 2'),
  story(3, 90, 'Sample story 3'),
  story(4, 190, 'Sample story 4'),
])
