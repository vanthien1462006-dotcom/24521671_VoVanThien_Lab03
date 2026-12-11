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

  await page.goto('/')

  await expect(page).toHaveTitle('Lab 6 Evidence Feed')
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
  expect(consoleErrors).toEqual([])
})
