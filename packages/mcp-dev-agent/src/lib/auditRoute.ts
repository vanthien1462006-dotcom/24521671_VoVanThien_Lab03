import { checkAuditUrl } from './auditUrlPolicy.ts'
import { findRouteViolations, parseAriaSnapshot } from './parseAriaSnapshot.ts'
import type { AuditWcagRouteResult, RouteViolationItem } from '../schemas.ts'

/** The part of a Playwright page the audit uses. Tests inject a fake. */
export interface AuditPage {
  goto(url: string, options: { timeout: number; waitUntil: 'load' }): Promise<unknown>
  url(): string
  locator(selector: string): { ariaSnapshot(options: { timeout: number }): Promise<string> }
}

/** The part of a Playwright browser the audit uses. */
export interface AuditBrowser {
  newPage(): Promise<AuditPage>
  close(): Promise<void>
}

export type LaunchBrowser = () => Promise<AuditBrowser>

/** A route audit failure with a message a model or a person can act on. */
export class RouteAuditError extends Error {
  override name = 'RouteAuditError'
}

/** Loaded only when a route is audited, so the other tools and the tests never start Playwright. */
export const launchChromium: LaunchBrowser = async () => {
  const { chromium } = await import('playwright')
  return chromium.launch({ headless: true })
}

function isTimeout(error: unknown): boolean {
  return error instanceof Error && error.name === 'TimeoutError'
}

/**
 * Opens one loopback or allowlisted URL, reads its accessibility tree and lists the violations.
 * The browser is always closed. Expected failures throw `RouteAuditError`.
 */
export async function auditRoute(
  input: { url: string; timeoutMs: number },
  allowedOrigins: string | undefined,
  launchBrowser: LaunchBrowser,
): Promise<AuditWcagRouteResult> {
  const allowed = checkAuditUrl(input.url, allowedOrigins)
  if (!allowed.ok) {
    throw new RouteAuditError(allowed.reason)
  }
  let browser: AuditBrowser
  try {
    browser = await launchBrowser()
  } catch {
    throw new RouteAuditError('The browser could not be started. Run `npx playwright install chromium`.')
  }
  try {
    const page = await browser.newPage()
    try {
      await page.goto(allowed.url, { timeout: input.timeoutMs, waitUntil: 'load' })
    } catch (error) {
      if (isTimeout(error)) {
        throw new RouteAuditError(`The page did not load within ${input.timeoutMs} ms`)
      }
      throw new RouteAuditError('The page could not be opened')
    }
    if (!checkAuditUrl(page.url(), allowedOrigins).ok) {
      throw new RouteAuditError('The page redirected to a URL that is not allowed')
    }
    let snapshot: string
    try {
      snapshot = await page.locator('body').ariaSnapshot({ timeout: input.timeoutMs })
    } catch {
      throw new RouteAuditError('The accessibility tree could not be read')
    }
    const violations: RouteViolationItem[] = findRouteViolations(parseAriaSnapshot(snapshot))
    return { url: allowed.url, violationCount: violations.length, violations }
  } finally {
    await browser.close()
  }
}
