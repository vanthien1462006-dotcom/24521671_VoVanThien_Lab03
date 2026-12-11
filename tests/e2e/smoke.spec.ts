import { expect, test } from '@playwright/test'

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

  await page.goto('/')

  await expect(page).toHaveTitle('Lab 6 Evidence Feed')
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
  expect(consoleErrors).toEqual([])
})
