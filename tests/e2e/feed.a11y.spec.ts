import { expect, test } from '@playwright/test'

const usernames = ['viewer_one', 'viewer_two']
const actions = ['Like', 'Verify', 'Share']

const posts = usernames.map((username, index) => ({
  _id: `post-${index + 1}`,
  authorUid: `uid-${index + 1}`,
  username,
  caption: `Caption written by ${username}`,
  mediaUrl: `https://res.cloudinary.com/e2e-placeholder/image/upload/${username}.svg`,
  createdAt: `2026-12-1${1 - index}T09:30:00.000Z`,
}))

const image = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360"/></svg>'

/** Requests and sockets the page tried to open outside the preview server. None may leave the machine. */
let outside: string[]

test.beforeEach(async ({ page }) => {
  outside = []
  // Routes added later win, so this catch-all only sees what nothing below answers.
  await page.route(
    (url) => url.hostname !== '127.0.0.1',
    (route) => {
      outside.push(route.request().url())
      return route.abort()
    },
  )
  // Never connected to a server: a socket here means realtime was built in.
  await page.routeWebSocket(/.*/, (socket) => {
    outside.push(socket.url())
  })
  await page.route('https://res.cloudinary.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/svg+xml', body: image }),
  )
  await page.route('**/api/v2/posts', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(posts) }),
  )

  await page.goto('/')
  await expect(page.getByRole('main').getByRole('article')).toHaveCount(posts.length)
})

test('the main landmark exposes the feed structure', async ({ page }) => {
  await expect(page.getByRole('main')).toMatchAriaSnapshot(`
    - main:
      - heading "Lab 6 Evidence Feed" [level=1]
      - region "Evidence feed":
        - region "Evidence feed":
          - heading "Evidence feed" [level=2]
          - list:
            - listitem:
              - article "viewer_one":
                - heading "viewer_one" [level=3]
                - img "Image attached by viewer_one"
                - paragraph: Caption written by viewer_one
                - button "Like post by viewer_one"
                - button "Verify post by viewer_one"
                - button "Share post by viewer_one"
            - listitem:
              - article "viewer_two":
                - heading "viewer_two" [level=3]
                - button "Like post by viewer_two"
                - button "Verify post by viewer_two"
                - button "Share post by viewer_two"
  `)
})

test('every Like, Verify and Share button has a name and a pressed state', async ({ page }) => {
  const buttons = page.getByRole('main').getByRole('article').getByRole('button')
  await expect(buttons).toHaveCount(posts.length * actions.length)

  for (const username of usernames) {
    for (const action of actions) {
      const button = page.getByRole('button', { name: `${action} post by ${username}`, exact: true })
      await expect(button).toHaveAttribute('aria-pressed', 'false')
      await button.click()
      await expect(button).toHaveAttribute('aria-pressed', 'true')
    }
  }
})

test('no div acts as a button, and nothing leaves the machine', async ({ page }) => {
  await expect(page.locator('div[role="button"]')).toHaveCount(0)
  expect(outside).toEqual([])
})
