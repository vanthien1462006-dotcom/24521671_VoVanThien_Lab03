import type { RequestHandler } from 'express'

/**
 * Bonus 4 (D33, no helmet): strict headers for a JSON API. The CSP allows nothing, because the
 * API serves no HTML, scripts or frames. HSTS asks for preload; submitting the domain to the
 * preload list is the domain owner's step.
 */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
}

/** Mounted first, so 404s, parse errors and error-handler answers carry the headers too. */
export function securityHeaders(): RequestHandler {
  return (_req, res, next) => {
    res.set(SECURITY_HEADERS)
    next()
  }
}
