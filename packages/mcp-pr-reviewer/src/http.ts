import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createMcpExpressApp } from '@modelcontextprotocol/express'
import { toNodeHandler } from '@modelcontextprotocol/node'
import { createMcpHandler } from '@modelcontextprotocol/server'
import type { McpServer } from '@modelcontextprotocol/server'
import type { Express, NextFunction, Request, Response } from 'express'
import { SERVER_INFO } from './index.ts'
import { createPrReviewerServer } from './server.ts'

const LOOPBACK_HOST = '127.0.0.1'
const DEFAULT_PORT = 3335
/** The code the SDK's modern path uses for a header that disagrees with the body. */
const HEADER_MISMATCH = -32020

/** The JSON-RPC method of a single parsed request, if it has one. */
function methodOf(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null || Array.isArray(body) || !('method' in body)) {
    return undefined
  }
  return typeof body.method === 'string' ? body.method : undefined
}

function idOf(body: unknown): string | number | null {
  if (typeof body === 'object' && body !== null && 'id' in body && (typeof body.id === 'string' || typeof body.id === 'number')) {
    return body.id
  }
  return null
}

/**
 * The one check the installed SDK (2.5.0) does not make for 2025-era requests: when the
 * client sends `Mcp-Method`, it must name the JSON-RPC method of the body. Checked by
 * http.test.ts; the other rules (405, 403, protocol version, no session) come from the SDK.
 */
function requireMatchingMethodHeader(req: Request, res: Response, next: NextFunction): void {
  const header = req.get('mcp-method')
  if (header !== undefined && req.method === 'POST' && header !== methodOf(req.body)) {
    res.status(400).json({
      jsonrpc: '2.0',
      id: idOf(req.body),
      error: { code: HEADER_MISMATCH, message: 'The Mcp-Method header does not match the JSON-RPC method' },
    })
    return
  }
  next()
}

/**
 * Stateless Streamable HTTP on `POST /mcp`. `createMcpExpressApp` validates Host and Origin
 * (403 for a foreign one); `createMcpHandler` serves each request with a fresh server and
 * answers GET and DELETE with 405.
 */
export function createReviewerHttpApp(createServer: () => McpServer): Express {
  const handler = createMcpHandler(createServer)
  const app = createMcpExpressApp({ host: LOOPBACK_HOST })
  const node = toNodeHandler(handler)
  app.all('/mcp', requireMatchingMethodHeader, (req, res) => void node(req, res, req.body))
  return app
}

function isMain(): boolean {
  const entry = process.argv[1]
  return entry !== undefined && resolve(entry) === fileURLToPath(import.meta.url)
}

if (isMain()) {
  const parsed = Number.parseInt(process.env.PR_REVIEWER_HTTP_PORT ?? '', 10)
  const port = Number.isInteger(parsed) && parsed > 0 && parsed < 65536 ? parsed : DEFAULT_PORT
  const cwd = process.env.PR_REVIEWER_REPO_DIR ?? process.cwd()
  createReviewerHttpApp(() => createPrReviewerServer({ cwd })).listen(port, LOOPBACK_HOST, () => {
    console.error(`${SERVER_INFO.name} ${SERVER_INFO.version} is listening on http://${LOOPBACK_HOST}:${port}/mcp`)
  })
}
