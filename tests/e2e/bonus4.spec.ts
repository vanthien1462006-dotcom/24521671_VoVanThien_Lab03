import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

// Bonus 4 hardening (13.7.1): target size, keyboard order without a trap, focus return, a visible
// focus outline and no running animation under reduced motion, in the light and the dark theme.
// All data is sample data; nothing leaves the machine.

const MIN_TARGET = 44
const MIN_OUTLINE = 2

/** Requests the page tried to send outside the preview server. None may leave the machine. */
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
  // Without the API the feed and the streak page show their labelled sample data.
  await page.route('**/api/**', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Unavailable' }) }),
  )
})

test.afterEach(() => {
  expect(outside).toEqual([])
})

interface Control {
  name: string
  width: number
  height: number
}

/** Every visible, focusable control inside the scope, with its rendered size. */
async function visibleControls(scope: Locator): Promise<Control[]> {
  return scope.evaluate((root) => {
    const selector = 'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])'
    return [...root.querySelectorAll<HTMLElement>(selector)]
      .filter((element) => {
        const style = getComputedStyle(element)
        const rect = element.getBoundingClientRect()
        // Visually hidden helpers (1 px, clipped) are not targets anyone can point at.
        return style.visibility !== 'hidden' && style.display !== 'none' && rect.width > 1 && rect.height > 1
      })
      .map((element) => {
        const rect = element.getBoundingClientRect()
        const label = element.getAttribute('aria-label') ?? element.textContent?.trim() ?? ''
        return {
          name: `${element.tagName.toLowerCase()} "${label.slice(0, 40)}"`,
          width: Math.round(rect.width * 100) / 100,
          height: Math.round(rect.height * 100) / 100,
        }
      })
  })
}

interface FocusStop {
  id: string
  outlineWidth: number
  outlineStyle: string
}

/** Describes the focused element, or "outside" when focus left the document. */
async function focusStop(page: Page): Promise<FocusStop> {
  return page.evaluate(() => {
    const element = document.activeElement
    if (!(element instanceof HTMLElement) || element === document.body) {
      return { id: 'outside', outlineWidth: 0, outlineStyle: 'none' }
    }
    const path: string[] = []
    for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) {
      const parent: Element | null = node.parentElement
      const index = parent ? [...parent.children].indexOf(node) : 0
      path.unshift(`${node.tagName.toLowerCase()}:${index}`)
    }
    const style = getComputedStyle(element)
    return { id: path.join('>'), outlineWidth: Number.parseFloat(style.outlineWidth), outlineStyle: style.outlineStyle }
  })
}

/**
 * Presses the key until focus comes back to where it started, and returns the stops in order.
 * Fails when focus stays on one element (a trap) or never comes back.
 */
async function walk(page: Page, key: 'Tab' | 'Shift+Tab', limit: number): Promise<FocusStop[]> {
  const stops: FocusStop[] = []
  for (let press = 0; press < limit; press += 1) {
    await page.keyboard.press(key)
    const stop = await focusStop(page)
    const previous = stops.at(-1)
    expect(stop.id === previous?.id && stop.id !== 'outside', `${key} stayed on ${stop.id}`).toBe(false)
    stops.push(stop)
    if (stops.length > 1 && stop.id === stops[0]?.id) {
      return stops
    }
  }
  throw new Error(`${key} did not cycle back within ${limit} presses`)
}

/** Enabled, visible controls in the scope, as the same DOM paths `focusStop` reports. Each must be a Tab stop. */
async function tabbableIds(scope: Locator): Promise<string[]> {
  return scope.evaluate((root) => {
    const selector = 'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])'
    return [...root.querySelectorAll<HTMLElement>(selector)]
      .filter((element) => {
        const rect = element.getBoundingClientRect()
        return !element.matches(':disabled') && element.tabIndex >= 0 && rect.width > 0 && rect.height > 0
      })
      .map((element) => {
        const path: string[] = []
        for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) {
          const parent: Element | null = node.parentElement
          const index = parent ? [...parent.children].indexOf(node) : 0
          path.unshift(`${node.tagName.toLowerCase()}:${index}`)
        }
        return `${path.join('>')} ${element.outerHTML.slice(0, 80)}`
      })
  })
}

