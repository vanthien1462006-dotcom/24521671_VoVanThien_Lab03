import { fileURLToPath } from 'node:url'
import { createMCPClient } from '@ai-sdk/mcp'
import { StdioMCPTransport } from '@ai-sdk/mcp/mcp-stdio'
import type { ToolSet } from 'ai'

export interface McpServerSpec {
  command: string
  args: string[]
  env?: Record<string, string>
}

export type AllowedServerName = 'playwright' | 'devtools' | 'audit'

const AUDIT_ENTRY = fileURLToPath(new URL('../src/stdio.ts', import.meta.url))

/**
 * The only MCP servers the agent may start. Browser servers run through `npx`
 * with an exact version, so a new release cannot change what runs. The agent
 * cannot add to this list at run time.
 */
export const ALLOWED_MCP_SERVERS: Readonly<Record<AllowedServerName, McpServerSpec>> = {
  playwright: { command: 'npx', args: ['-y', '@playwright/mcp@0.0.87'] },
  devtools: { command: 'npx', args: ['-y', 'chrome-devtools-mcp@1.16.0'] },
  audit: { command: process.execPath, args: [AUDIT_ENTRY] },
}

export class McpServerNotAllowedError extends Error {
  constructor(name: string) {
    super(`MCP server "${name}" is not on the allowlist`)
    this.name = 'McpServerNotAllowedError'
  }
}

/** The part of an MCP client that the agent needs. Tests supply a fake. */
export interface McpClientLike {
  tools: () => Promise<ToolSet>
  close: () => Promise<void>
}

export type CreateClient = (name: AllowedServerName, spec: McpServerSpec) => Promise<McpClientLike>

export interface WithMcpClientsOptions {
  servers: readonly AllowedServerName[]
  /** Directory the local audit server treats as its root. */
  rootDir: string
  /** Replaced in tests. The default starts the server as a child process over stdio. */
  createClient?: CreateClient
}

export const createStdioClient: CreateClient = async (_name, spec) => {
  const client = await createMCPClient({
    transport: new StdioMCPTransport({
      command: spec.command,
      args: spec.args,
      ...(spec.env === undefined ? {} : { env: spec.env }),
    }),
  })
  return { tools: async () => (await client.tools()) as ToolSet, close: () => client.close() }
}

function specFor(name: AllowedServerName, rootDir: string): McpServerSpec {
  const base = ALLOWED_MCP_SERVERS[name]
  return name === 'audit' ? { ...base, env: { AUDIT_ROOT_DIR: rootDir } } : base
}

function isAllowed(name: string): name is AllowedServerName {
  return Object.hasOwn(ALLOWED_MCP_SERVERS, name)
}

async function closeAll(clients: readonly McpClientLike[]): Promise<void> {
  // One failing close must not stop the others from closing.
  await Promise.allSettled(clients.map((client) => client.close()))
}

/**
 * Starts the requested allowlisted servers, hands their combined tools to `run`,
 * and closes every client when `run` ends, fails, or when a later server fails to start.
 * A tool name that two servers share is prefixed with its server name.
 */
export async function withMcpClients<T>(
  { servers, rootDir, createClient = createStdioClient }: WithMcpClientsOptions,
  run: (tools: ToolSet) => Promise<T>,
): Promise<T> {
  for (const name of servers) {
    if (!isAllowed(name)) {
      throw new McpServerNotAllowedError(String(name))
    }
  }

  const clients: McpClientLike[] = []
  try {
    const tools: ToolSet = {}
    for (const name of servers) {
      const client = await createClient(name, specFor(name, rootDir))
      clients.push(client)
      for (const [toolName, definition] of Object.entries(await client.tools())) {
        tools[Object.hasOwn(tools, toolName) ? `${name}_${toolName}` : toolName] = definition
      }
    }
    return await run(tools)
  } finally {
    await closeAll(clients)
  }
}
