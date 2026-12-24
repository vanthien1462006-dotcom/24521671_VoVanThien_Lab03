import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// Every match below is synthetic sample data for the Man Dan FC streak tracker.
const SCORES = { W: [2, 0], D: [1, 1], L: [0, 1] } as const

function season(results: string) {
  return [...results].map((result, index) => {
    const [goalsFor, goalsAgainst] = SCORES[result as keyof typeof SCORES]
    const matchday = index + 1
    return {
      _id: `e2e-match-${matchday}`,
      matchday,
      opponent: `Opponent ${matchday} (sample)`,
      result,
      goalsFor,
      goalsAgainst,
      playedAt: new Date(Date.UTC(2026, 7, matchday, 14)).toISOString(),
    }
  })
}

/** Requests and sockets the page tried to open outside the preview server. None may leave the machine. */
let outside: string[]

test.beforeEach(async ({ page }) => {
  outside = []
  await page.route(
    (url) => url.hostname !== '127.0.0.1',
    (route) => {
      outside.push(route.request().url())
      return route.abort()
    },
  )
  await page.routeWebSocket(/.*/, (socket) => {
    outside.push(socket.url())
  })
})

test.afterEach(() => {
  expect(outside).toEqual([])
})

async function openWithMatches(page: Page, results: string) {
  await page.route('**/api/v2/matches', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(season(results).reverse()) }),
  )
  await page.goto('/#streak')
}

const counter = (page: Page) => page.getByRole('region', { name: 'Man Dan FC losing streak' }).locator('output')

for (const [results, expected] of [
  ['WWD', 'No losing streak: the last match was not a loss.'],
  ['WDL', '1 loss in a row'],
  ['WLLL', '3 losses in a row'],
  ['LLDLL', '2 losses in a row'],
  ['LLLD', 'No losing streak: the last match was not a loss.'],
] as const) {
  test(`results ${results} give "${expected}"`, async ({ page }) => {
    await openWithMatches(page, results)
    await expect(counter(page)).toHaveText(expected)
    await expect(counter(page)).toHaveAttribute('aria-live', 'polite')
  })
}

test('an empty season gives no streak and says no matches are recorded', async ({ page }) => {
  await openWithMatches(page, '')
  await expect(counter(page)).toHaveText('No losing streak: the last match was not a loss.')
  await expect(page.getByText('No matches recorded yet.')).toBeVisible()
})

test('the sample standings show the second-from-bottom badge as text, with the sample label', async ({ page }) => {
  await openWithMatches(page, 'WLLL')
  await expect(page.getByText('Sample data, not real match results.', { exact: false }).first()).toBeVisible()
  const teamRow = page.getByRole('row', { name: /Man Dan FC/ })
  await expect(teamRow.getByText('Second from bottom')).toBeVisible()
  await expect(teamRow).toHaveAttribute('aria-current', 'true')
})

test('without the API the labelled sample season is shown with a notice', async ({ page }) => {
  await page.route('**/api/v2/matches', (route) => route.fulfill({ status: 503, body: '' }))
  await page.goto('/#streak')
  await expect(page.getByText(/could not be loaded, so a sample season is shown/)).toBeVisible()
  await expect(counter(page)).toHaveText('3 losses in a row')
})

test('the main landmark exposes the streak dashboard structure', async ({ page }) => {
  await openWithMatches(page, 'WLLL')
  await expect(counter(page)).toHaveText('3 losses in a row')
  await expect(page.getByRole('main')).toMatchAriaSnapshot(`
    - main:
      - heading "Man Dan FC Streak Tracker" [level=1]
      - region "Streak tracker":
        - paragraph: Sample data, not real match results. Standings and fan reactions are always sample data.
        - region "Man Dan FC losing streak":
          - heading "Man Dan FC losing streak" [level=2]
          - status: 3 losses in a row
        - region "Standings":
          - paragraph: "Man Dan FC: Down 1 place since matchday 6"
          - table "Standings after matchday 7"
        - region "Recent results":
          - heading "Recent results" [level=2]
          - list:
            - listitem: "Matchday 4: Lost 0–1 to Opponent 4 (sample)"
            - listitem: "Matchday 3: Lost 0–1 to Opponent 3 (sample)"
            - listitem: "Matchday 2: Lost 0–1 to Opponent 2 (sample)"
            - listitem: "Matchday 1: Won 2–0 against Opponent 1 (sample)"
        - region "Fan reactions":
          - heading "Fan reactions" [level=2]
  `)
})
