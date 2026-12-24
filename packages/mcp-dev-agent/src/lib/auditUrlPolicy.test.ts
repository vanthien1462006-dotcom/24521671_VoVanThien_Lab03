import { describe, expect, it } from 'vitest'
import { checkAuditUrl, parseAllowedOrigins } from './auditUrlPolicy.ts'

describe('checkAuditUrl', () => {
  it('allows loopback http with a port', () => {
    for (const url of ['http://127.0.0.1:5173/', 'http://localhost:4173/feed?x=1', 'http://LOCALHOST:3000']) {
      const result = checkAuditUrl(url, '')
      expect(result.ok, url).toBe(true)
    }
  })

  it('returns the normalised URL', () => {
    expect(checkAuditUrl('http://LOCALHOST:3000', '')).toEqual({ ok: true, url: 'http://localhost:3000/' })
  })

  it('rejects loopback http without a port, other http hosts and look-alike hosts', () => {
    for (const url of [
      'http://127.0.0.1/',
      'http://localhost/',
      'http://example.org:8080/',
      'http://127.0.0.1.nip.io:5173/',
      'http://localhost.evil.test:5173/',
      'http://[::1]:5173/',
      'http://0.0.0.0:5173/',
    ]) {
      expect(checkAuditUrl(url, '').ok, url).toBe(false)
    }
  })

  it('rejects file, javascript, data and other schemes', () => {
    for (const url of ['file:///etc/passwd', 'javascript:void(0)', 'data:text/html,<p>x</p>', 'ftp://127.0.0.1:21/', 'ws://127.0.0.1:5173/']) {
      expect(checkAuditUrl(url, '').ok, url).toBe(false)
    }
  })

  it('rejects credentials in the URL', () => {
    expect(checkAuditUrl('http://user:pass@127.0.0.1:5173/', '').ok).toBe(false)
    expect(checkAuditUrl('https://user@app.example.com/', 'https://app.example.com').ok).toBe(false)
  })

  it('allows an https URL only when its origin is in the allowlist', () => {
    const allowlist = 'https://app.example.com, https://preview.example.com:8443'
    expect(checkAuditUrl('https://app.example.com/feed', allowlist)).toEqual({ ok: true, url: 'https://app.example.com/feed' })
    expect(checkAuditUrl('https://preview.example.com:8443/', allowlist).ok).toBe(true)
    expect(checkAuditUrl('https://preview.example.com/', allowlist).ok).toBe(false)
    expect(checkAuditUrl('https://other.example.com/', allowlist).ok).toBe(false)
    expect(checkAuditUrl('https://app.example.com.evil.test/', allowlist).ok).toBe(false)
    expect(checkAuditUrl('https://app.example.com/', '').ok).toBe(false)
  })

  it('rejects text that is not a URL, with a reason', () => {
    const result = checkAuditUrl('not a url', '')
    expect(result).toEqual({ ok: false, reason: expect.stringMatching(/URL/) })
  })
})

describe('parseAllowedOrigins', () => {
  it('keeps only valid https origins and drops paths, blanks and http entries', () => {
    expect(parseAllowedOrigins(' https://a.example.com/path , ,http://b.example.com, nonsense, https://c.example.com:8443 ')).toEqual([
      'https://a.example.com',
      'https://c.example.com:8443',
    ])
    expect(parseAllowedOrigins(undefined)).toEqual([])
  })
})
