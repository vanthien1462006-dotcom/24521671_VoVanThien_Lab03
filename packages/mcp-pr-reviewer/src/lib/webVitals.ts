import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { checkAuditUrl } from '@uits3t/mcp-dev-agent'
import { SERVER_INFO } from '../index.ts'

/**
 * Tool names of chrome-devtools-mcp@1.16.0, printed from its real `tools/list` on 2026-12-24.
 * `new_page` answers with a page list whose selected line holds the page id; the other
 * tools require that `pageId`.
 */
export const DEVTOOLS_TOOLS = {
  newPage: 'new_page',
  startTrace: 'performance_start_trace',
  closePage: 'close_page',
} as const

/** Pinned and run through npx, never installed (TASK_DECOMPOSITION 9.3). */
export const DEVTOOLS_SERVER = {
  command: process.platform === 'win32' ? 'npx.cmd' : 'npx',
  args: ['-y', 'chrome-devtools-mcp@1.16.0', '--headless', '--isolated'],
} as const

export interface DevtoolsReply {
  text: string
  isError: boolean
}

/** The part of an MCP client the web vitals tool uses. Tests inject a fake. */
export interface DevtoolsClient {
  callTool(name: string, args: Record<string, unknown>): Promise<DevtoolsReply>
  close(): Promise<void>
}

export type ConnectDevtools = () => Promise<DevtoolsClient>

export interface WebVitals {
  url: string
  lcpMs: number | null
  cls: number | null
  inpMs: number | null
  /** Why INP is `null`; `null` when it was measured. */
  inpReason: string | null
}

/** A failure the model can act on. */
export class WebVitalsError extends Error {
  override name = 'WebVitalsError'
}

const NO_INTERACTION = 'The trace has no interaction, so INP was not measured.'

/** The id on the `[selected]` line of a `new_page` reply, for example `2: Title (url) [selected]`. */
export function parsePageId(text: string): number | null {
  const match = /^(\d+):.*\[selected\]\s*$/m.exec(text)
  return match ? Number.parseInt(match[1] ?? '', 10) : null
}

function toMs(value: string, unit: string): number {
  const number = Number.parseFloat(value)
  return unit === 's' ? number * 1000 : number
}

/** Reads the lab metrics of the first insight set of a performance trace summary. */
export function parseTraceMetrics(text: string): Omit<WebVitals, 'url'> {
  const start = text.indexOf('Metrics (lab / observed):')
  const rest = start === -1 ? '' : text.slice(start)
  const end = rest.search(/\nMetrics \(field|\n## /)
  const block = end === -1 ? rest : rest.slice(0, end)
  const timed = (name: string) => {
    const match = new RegExp(`^\\s*- ${name}: ([\\d.]+) (ms|s)\\b`, 'm').exec(block)
    return match ? toMs(match[1] ?? '', match[2] ?? 'ms') : null
  }
  const clsMatch = /^\s*- CLS: ([\d.]+)/m.exec(block)
  const inpMs = timed('INP')
  return {
    lcpMs: timed('LCP'),
    cls: clsMatch ? Number.parseFloat(clsMatch[1] ?? '') : null,
    inpMs,
    inpReason: inpMs === null ? NO_INTERACTION : null,
  }
}

function textOf(result: { content?: unknown }): string {
  const content = Array.isArray(result.content) ? (result.content as Array<{ type?: string; text?: string }>) : []
  return content.map((block) => (block.type === 'text' ? (block.text ?? '') : '')).join('\n')
}

/** Starts chrome-devtools-mcp over stdio. Its stderr is dropped so nothing reaches our stdout. */
export const connectChromeDevtools: ConnectDevtools = async () => {
  const transport = new StdioClientTransport({ command: DEVTOOLS_SERVER.command, args: [...DEVTOOLS_SERVER.args], stderr: 'ignore' })
  const client = new Client({ name: SERVER_INFO.name, version: SERVER_INFO.version })
  await client.connect(transport)
  return {
    async callTool(name, args) {
      const result = await client.callTool({ name, arguments: args })
      return { text: textOf(result), isError: result.isError === true }
    },
    close: () => client.close(),
  }
}

/**
 * Loads one loopback or allowlisted URL in DevTools with a reload trace and reads LCP and CLS.
 * A load trace has no user interaction, so INP is `null` with a reason. The client always closes.
 */
export async function getWebVitals(
  url: string,
  { connect, allowedOrigins }: { connect: ConnectDevtools; allowedOrigins: string | undefined },
): Promise<WebVitals> {
  const allowed = checkAuditUrl(url, allowedOrigins)
  if (!allowed.ok) {
    throw new WebVitalsError(allowed.reason)
  }
  let client: DevtoolsClient
  try {
    client = await connect()
  } catch {
    throw new WebVitalsError('Chrome DevTools MCP could not be started. Check that npx can run chrome-devtools-mcp@1.16.0.')
  }
  try {
    const page = await client.callTool(DEVTOOLS_TOOLS.newPage, { url: allowed.url })
    const pageId = page.isError ? null : parsePageId(page.text)
    if (pageId === null) {
      throw new WebVitalsError('DevTools could not open the page')
    }
    const trace = await client.callTool(DEVTOOLS_TOOLS.startTrace, { pageId, reload: true, autoStop: true })
    await client.callTool(DEVTOOLS_TOOLS.closePage, { pageId })
    if (trace.isError) {
      throw new WebVitalsError('The performance trace failed')
    }
    return { url: allowed.url, ...parseTraceMetrics(trace.text) }
  } finally {
    await client.close()
  }
}