async function checkKeyboard(page: Page, scope: Locator) {
  const count = (await visibleControls(scope)).length
  const tabbable = await tabbableIds(scope)
  const limit = count + 6
  const forward = await walk(page, 'Tab', limit)
  const backward = await walk(page, 'Shift+Tab', limit)

  for (const stop of [...forward, ...backward]) {
    if (stop.id === 'outside') {
      continue
    }
    expect(stop.outlineStyle, `${stop.id} outline style`).not.toBe('none')
    expect(stop.outlineWidth, `${stop.id} outline width`).toBeGreaterThanOrEqual(MIN_OUTLINE)
  }
  // Shift+Tab visits the same elements as Tab.
  const inside = (stops: FocusStop[]) => new Set(stops.map((stop) => stop.id).filter((id) => id !== 'outside'))
  expect([...inside(backward)].sort()).toEqual([...inside(forward)].sort())
  const reached = inside(forward)
  expect(tabbable.filter((entry) => !reached.has(entry.split(' ')[0] ?? '')), 'controls Tab never reached').toEqual([])
}

async function checkTargets(scope: Locator) {
  const controls = await visibleControls(scope)
  expect(controls.length).toBeGreaterThan(0)
  const small = controls.filter((control) => control.width < MIN_TARGET || control.height < MIN_TARGET)
  expect(small, 'controls smaller than 44 by 44').toEqual([])
}

async function expectNoRunningAnimation(page: Page) {
  const running = await page.evaluate(() =>
    document
      .getAnimations()
      .filter((animation) => animation.playState === 'running')
      .map((animation) => (animation instanceof CSSAnimation ? animation.animationName : animation.id)),
  )
  expect(running).toEqual([])
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    })

    test('the theme tokens follow the colour scheme', async ({ page }) => {
      await page.goto('/')
      const scheme = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)
      expect(scheme).toBe(colorScheme)
    })

    test('feed: 44 by 44 targets, keyboard cycle, visible focus, no running animation', async ({ page }) => {
      await page.goto('/')
      await expect(page.getByRole('region', { name: 'AI summary' })).toBeVisible()
      await checkTargets(page.locator('body'))
      await checkKeyboard(page, page.locator('body'))
      await expectNoRunningAnimation(page)
    })

    test('streak: 44 by 44 targets, keyboard cycle, visible focus, no running animation', async ({ page }) => {
      await page.goto('/#streak')
      await expect(page.getByRole('region', { name: 'Man Dan FC losing streak' })).toBeVisible()
      await checkTargets(page.locator('body'))
      await checkKeyboard(page, page.locator('body'))
      await expectNoRunningAnimation(page)
    })

    test('auth dialog: 44 by 44 targets, keyboard cycle, Escape returns focus to the opener', async ({ page }) => {
      await page.goto('/')
      const opener = page.getByRole('button', { name: 'Sign in' })
      await opener.focus()
      await page.keyboard.press('Enter')
      const dialog = page.getByRole('dialog', { name: 'Sign in' })
      await expect(dialog).toBeVisible()

      await checkTargets(dialog)
      await checkKeyboard(page, dialog)
      await expectNoRunningAnimation(page)

      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await expect(opener).toBeFocused()
    })

    test('the sample AI stream keeps focus, ends with an announcement and leaves no animation', async ({ page }) => {
      await page.goto('/')
      const panel = page.getByRole('region', { name: 'AI summary' })
      await expect(panel.getByText('Sample AI text, not real model output')).toBeVisible()
      const start = panel.getByRole('button', { name: 'Start sample summary' })
      await start.focus()
      await page.keyboard.press('Enter')
      await expect(start).toBeFocused()
      await expect(panel.getByRole('status')).toContainText('This is a sample summary', { timeout: 15_000 })
      await expect(panel.getByTestId('ai-summary-text')).toHaveAttribute('aria-busy', 'false')
      await expectNoRunningAnimation(page)
    })
  })
}
