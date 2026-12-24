import { expect, test } from '@playwright/test'
import type { Page, Request, Route } from '@playwright/test'

// Bonus 1 flows (slide 36): offline queue, double submit and timeout retry. Every request is
// answered here: the API, Cloudinary and the Firebase Auth REST endpoints are mocked, so
// nothing leaves the machine. The queue uses the browser's real IndexedDB.

const CLOUD = 'e2e-placeholder'
const USERNAME = 'e2e_author'
const UID = 'e2e-uid-1'
const CAPTION = 'Evidence queued by the e2e run'
const image = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360"/></svg>'

const listedPost = {
  _id: 'post-1',
  authorUid: 'uid-other',
  username: 'viewer_one',
  caption: 'Caption written by viewer_one',
  mediaUrl: `https://res.cloudinary.com/${CLOUD}/image/upload/viewer_one.svg`,
  createdAt: '2026-12-11T09:30:00.000Z',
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

/** Fulfils a held route; the page may have cancelled the request meanwhile (reload or timeout). */
async function fulfilLate(route: Route, body: unknown, status = 200) {
  try {
    await json(route, body, status)
  } catch {
    // The request is gone; nothing to answer.
  }
}

function gate() {
  let open: () => void = () => undefined
  const opened = new Promise<void>((resolve) => {
    open = resolve
  })
  return { opened, open }
}

/** Requests the page tried to send outside the preview server and the mocks below. */
let outside: string[]

interface Pipeline {
  signRequests: Request[]
  createBodies: Array<{ caption: string; mediaUrl: string; clientRequestId?: string }>
}

/**
 * Mocks the feed, Firebase sign-in and the sign / upload / create pipeline. `holdSign` and
 * `holdCreate` decide per call whether a request waits on a gate before it is answered.
 */
async function mockAll(
  page: Page,
  options: { holdSign?: (call: number) => Promise<void> | undefined; holdCreate?: (call: number) => Promise<void> | undefined } = {},
): Promise<Pipeline> {
  outside = []
  const pipeline: Pipeline = { signRequests: [], createBodies: [] }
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
  const idToken = fakeIdToken()
  const user = { localId: UID, email: 'e2e@example.test', displayName: USERNAME, emailVerified: false }
  await page.route('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword**', (route) =>
    json(route, { kind: 'identitytoolkit#VerifyPasswordResponse', idToken, refreshToken: 'e2e-refresh', expiresIn: '3600', registered: true, ...user }),
  )
  await page.route('https://identitytoolkit.googleapis.com/v1/accounts:lookup**', (route) =>
    json(route, { kind: 'identitytoolkit#GetAccountInfoResponse', users: [{ ...user, passwordUpdatedAt: 1, createdAt: '1', lastLoginAt: '1' }] }),
  )
  await page.route('**/api/v2/media/sign', async (route) => {
    pipeline.signRequests.push(route.request())
    await options.holdSign?.(pipeline.signRequests.length)
    await fulfilLate(route, {
      uploadUrl: `https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`,
      apiKey: 'e2e-public-key',
      cloudName: CLOUD,
      timestamp: 1,
      folder: 'evidence-feed',
      signature: 'e2e-signature',
      expiresAt: 3601,
    })
  })
  await page.route(`https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`, (route) =>
    json(route, { secure_url: `https://res.cloudinary.com/${CLOUD}/image/upload/evidence/queued.png` }),
  )
  await page.route('**/api/v2/posts', async (route) => {
    if (route.request().method() !== 'POST') {
      return json(route, [listedPost])
    }
    const body = route.request().postDataJSON() as Pipeline['createBodies'][number]
    pipeline.createBodies.push(body)
    await options.holdCreate?.(pipeline.createBodies.length)
    // The API echoes the clientRequestId, as the real one does since L6B1-T03.
    await fulfilLate(
      route,
      {
        _id: 'post-created-1',
        authorUid: UID,
        username: USERNAME,
        caption: body.caption,
        mediaUrl: body.mediaUrl,
        createdAt: '2026-12-24T09:00:00.000Z',
        ...(body.clientRequestId === undefined ? {} : { clientRequestId: body.clientRequestId }),
      },
      201,
    )
  })
  return pipeline
}

async function signIn(page: Page) {
  await page.getByRole('button', { name: 'Sign in' }).click()
  const dialog = page.getByRole('dialog', { name: 'Sign in' })
  await dialog.getByLabel('Email').fill('e2e@example.test')
  await dialog.getByLabel('Password').fill('e2e-password-123')
  await dialog.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
}

async function fillPost(page: Page) {
  const form = page.getByRole('region', { name: 'Share evidence' })
  await form.getByLabel('Caption').fill(CAPTION)
  await form.getByLabel('Image').setInputFiles({
    name: 'evidence.png',
    mimeType: 'image/png',
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  })
  return form
}

function confirmedCard(page: Page) {
  return page.getByRole('article', { name: USERNAME }).filter({ has: page.getByRole('button', { name: `Like post by ${USERNAME}` }) })
}

test.afterEach(() => {
  expect(outside).toEqual([])
})

test('an offline submit is queued, survives a reload and is sent exactly once when online', async ({ page, context }) => {
  const signGate = gate()
  const pipeline = await mockAll(page, { holdSign: () => signGate.opened })
  await page.goto('/')
  await signIn(page)

  await context.setOffline(true)
  const form = await fillPost(page)
  await form.getByRole('button', { name: 'Post evidence' }).click()

  const queued = page.locator('article[data-status="queued"]')
  await expect(queued).toHaveCount(1)
  await expect(queued.getByText('Pending sync')).toBeVisible()
  await expect(queued.getByText(CAPTION)).toBeVisible()
  expect(pipeline.signRequests).toHaveLength(0)

  // Back online, but every sign request waits, so the item is still queued at the reload.
  await context.setOffline(false)
  await page.reload()
  await expect(page.locator('article[data-status="queued"]').getByText('Pending sync')).toBeVisible()

  signGate.open()
  await expect(confirmedCard(page)).toHaveCount(1)
  await expect(page.locator('article[data-status]')).toHaveCount(0)
  expect(pipeline.createBodies).toHaveLength(1)
  expect(pipeline.createBodies[0]?.clientRequestId).toMatch(/^[0-9a-f-]{36}$/)
  expect(pipeline.createBodies[0]?.caption).toBe(CAPTION)
})

test('a fast double click sends one sign request', async ({ page }) => {
  const signGate = gate()
  const pipeline = await mockAll(page, { holdSign: () => signGate.opened })
  await page.goto('/')
  await signIn(page)

  const form = await fillPost(page)
  const button = form.getByRole('button', { name: 'Post evidence' })
  await button.dblclick()
  await expect(button).toHaveAttribute('aria-disabled', 'true')
  // A person can still press an aria-disabled button; Playwright would wait for it, so force the click.
  await button.click({ force: true })
  await expect(page.locator('article[aria-busy="true"]')).toHaveCount(1)
  expect(pipeline.signRequests).toHaveLength(1)

  signGate.open()
  await expect(confirmedCard(page)).toHaveCount(1)
  expect(pipeline.signRequests).toHaveLength(1)
  expect(pipeline.createBodies).toHaveLength(1)
})

test('a create timeout shows Retry, and Retry sends the same clientRequestId', async ({ page }) => {
  // The create step times out after 10 s of real time.
  test.setTimeout(45_000)
  const held = gate()
  const pipeline = await mockAll(page, { holdCreate: (call) => (call === 1 ? held.opened : undefined) })
  await page.goto('/')
  await signIn(page)

  const form = await fillPost(page)
  await form.getByRole('button', { name: 'Post evidence' }).click()

  const failed = page.locator('article[data-status="failed"]')
  await expect(failed).toHaveCount(1, { timeout: 15_000 })
  await expect(failed.getByRole('alert')).toHaveText(/saving the post/i)

  await failed.getByRole('button', { name: 'Retry post' }).click()
  await expect(confirmedCard(page)).toHaveCount(1)
  await expect(page.locator('article[data-status]')).toHaveCount(0)
  held.open()

  expect(pipeline.createBodies).toHaveLength(2)
  const [first, second] = pipeline.createBodies
  expect(first?.clientRequestId).toMatch(/^[0-9a-f-]{36}$/)
  expect(second?.clientRequestId).toBe(first?.clientRequestId)
})
