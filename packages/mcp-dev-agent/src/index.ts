/** Identity the dev agent server announces to MCP clients. */
export const SERVER_INFO = { name: 'mcp-dev-agent', version: '0.1.0' } as const

// Reused by the Bonus 3 PR reviewer. Importing this entry does not start Playwright.
export { auditRoute, launchChromium, RouteAuditError } from './lib/auditRoute.ts'
export type { AuditBrowser, AuditPage, LaunchBrowser } from './lib/auditRoute.ts'
export { checkAuditUrl, parseAllowedOrigins } from './lib/auditUrlPolicy.ts'
export type { AuditUrlCheck } from './lib/auditUrlPolicy.ts'
export type { AuditWcagRouteResult, RouteViolationItem } from './schemas.ts'
