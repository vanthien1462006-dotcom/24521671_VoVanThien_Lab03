import { expect, test } from '@playwright/test'
import type { Page, Route } from '@playwright/test'

// Homework 1 flows (slide 19). Every request is answered here: the API, Cloudinary and
// the Firebase Auth REST endpoints are mocked, so nothing leaves the machine.

const CLOUD = 'e2e-placeholder'
const USERNAME = 'e2e_author'
const UID = 'e2e-uid-1'
const image = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360"/></svg>'

const listedPost = {
  _id: 'post-1',
  authorUid: 'uid-other',
  username: 'viewer_one',
  caption: 'Caption written by viewer_one',
  mediaUrl: `https://res.cloudinary.com/${CLOUD}/image/upload/viewer_one.svg`,
  createdAt: '2026-12-11T09:30:00.000Z',
}

const createdPost = {
  _id: 'post-created-1',
  authorUid: UID,
  username: USERNAME,
  caption: 'Evidence from the e2e run',
  mediaUrl: `https://res.cloudinary.com/${CLOUD}/image/upload/evidence/created.png`,
  createdAt: '2026-12-24T09:00:00.000Z',
}

/** An unsigned token in the JWT shape the Firebase SDK reads. Built at run time; it is not a credential. */
function fakeIdToken(): string {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const payload = {
    iss: `https://securetoken.google.com/${CLOUD}`,
    aud: CLOUD,
    auth_time: now,
    user_id: UID,
    sub: UID,
    iat: now,
    exp: now + 3600,
    email: 'e2e@example.test',
    name: USERNAME,
    firebase: { identities: {}, sign_in_provider: 'password' },
  }
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode(payload)}.e2e`
}

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
}

/** Requests the page tried to send outside the preview server and the mocks below. */
let outside: string[]

async function mockNetwork(page: Page, posts: unknown[] | 'unavailable') {
  outside = []
  // Routes added later win, so this catch-all only sees what nothing below answers.
  await page.route(
    (url) => url.hostname !== '127.0.0.1',
    (route) => {
      outside.push(route.request().url())
      return route.abort()
    },
  )
  await page.route('https://res.cloudinary.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/svg+xml', body: image }),
  )
  await page.route('**/api/v2/posts', (route) => {
    if (route.request().method() !== 'GET') {
      return route.fallback()
    }
    return posts === 'unavailable' ? json(route, { error: 'Unavailable' }, 503) : json(route, posts)
  })
}

async function mockFirebaseSignIn(page: Page) {
  const idToken = fakeIdToken()
  const user = { localId: UID, email: 'e2e@example.test', displayName: USERNAME, emailVerified: false }
  await page.route('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword**', (route) =>
    json(route, { kind: 'identitytoolkit#VerifyPasswordResponse', idToken, refreshToken: 'e2e-refresh', expiresIn: '3600', registered: true, ...user }),
  )
  await page.route('https://identitytoolkit.googleapis.com/v1/accounts:lookup**', (route) =>
    json(route, { kind: 'identitytoolkit#GetAccountInfoResponse', users: [{ ...user, passwordUpdatedAt: 1, createdAt: '1', lastLoginAt: '1' }] }),
  )
}

async function signIn(page: Page) {
  await page.getByRole('button', { name: 'Sign in' }).click()
  const dialog = page.getByRole('dialog', { name: 'Sign in' })
  await dialog.getByLabel('Email').fill('e2e@example.test')
  await dialog.getByLabel('Password').fill('e2e-password-123')
  await dialog.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
}

async function mockUploadPipeline(page: Page, upload: (route: Route) => Promise<void>) {
  await page.route('**/api/v2/media/sign', (route) =>
    json(route, {
      uploadUrl: `https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`,
      apiKey: 'e2e-public-key',
      cloudName: CLOUD,
      timestamp: 1,
      folder: 'evidence-feed',
      signature: 'e2e-signature',
      expiresAt: 3601,
    }),
  )
  await page.route(`https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`, upload)
  await page.route('**/api/v2/posts', (route) => (route.request().method() === 'POST' ? json(route, createdPost, 201) : route.fallback()))
}

async function fillPost(page: Page) {
  const form = page.getByRole('region', { name: 'Share evidence' })
  await form.getByLabel('Caption').fill(createdPost.caption)
  await form.getByLabel('Image').setInputFiles({
    name: 'evidence.png',
    mimeType: 'image/png',
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  })
  return form
}

test.afterEach(() => {
  expect(outside).toEqual([])
})

test('falls back to labelled sample posts when the API is unavailable', async ({ page }) => {
  await mockNetwork(page, 'unavailable')
  await page.goto('/')
  const feed = page.getByRole('region', { name: 'Evidence feed' }).last()
  await expect(feed.getByRole('article')).toHaveCount(3)
  await expect(page.getByText(/could not be reached, so these posts are sample data/)).toBeVisible()
})

test('Like toggles aria-pressed on a post card', async ({ page }) => {
  await mockNetwork(page, [listedPost])
  await page.goto('/')
  const like = page.getByRole('button', { name: 'Like post by viewer_one' })
  await expect(like).toHaveAttribute('aria-pressed', 'false')
  await like.click()
  await expect(like).toHaveAttribute('aria-pressed', 'true')
  await like.click()
  await expect(like).toHaveAttribute('aria-pressed', 'false')
})

test('the stories carousel scrolls by one story while focus stays on its button', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await mockNetwork(page, [listedPost])
  await page.goto('/')
  const carousel = page.getByRole('region', { name: 'Stories' })
  const list = carousel.getByRole('list')
  const scrollLeft = () => list.evaluate((element) => element.scrollLeft)
  const start = await scrollLeft()

  const next = carousel.getByRole('button', { name: 'Next story' })
  await next.click()
  await expect.poll(scrollLeft).toBeGreaterThan(start)
  await expect(next).toBeFocused()

  await carousel.getByRole('button', { name: 'Previous story' }).click()
  await expect.poll(scrollLeft).toBe(start)

  await list.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(scrollLeft).toBeGreaterThan(start)
})

test('an upload shows a busy pending card with a progress bar, then the confirmed post', async ({ page }) => {
  await mockNetwork(page, [listedPost])
  await mockFirebaseSignIn(page)
  let releaseUpload: () => void = () => undefined
  const uploadHeld = new Promise<void>((resolve) => {
    releaseUpload = resolve
  })
  await mockUploadPipeline(page, async (route) => {
    await uploadHeld
    await json(route, { secure_url: createdPost.mediaUrl })
  })
  await page.goto('/')
  await signIn(page)

  const form = await fillPost(page)
  await form.getByRole('button', { name: 'Post evidence' }).click()

  const pendingCard = page.locator('article[aria-busy="true"]')
  await expect(pendingCard).toHaveCount(1)
  await expect(pendingCard.getByRole('progressbar', { name: 'Upload progress' })).toBeVisible()
  await expect(pendingCard.getByText(createdPost.caption)).toBeVisible()

  releaseUpload()

  await expect(pendingCard).toHaveCount(0)
  const confirmed = page.getByRole('article', { name: USERNAME })
  await expect(confirmed).toHaveCount(1)
  await expect(confirmed.getByText(createdPost.caption)).toBeVisible()
  await expect(confirmed.getByRole('button', { name: `Like post by ${USERNAME}` })).toBeVisible()
  await expect(page.getByText('Post created.')).toBeVisible()
})

test('a failed upload keeps a failed card with Retry and Discard (D39), and Discard removes it', async ({ page }) => {
  await mockNetwork(page, [listedPost])
  await mockFirebaseSignIn(page)
  await mockUploadPipeline(page, (route) => json(route, { error: { message: 'rejected' } }, 500))
  await page.goto('/')
  await signIn(page)

  const form = await fillPost(page)
  await form.getByRole('button', { name: 'Post evidence' }).click()

  const failedCard = page.locator('article[data-status="failed"]')
  await expect(failedCard).toHaveCount(1)
  await expect(failedCard.getByRole('alert')).toHaveText(/image upload/i)
  await expect(page.locator('article[aria-busy="true"]')).toHaveCount(0)
  await expect(form.getByRole('alert')).toHaveCount(0)
  await expect(form.getByLabel('Caption')).toHaveValue(createdPost.caption)

  await failedCard.getByRole('button', { name: 'Discard post' }).click()
  await expect(failedCard).toHaveCount(0)
  await expect(page.getByRole('article')).toHaveCount(1)
})
