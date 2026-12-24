import { expect, test } from '@playwright/test'

declare global {
  interface Window {
    __cspViolations?: string[]
  }
}

test('home page renders its title, one h1 and no console error', async ({ page }) => {
  const consoleErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text())
    }
  })
  page.on('pageerror', (error) => {
    consoleErrors.push(error.message)
  })

  // The feed asks the API for posts. Answer that one call so the test checks the page, not whether a server is running.
  await page.route('**/api/v2/posts', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  )

  // Record every CSP violation from the first script on, so a blocked resource fails the test (D33, D43).
  await page.addInitScript(() => {
    window.__cspViolations = []
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__cspViolations?.push(`${event.effectiveDirective} ${event.blockedURI}`)
    })
  })

  await page.goto('/')

  await expect(page).toHaveTitle('Lab 6 Evidence Feed')
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
  expect(consoleErrors).toEqual([])

  // The e2e server is the production build, so the CSP meta tag is present and nothing violated it.
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  expect(csp).toContain("script-src 'self'")
  expect(await page.evaluate(() => window.__cspViolations ?? null)).toEqual([])
})
