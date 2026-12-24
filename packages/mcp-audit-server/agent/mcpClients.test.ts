import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { tool } from 'ai'
import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod/v4'
import {
  ALLOWED_MCP_SERVERS,
  McpServerNotAllowedError,
  withMcpClients,
} from './mcpClients.ts'
import type { McpClientLike, McpServerSpec } from './mcpClients.ts'

const noopTool = () => tool({ description: 'x', inputSchema: z.object({}), execute: async () => 'ok' })

function fakeFactory(toolNamesByServer: Record<string, string[]>, failOn?: string) {
  const started: string[] = []
  const closed: string[] = []
  const specs: McpServerSpec[] = []
  const factory = vi.fn(async (name: string, spec: McpServerSpec): Promise<McpClientLike> => {
    if (name === failOn) {
      throw new Error('could not start')
    }
    started.push(name)
    specs.push(spec)
    return {
      tools: async () => Object.fromEntries((toolNamesByServer[name] ?? []).map((toolName) => [toolName, noopTool()])),
      close: async () => {
        closed.push(name)
      },
    }
  })
  return { factory, started, closed, specs }
}

describe('ALLOWED_MCP_SERVERS', () => {
  it('pins the browser servers to exact versions and names the local audit server', () => {
    expect(ALLOWED_MCP_SERVERS.playwright.args).toContain('@playwright/mcp@0.0.87')
    expect(ALLOWED_MCP_SERVERS.devtools.args).toContain('chrome-devtools-mcp@1.16.0')
    expect(Object.keys(ALLOWED_MCP_SERVERS).sort()).toEqual(['audit', 'devtools', 'playwright'])
  })

  it('never uses a floating version such as latest or an unpinned package', () => {
    for (const spec of [ALLOWED_MCP_SERVERS.playwright, ALLOWED_MCP_SERVERS.devtools]) {
      const packageArg = spec.args.find((arg) => arg.includes('mcp'))
      expect(packageArg).toMatch(/@\d+\.\d+\.\d+$/)
      expect(spec.args.join(' ')).not.toMatch(/latest|@next/)
    }
  })
})

describe('withMcpClients', () => {
  it('starts only the requested allowlisted servers and merges their tools', async () => {
    const { factory, started } = fakeFactory({ playwright: ['browser_snapshot'], audit: ['check_env_leaks'] })
    const seen: string[] = []

    await withMcpClients({ servers: ['playwright', 'audit'], rootDir: '/proj', createClient: factory }, async (tools) => {
      seen.push(...Object.keys(tools))
    })

    expect(started).toEqual(['playwright', 'audit'])
    expect(seen.sort()).toEqual(['browser_snapshot', 'check_env_leaks'])
  })

  it('refuses a server name that is not on the allowlist and starts nothing', async () => {
    const { factory, started } = fakeFactory({})
    await expect(
      withMcpClients({ servers: ['playwright', 'evil-server' as never], rootDir: '/proj', createClient: factory }, async () => undefined),
    ).rejects.toBeInstanceOf(McpServerNotAllowedError)
    expect(started).toEqual([])
    expect(factory).not.toHaveBeenCalled()
  })

  it('closes every client when the run ends normally', async () => {
    const { factory, closed } = fakeFactory({ playwright: ['a'], devtools: ['b'] })
    await withMcpClients({ servers: ['playwright', 'devtools'], rootDir: '/proj', createClient: factory }, async () => undefined)
    expect(closed.sort()).toEqual(['devtools', 'playwright'])
  })

  it('closes every client when the run throws, and rethrows the error', async () => {
    const { factory, closed } = fakeFactory({ playwright: ['a'], devtools: ['b'] })
    await expect(
      withMcpClients({ servers: ['playwright', 'devtools'], rootDir: '/proj', createClient: factory }, async () => {
        throw new Error('run failed')
      }),
    ).rejects.toThrow('run failed')
    expect(closed.sort()).toEqual(['devtools', 'playwright'])
  })

  it('closes the clients that already started when a later one fails to start', async () => {
    const { factory, closed } = fakeFactory({ playwright: ['a'] }, 'devtools')
    await expect(
      withMcpClients({ servers: ['playwright', 'devtools'], rootDir: '/proj', createClient: factory }, async () => undefined),
    ).rejects.toThrow('could not start')
    expect(closed).toEqual(['playwright'])
  })

  it('still closes the other clients when one close() fails', async () => {
    const closed: string[] = []
    const factory = vi.fn(async (name: string): Promise<McpClientLike> => ({
      tools: async () => ({}),
      close: async () => {
        if (name === 'playwright') {
          throw new Error('close failed')
        }
        closed.push(name)
      },
    }))
    await withMcpClients({ servers: ['playwright', 'devtools'], rootDir: '/proj', createClient: factory }, async () => undefined)
    expect(closed).toEqual(['devtools'])
  })

  it('prefixes a tool name with its server name when two servers expose the same name', async () => {
    const { factory } = fakeFactory({ playwright: ['take_screenshot'], devtools: ['take_screenshot'] })
    let names: string[] = []
    await withMcpClients({ servers: ['playwright', 'devtools'], rootDir: '/proj', createClient: factory }, async (tools) => {
      names = Object.keys(tools).sort()
    })
    expect(names).toEqual(['devtools_take_screenshot', 'take_screenshot'])
  })

  it('passes the audit root to the local audit server and never a secret', async () => {
    const { factory, specs } = fakeFactory({ audit: [] })
    await withMcpClients({ servers: ['audit'], rootDir: '/proj', createClient: factory }, async () => undefined)
    expect(specs[0]?.env).toEqual({ AUDIT_ROOT_DIR: '/proj' })
  })
})

describe('withMcpClients with the real local audit server', () => {
  it('starts it over stdio, exposes both audit tools to the agent, and runs one', async () => {
    const root = await mkdtemp(join(tmpdir(), 'mcp-clients-real-'))
    try {
      await writeFile(join(root, 'a.ts'), 'export const a = 1\n')
      const outcome = await withMcpClients({ servers: ['audit'], rootDir: root }, async (tools) => {
        const leakTool = tools.check_env_leaks
        const execute = leakTool?.execute
        if (!execute) {
          throw new Error('check_env_leaks was not exposed')
        }
        const result = await execute({ dir: '.' }, { toolCallId: 't', messages: [] } as never)
        return { names: Object.keys(tools), result }
      })
      expect(outcome.names.sort()).toEqual(['audit_wcag_buttons', 'check_env_leaks'])
      expect(JSON.stringify(outcome.result)).toContain('"clean":true')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  }, 30000)
})
