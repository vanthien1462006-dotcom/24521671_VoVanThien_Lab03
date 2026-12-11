#!/usr/bin/env node
import { createInterface } from 'node:readline/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { applyPatchTool } from './applyEdits.ts'
import { withMcpClients } from './mcpClients.ts'
import type { AllowedServerName } from './mcpClients.ts'
import { createQaAgent } from './qaAgent.ts'
import { runQaAgent } from './runQaAgent.ts'
import type { ApprovalDetails } from './runQaAgent.ts'

export class CliConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CliConfigError'
  }
}

export interface CliConfig {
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
export function readCliConfig(env: Record<string, string | undefined>, cwd: string): CliConfig {
  return {
    modelId: readRequired(env, 'QA_AGENT_MODEL'),
    apiKey: readRequired(env, 'GOOGLE_GENERATIVE_AI_API_KEY'),
    rootDir: env.AUDIT_ROOT_DIR?.trim() || cwd,
  }
}

export interface CliArgs {
  prompt: string
  servers: AllowedServerName[]
}

export function parseCliArgs(argv: readonly string[]): CliArgs {
  const servers: AllowedServerName[] = ['audit']
  const words: string[] = []
  for (const arg of argv) {
    if (arg === '--playwright') {
      servers.push('playwright')
    } else if (arg === '--devtools') {
      servers.push('devtools')
    } else if (arg.startsWith('--')) {
      throw new CliConfigError(`Unknown option: ${arg}`)
    } else {
      words.push(arg)
    }
  }
  const prompt = words.join(' ').trim()
  if (prompt === '') {
    throw new CliConfigError('Usage: node agent/cli.ts [--playwright] [--devtools] "what to check"')
  }
  return { prompt, servers }
}

function describeProposal(details: ApprovalDetails): string {
  // The proposal is model output about untrusted content, so it is printed as plain text for a person to judge.
  return [`The agent wants to run: ${details.toolName}`, JSON.stringify(details.input, null, 2)].join('\n')
}

async function main(): Promise<void> {
  const config = readCliConfig(process.env, process.cwd())
  const args = parseCliArgs(process.argv.slice(2))
  const google = createGoogleGenerativeAI({ apiKey: config.apiKey })
  const terminal = createInterface({ input: process.stdin, output: process.stdout })

  try {
    const outcome = await withMcpClients({ servers: args.servers, rootDir: config.rootDir }, async (mcpTools) => {
      // Our own applyPatch comes last, so no MCP server can replace it with a tool of the same name.
      const agent = createQaAgent({
        model: google(config.modelId),
        tools: { ...mcpTools, applyPatch: applyPatchTool({ rootDir: config.rootDir }) },
      })
      return runQaAgent({
        agent,
        prompt: args.prompt,
        askUser: async (details) => {
          console.log(describeProposal(details))
          const answer = await terminal.question('Apply this change? Type "yes" to approve, anything else denies: ')
          return answer.trim().toLowerCase() === 'yes'
        },
      })
    })
    console.log(outcome.text)
    const approved = outcome.decisions.filter((decision) => decision.approved).length
    console.log(`Decisions: ${approved} approved, ${outcome.decisions.length - approved} denied.`)
  } finally {
    terminal.close()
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
