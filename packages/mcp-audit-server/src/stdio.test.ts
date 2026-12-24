import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const packageDir = fileURLToPath(new URL('..', import.meta.url))

function runInitialize(): Promise<{ stdoutLines: string[]; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['src/stdio.ts'], { cwd: packageDir, stdio: ['pipe', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    let settled = false

    const finish = () => {
      if (settled) {
        return
      }
      settled = true
      clearTimeout(timer)
      child.kill()
      resolve({ stdoutLines: stdout.split('\n').filter((line) => line.trim() !== ''), stderr })
    }
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true
        child.kill()
        reject(new Error('The server did not answer initialize in time'))
      }
    }, 15000)

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8')
      if (stdout.includes('\n') && stdout.includes('"id":1')) {
        finish()
      }
    })
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8')
    })
    child.on('error', reject)

    child.stdin.write(
      `${JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'stdio-test', version: '1.0.0' } },
      })}\n`,
    )
  })
}

describe('stdio entry', () => {
  it('writes only JSON-RPC to stdout and the readiness banner to stderr', async () => {
    const { stdoutLines, stderr } = await runInitialize()

    expect(stdoutLines.length).toBeGreaterThanOrEqual(1)
    for (const line of stdoutLines) {
      const message: unknown = JSON.parse(line)
      expect(message).toMatchObject({ jsonrpc: '2.0' })
    }
    const response = JSON.parse(stdoutLines[0] ?? '{}') as { id?: number; result?: { serverInfo?: { name?: string } } }
    expect(response.id).toBe(1)
    expect(response.result?.serverInfo?.name).toBe('mcp-audit-server')

    expect(stderr).toMatch(/mcp-audit-server.*stdio/i)
  }, 20000)
})
