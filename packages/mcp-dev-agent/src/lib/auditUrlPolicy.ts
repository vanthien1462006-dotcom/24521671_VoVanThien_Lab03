/** Decides which URLs `audit_wcag_route` may open (TASK_DECOMPOSITION.md 11.2, rules 22.3). */

export type AuditUrlCheck = { ok: true; url: string } | { ok: false; reason: string }

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost'])

/** Reads a comma-separated list such as `AUDIT_ALLOWED_ORIGINS` and keeps valid `https:` origins. */
export function parseAllowedOrigins(list: string | undefined): string[] {
  const origins: string[] = []
  for (const entry of (list ?? '').split(',')) {
    const trimmed = entry.trim()
    if (trimmed === '' || !URL.canParse(trimmed)) {
      continue
    }
    const url = new URL(trimmed)
    if (url.protocol === 'https:' && url.username === '' && url.password === '') {
      origins.push(url.origin)
    }
  }
  return origins
}

/**
 * Allows `http://127.0.0.1:<port>/...`, `http://localhost:<port>/...`, and `https:` URLs whose
 * origin is in `allowedOrigins`. Everything else, including credentials in the URL, is refused.
 */
export function checkAuditUrl(input: string, allowedOrigins: string | undefined): AuditUrlCheck {
  if (!URL.canParse(input)) {
    return { ok: false, reason: 'The value is not a valid URL' }
  }
  const url = new URL(input)
  if (url.username !== '' || url.password !== '') {
    return { ok: false, reason: 'A URL with credentials is not allowed' }
  }
  if (url.protocol === 'http:') {
    if (!LOOPBACK_HOSTS.has(url.hostname)) {
      return { ok: false, reason: 'Plain http is allowed only for 127.0.0.1 and localhost' }
    }
    if (url.port === '') {
      return { ok: false, reason: 'A loopback URL must name its port, for example http://127.0.0.1:5173/' }
    }
    return { ok: true, url: url.href }
  }
  if (url.protocol === 'https:') {
    if (parseAllowedOrigins(allowedOrigins).includes(url.origin)) {
      return { ok: true, url: url.href }
    }
    return { ok: false, reason: 'This https origin is not listed in AUDIT_ALLOWED_ORIGINS' }
  }
  return { ok: false, reason: `The ${url.protocol} scheme is not allowed` }
}
