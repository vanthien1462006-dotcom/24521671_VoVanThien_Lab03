#!/usr/bin/env node
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { SERVER_INFO } from './index.ts'
import { createDevAgentServer } from './server.ts'

// stdout is the JSON-RPC channel and belongs to the SDK. Everything else goes to stderr.
const rootDir = process.env.DEV_AGENT_ROOT_DIR ?? process.cwd()

serveStdio(() => createDevAgentServer({ rootDir }))

console.error(`${SERVER_INFO.name} ${SERVER_INFO.version} is listening on stdio (root: ${rootDir})`)
