import { describe, expect, it, vi } from 'vitest'
// Imported by package name, as the PR reviewer (Bonus 3) imports it.
import { auditRoute, checkAuditUrl, parseAllowedOrigins, RouteAuditError, SERVER_INFO } from '@uits3t/mcp-dev-agent'
import type { AuditBrowser, AuditPage } from '@uits3t/mcp-dev-agent'

function fakeBrowser(snapshot: string, finalUrl?: string) {
  const close = vi.fn(() => Promise.resolve())
  let current = ''
  const page: AuditPage = {
    goto(url) {
      current = finalUrl ?? url
      return Promise.resolve(null)
    },
    url: () => current,
    locator: () => ({ ariaSnapshot: () => Promise.resolve(snapshot) }),
  }
  const browser: AuditBrowser = { newPage: () => Promise.resolve(page), close }
  return { browser, close }
}

describe('@uits3t/mcp-dev-agent entry', () => {
  it('keeps the server identity', () => {
    expect(SERVER_INFO.name).toBe('mcp-dev-agent')
  })

  it('exports the URL policy', () => {
    expect(parseAllowedOrigins('https://a.example, https://b.example')).toEqual(['https://a.example', 'https://b.example'])
    expect(checkAuditUrl('http://127.0.0.1:4173/', undefined)).toEqual({ ok: true, url: 'http://127.0.0.1:4173/' })
    expect(checkAuditUrl('https://evil.example/', undefined).ok).toBe(false)
  })

  it('exports the route audit, which reports violations and closes the browser', async () => {
    const { browser, close } = fakeBrowser('- button\n- heading "Feed" [level=1]')
    const result = await auditRoute({ url: 'http://127.0.0.1:4173/', timeoutMs: 1000 }, undefined, () => Promise.resolve(browser))
    expect(result.url).toBe('http://127.0.0.1:4173/')
    expect(result.violationCount).toBe(1)
    expect(result.violations[0]?.role).toBe('button')
    expect(close).toHaveBeenCalledTimes(1)
  })

  it('refuses a URL outside the policy with a RouteAuditError before starting a browser', async () => {
    const launch = vi.fn(() => Promise.resolve(fakeBrowser('').browser))
    await expect(auditRoute({ url: 'https://evil.example/', timeoutMs: 1000 }, undefined, launch)).rejects.toBeInstanceOf(
      RouteAuditError,
    )
    expect(launch).not.toHaveBeenCalled()
  })

  it('refuses a redirect to a URL outside the policy and still closes the browser', async () => {
    const { browser, close } = fakeBrowser('- main', 'https://evil.example/')
    await expect(
      auditRoute({ url: 'http://127.0.0.1:4173/', timeoutMs: 1000 }, undefined, () => Promise.resolve(browser)),
    ).rejects.toThrow('redirected')
    expect(close).toHaveBeenCalledTimes(1)
  })
})
