#!/usr/bin/env node
import { createInterface } from 'node:readline/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { createMCPClient, ElicitationRequestSchema } from '@ai-sdk/mcp'
import type { ElicitResult } from '@ai-sdk/mcp'
import { StdioMCPTransport } from '@ai-sdk/mcp/mcp-stdio'
import { runQaAgent } from '@uits3t/mcp-audit-server'
import type { ApprovalDetails } from '@uits3t/mcp-audit-server'
import type { ToolSet } from 'ai'
import { createDevAgent } from './devAgent.ts'

const SERVER_ENTRY = fileURLToPath(new URL('../src/stdio.ts', import.meta.url))

export class CliConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CliConfigError'
  }
}

export interface DevAgentConfig {
  modelId: string
  apiKey: string
  rootDir: string
}

function readRequired(env: Record<string, string | undefined>, name: string): string {
  const value = env[name]?.trim()
  if (value === undefined || value === '') {
    // The message names the variable only, never a value.
    throw new CliConfigError(`Missing environment variable: ${name}`)
  }
  return value
}

/** The model id and the key come from the environment. Nothing is hard-coded. */
export function readDevAgentConfig(env: Record<string, string | undefined>, cwd: string): DevAgentConfig {
  return {
    modelId: readRequired(env, 'QA_AGENT_MODEL'),
    apiKey: readRequired(env, 'GOOGLE_GENERATIVE_AI_API_KEY'),
    rootDir: env.DEV_AGENT_ROOT_DIR?.trim() || cwd,
  }
}

export function parseDevAgentArgs(argv: readonly string[]): { prompt: string } {
  const flag = argv.find((arg) => arg.startsWith('--'))
  if (flag !== undefined) {
    throw new CliConfigError(`Unknown option: ${flag}`)
  }
  const prompt = argv.join(' ').trim()
  if (prompt === '') {
    throw new CliConfigError('Usage: node agent/cli.ts "what to check"')
  }
  return { prompt }
}

/**
 * The variables the tool server receives on top of the transport's safe defaults
 * (PATH, the user profile folders). The model key stays in this process.
 */
export function buildServerEnv(env: Record<string, string | undefined>, rootDir: string): Record<string, string> {
  const allowedOrigins = env.AUDIT_ALLOWED_ORIGINS?.trim()
  return { DEV_AGENT_ROOT_DIR: rootDir, ...(allowedOrigins ? { AUDIT_ALLOWED_ORIGINS: allowedOrigins } : {}) }
}

/** Only an explicit "yes" approves. Anything else declines, so nothing is written. */
export function elicitationAnswer(answer: string): ElicitResult {
  return answer.trim().toLowerCase() === 'yes' ? { action: 'accept', content: { approve: true } } : { action: 'decline' }
}

function describeProposal(details: ApprovalDetails): string {
  // The proposal is model output about untrusted content, so it is printed as plain text for a person to judge.
  return [`The agent wants to run: ${details.toolName}`, JSON.stringify(details.input, null, 2)].join('\n')
}

async function main(): Promise<void> {
  const config = readDevAgentConfig(process.env, process.cwd())
  const { prompt } = parseDevAgentArgs(process.argv.slice(2))
  const google = createGoogleGenerativeAI({ apiKey: config.apiKey })
  const terminal = createInterface({ input: process.stdin, output: process.stdout })
  const client = await createMCPClient({
    transport: new StdioMCPTransport({ command: process.execPath, args: [SERVER_ENTRY], env: buildServerEnv(process.env, config.rootDir) }),
    capabilities: { elicitation: {} },
  })

  try {
    // Second gate: the server shows the exact diff and writes only on an explicit yes.
    client.onElicitationRequest(ElicitationRequestSchema, async (request) => {
      console.log(request.params.message)
      return elicitationAnswer(await terminal.question('Write this diff? Type "yes" to approve, anything else denies: '))
    })
    const tools = (await client.tools()) as ToolSet
    const outcome = await runQaAgent({
      agent: createDevAgent({ model: google(config.modelId), tools }),
      prompt,
      // First gate: the agent's toolApproval stops before propose_a11y_patch runs.
      askUser: async (details) => {
        console.log(describeProposal(details))
        const answer = await terminal.question('Let the agent propose this change? Type "yes" to continue: ')
        return answer.trim().toLowerCase() === 'yes'
      },
    })
    console.log(outcome.text)
    const approved = outcome.decisions.filter((decision) => decision.approved).length
    console.log(`Decisions: ${approved} approved, ${outcome.decisions.length - approved} denied.`)
  } finally {
    terminal.close()
    await client.close()
  }
}

function isMain(): boolean {
  const entry = process.argv[1]
  return entry !== undefined && resolve(entry) === fileURLToPath(import.meta.url)
}

if (isMain()) {
  main().catch((error: unknown) => {
    // Never print the error object: provider errors can echo request details.
    console.error(error instanceof CliConfigError ? error.message : `The agent stopped: ${error instanceof Error ? error.name : 'unknown error'}`)
    process.exitCode = 1
  })
}
