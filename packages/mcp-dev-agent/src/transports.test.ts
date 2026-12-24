import { spawn } from 'node:child_process'
import { request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { createDevAgentHttpApp } from './http.ts'

const packageDir = fileURLToPath(new URL('..', import.meta.url))
const INITIALIZE = JSON.stringify({
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'transport-test', version: '1.0.0' } },
})

function runStdioInitialize(): Promise<{ stdoutLines: string[]; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['src/stdio.ts'], { cwd: packageDir, stdio: ['pipe', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    let settled = false
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true
        child.kill()
        reject(new Error('The server did not answer initialize in time'))
      }
    }, 15000)
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8')
      if (!settled && stdout.includes('\n') && stdout.includes('"id":1')) {
        settled = true
        clearTimeout(timer)
        child.kill()
        resolve({ stdoutLines: stdout.split('\n').filter((line) => line.trim() !== ''), stderr })
      }
    })
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8')
    })
    child.on('error', reject)
    child.stdin.write(`${INITIALIZE}\n`)
  })
}

describe('stdio entry', () => {
  it('writes only JSON-RPC to stdout and the readiness banner to stderr', async () => {
    const { stdoutLines, stderr } = await runStdioInitialize()
    expect(stdoutLines.length).toBeGreaterThanOrEqual(1)
    for (const line of stdoutLines) {
      expect(JSON.parse(line)).toMatchObject({ jsonrpc: '2.0' })
    }
    const response = JSON.parse(stdoutLines[0] ?? '{}') as { id?: number; result?: { serverInfo?: { name?: string } } }
    expect(response.id).toBe(1)
    expect(response.result?.serverInfo?.name).toBe('mcp-dev-agent')
    expect(stderr).toMatch(/mcp-dev-agent.*stdio/i)
  }, 20000)
})

const closers: Array<() => Promise<void>> = []

async function start(): Promise<number> {
  const server = createDevAgentHttpApp({ rootDir: process.cwd(), allowedOrigins: '' }).listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', () => resolve()))
  closers.push(() => new Promise<void>((resolve) => server.close(() => resolve())))
  return (server.address() as AddressInfo).port
}

/** Uses node:http so the test controls the Host and Origin headers exactly. */
function post(port: number, headers: Record<string, string>): Promise<{ status: number; body: string }> {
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
          'content-length': Buffer.byteLength(INITIALIZE),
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
    req.end(INITIALIZE)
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
    expect(reply.body).not.toContain('mcp-dev-agent')
  })

  it('answers 403 for a foreign Host header (DNS rebinding)', async () => {
    const port = await start()
    expect((await post(port, { host: 'evil.example' })).status).toBe(403)
  })

  it('lets a request without an Origin, or with a local Origin, reach the protocol handler', async () => {
    const port = await start()
    const plain = await post(port, {})
    expect(plain.status).toBe(200)
    expect(plain.body).toContain('mcp-dev-agent')
    expect((await post(port, { origin: `http://localhost:${port}` })).status).toBe(200)
  })

  it('does not serve anything but the MCP endpoint', async () => {
    const port = await start()
    const status = await new Promise<number>((resolve, reject) => {
      request({ host: '127.0.0.1', port, path: '/', method: 'GET' }, (res) => {
        res.resume()
        res.on('end', () => resolve(res.statusCode ?? 0))
      })
        .on('error', reject)
        .end()
    })
    expect(status).toBe(404)
  })
})
