/** Identity the server announces to MCP clients. */
export const SERVER_INFO = { name: 'mcp-audit-server', version: '0.1.0' } as const

// Shared code for other workspace packages (row L6H2-T17). Each name is re-exported unchanged.
export { scanText, maskSecret, findUnignoredEnvFiles } from './lib/scanEnvLeaks.ts'
export type { LeakFinding, LeakRule } from './lib/scanEnvLeaks.ts'
export { resolveInsideRoot, PathOutsideRootError } from './lib/resolveInsideRoot.ts'
export { runQaAgent } from '../agent/runQaAgent.ts'
export type { ApprovalDetails, Decision, RunQaAgentOptions, RunQaAgentOutcome } from '../agent/runQaAgent.ts'
