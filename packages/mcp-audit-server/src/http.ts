import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createMcpExpressApp } from '@modelcontextprotocol/express'
import { toNodeHandler } from '@modelcontextprotocol/node'
import { createMcpHandler } from '@modelcontextprotocol/server'
import type { Express } from 'express'
import { SERVER_INFO } from './index.ts'
import { createAuditServer } from './server.ts'
import type { AuditServerOptions } from './server.ts'

const LOOPBACK_HOST = '127.0.0.1'
const DEFAULT_PORT = 3333

/**
 * The Express app for Streamable HTTP. `createMcpExpressApp` validates the Host
 * and Origin headers, so a page on another origin, or a DNS-rebinding name, gets 403.
 * A request without an Origin (a normal MCP client) passes.
 */
export function createAuditHttpApp(options: AuditServerOptions): Express {
  const handler = createMcpHandler(() => createAuditServer(options))
  const app = createMcpExpressApp({ host: LOOPBACK_HOST })
  const node = toNodeHandler(handler)
  app.all('/mcp', (req, res) => void node(req, res, req.body))
  return app
}

function isMain(): boolean {
  const entry = process.argv[1]
  return entry !== undefined && resolve(entry) === fileURLToPath(import.meta.url)
}

if (isMain()) {
  const rootDir = process.env.AUDIT_ROOT_DIR ?? process.cwd()
  const parsed = Number.parseInt(process.env.AUDIT_HTTP_PORT ?? '', 10)
  const port = Number.isInteger(parsed) && parsed > 0 && parsed < 65536 ? parsed : DEFAULT_PORT
  // Bound to the loopback interface only: the server is not reachable from other machines.
  createAuditHttpApp({ rootDir }).listen(port, LOOPBACK_HOST, () => {
    console.error(`${SERVER_INFO.name} ${SERVER_INFO.version} is listening on http://${LOOPBACK_HOST}:${port}/mcp (root: ${rootDir})`)
  })
}
