#!/usr/bin/env node
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { SERVER_INFO } from './index.ts'
import { createAuditServer } from './server.ts'

// stdout is the JSON-RPC channel and belongs to the SDK. Everything else goes to stderr.
const rootDir = process.env.AUDIT_ROOT_DIR ?? process.cwd()

serveStdio(() => createAuditServer({ rootDir }))

console.error(`${SERVER_INFO.name} ${SERVER_INFO.version} is listening on stdio (root: ${rootDir})`)
