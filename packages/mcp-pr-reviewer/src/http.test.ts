import { request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { afterEach, describe, expect, it } from 'vitest'
import { createReviewerHttpApp } from './http.ts'
import { SERVER_INFO } from './index.ts'

const VERSION = '2025-11-25'

function testServer(): McpServer {
  const server = new McpServer(SERVER_INFO)
  server.registerTool(
    'ping',
    { description: 'Answers pong', inputSchema: z.object({}), annotations: { readOnlyHint: true } },
    () => ({ content: [{ type: 'text', text: 'pong' }] }),
  )
  return server
}

const closers: Array<() => Promise<void>> = []

afterEach(async () => {
  for (const close of closers.splice(0)) {
    await close()
  }
})

async function start(): Promise<number> {
  const server = createReviewerHttpApp(testServer).listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', () => resolve()))
  closers.push(() => new Promise<void>((resolve) => server.close(() => resolve())))
  return (server.address() as AddressInfo).port
}

interface Reply {
  status: number
  headers: Record<string, string | string[] | undefined>
  body: string
}

/** Uses node:http so the test controls the Host and Origin headers exactly. */
function send(port: number, method: string, headers: Record<string, string>, body?: unknown): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const req = request(
      {
        host: '127.0.0.1',
        port,
        path: '/mcp',
        method,
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
          host: `127.0.0.1:${port}`,
          ...headers,
        },
      },
      (res) => {
        let text = ''
        res.setEncoding('utf8')
        res.on('data', (chunk: string) => {
          text += chunk
        })
        res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: text }))
      },
    )
    req.on('error', reject)
    req.end(body === undefined ? undefined : JSON.stringify(body))
  })
}

/** The JSON-RPC message of a reply, whether it came as JSON or as one SSE event. */
function message(reply: Reply): { result?: Record<string, unknown>; error?: { code: number } } {
  const data = reply.body.split('\n').find((line) => line.startsWith('data:'))
  return JSON.parse(data === undefined ? reply.body : data.slice('data:'.length)) as {
    result?: Record<string, unknown>
    error?: { code: number }
  }
}

const initialize = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: { protocolVersion: VERSION, capabilities: {}, clientInfo: { name: 'http-test', version: '1.0.0' } },
}
const toolsList = { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }

describe('PR reviewer HTTP endpoint', () => {
  it('answers 405 to GET and DELETE: the endpoint is stateless', async () => {
    const port = await start()
    expect((await send(port, 'GET', {})).status).toBe(405)
    expect((await send(port, 'DELETE', {})).status).toBe(405)
  })

  it('answers 403 to a foreign Origin and to a foreign Host', async () => {
    const port = await start()
    expect((await send(port, 'POST', { origin: 'https://evil.example' }, initialize)).status).toBe(403)
    expect((await send(port, 'POST', { host: `evil.example:${port}` }, initialize)).status).toBe(403)
  })

  it('answers 400 to a protocol version the SDK does not support', async () => {
    const port = await start()
    const reply = await send(port, 'POST', { 'mcp-protocol-version': '1999-01-01' }, toolsList)
    expect(reply.status).toBe(400)
  })

  it('answers 400 when Mcp-Method does not match the JSON-RPC method', async () => {
    const port = await start()
    const reply = await send(port, 'POST', { 'mcp-protocol-version': VERSION, 'mcp-method': 'tools/call' }, toolsList)
    expect(reply.status).toBe(400)
  })

  it('accepts a matching Mcp-Method', async () => {
    const port = await start()
    const reply = await send(port, 'POST', { 'mcp-protocol-version': VERSION, 'mcp-method': 'tools/list' }, toolsList)
    expect(reply.status).toBe(200)
  })

  it('serves initialize and tools/list without a session header', async () => {
    const port = await start()
    const init = await send(port, 'POST', {}, initialize)
    expect(init.status).toBe(200)
    expect(init.headers['mcp-session-id']).toBeUndefined()
    expect(message(init).result?.serverInfo).toMatchObject({ name: 'mcp-pr-reviewer' })

    const list = await send(port, 'POST', { 'mcp-protocol-version': VERSION }, toolsList)
    expect(list.status).toBe(200)
    expect(message(list).result?.tools).toEqual([expect.objectContaining({ name: 'ping' })])
  })
})
