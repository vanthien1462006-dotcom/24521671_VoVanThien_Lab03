import { request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { createAuditHttpApp } from './http.ts'

const closers: Array<() => Promise<void>> = []

async function start(): Promise<number> {
  const app = createAuditHttpApp({ rootDir: process.cwd() })
  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', () => resolve()))
  closers.push(() => new Promise<void>((resolve) => server.close(() => resolve())))
  return (server.address() as AddressInfo).port
}

interface Reply {
  status: number
  body: string
}

/** Uses node:http so the test controls the Host and Origin headers exactly. */
function post(port: number, headers: Record<string, string>): Promise<Reply> {
  const payload = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'http-test', version: '1.0.0' } },
  })
  return new Promise((resolve, reject) => {
    const req = request(
      {
        host: '127.0.0.1',
        port,
        path: '/mcp',
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
          'content-length': Buffer.byteLength(payload),
          ...headers,
        },
      },
      (res) => {
        let body = ''
        res.on('data', (chunk: Buffer) => {
          body += chunk.toString('utf8')
        })
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body }))
      },
    )
    req.on('error', reject)
    req.end(payload)
  })
}

afterEach(async () => {
  await Promise.all(closers.splice(0).map((close) => close()))
})

describe('loopback HTTP entry', () => {
  it('answers 403 for a foreign Origin', async () => {
    const port = await start()
    const reply = await post(port, { origin: 'https://evil.example' })
    expect(reply.status).toBe(403)
    expect(reply.body).not.toContain('mcp-audit-server')
  })

  it('answers 403 for a foreign Host header (DNS rebinding)', async () => {
    const port = await start()
    const reply = await post(port, { host: 'evil.example' })
    expect(reply.status).toBe(403)
  })

  it('lets a request without an Origin reach the protocol handler', async () => {
    const port = await start()
    const reply = await post(port, {})
    expect(reply.status).toBe(200)
    expect(reply.body).toContain('mcp-audit-server')
  })

  it('lets a local Origin through', async () => {
    const port = await start()
    const reply = await post(port, { origin: `http://localhost:${port}` })
    expect(reply.status).toBe(200)
  })

  it('does not serve anything but the MCP endpoint', async () => {
    const port = await start()
    const reply = await new Promise<number>((resolve, reject) => {
      request({ host: '127.0.0.1', port, path: '/', method: 'GET' }, (res) => {
        res.resume()
        res.on('end', () => resolve(res.statusCode ?? 0))
      })
        .on('error', reject)
        .end()
    })
    expect(reply).toBe(404)
  })
})
