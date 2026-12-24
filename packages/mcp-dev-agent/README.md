# mcp-dev-agent (Homework 2)

An MCP server with three tools for web developers, and a bounded agent that uses them. It reuses the secret scanner and the approval runner of [`mcp-audit-server`](../mcp-audit-server/README.md) through its package name.

## Tools

| Tool | Permission | Input | Output |
| --- | --- | --- | --- |
| `scan_env_secrets` | Read only (`readOnlyHint: true`) | `dir`, optional `includeEnvFiles` | `findingCount`, `findings` (`file`, `line`, `rule`, `maskedValue`), `unignoredEnvFiles` |
| `audit_wcag_route` | Read only | `url`, optional `timeoutMs` (1000 to 30000, default 10000) | `url`, `violationCount`, `violations` (`rule`, `role`, optional `name`, `message`) |
| `propose_a11y_patch` | Writes one file after a human accepts (`readOnlyHint: false`, `destructiveHint: false`) | `path`, `find`, `replace`, `reason` (1 to 200 characters) | `applied`, `path`, `diff` |

- **`scan_env_secrets`** runs the regular-expression rules of `mcp-audit-server` on every text file, and on TypeScript and JavaScript files also an AST rule (`ast-secret-literal`). The AST rule flags a string literal of at least 16 characters assigned to a variable, property or member whose name contains `key`, `secret`, `token` or `password`, unless it looks like a placeholder. The code is parsed, never run. Values are masked to four characters and `***`. `.env` files are read only when `includeEnvFiles` is true; `node_modules`, `.git`, `dist`, `coverage` and symbolic links are skipped.
- **`audit_wcag_route`** opens the page in headless Chromium, reads `page.locator('body').ariaSnapshot()` and applies five rules: `button-without-name`, `link-without-name`, `image-without-name`, `heading-level-skip` and `multiple-h1`. It accepts `http://127.0.0.1:<port>/...`, `http://localhost:<port>/...`, and `https:` URLs whose origin is listed in `AUDIT_ALLOWED_ORIGINS` (comma-separated). URLs with credentials, other schemes and pages that redirect elsewhere are refused. The browser is closed in a `finally` block, also after a timeout.
- **`propose_a11y_patch`** replaces one exact occurrence of `find` (plain text). Zero or several matches are an error.

Results follow decision D12: findings or violations come back with `isError: true` and the structured detail; a clean result has no `isError`; a tool that cannot run returns `isError: true` with a message only.

## Consent flow for a patch

1. The model calls `propose_a11y_patch`. The agent marks that tool `toolApproval: 'user-approval'`, so the call stops and the CLI shows the proposed input. Only "yes" lets it continue.
2. The server checks the path (inside the root, not `.env*`, not in `node_modules` or `.git`, a regular file) and builds the unified diff.
3. If the client did not declare the `elicitation` capability, the tool returns `isError: true` and writes nothing.
4. Otherwise it returns an `input_required` result with a form that holds the exact diff and the reason (MCP protocol 2026-07-28; on a 2025 connection the SDK sends a normal elicitation request instead). The CLI prints the diff and accepts only "yes".
5. On the retried call the server rebuilds the diff and compares its SHA-256 hash with the one sent along with the form. If the file changed while the human decided, nothing is written. It writes only on accept with `approve: true`; decline, cancel or `approve: false` return `applied: false`.

`ctx.mcpReq.elicitInput` is not used: in the installed `@modelcontextprotocol/server` 2.5 it is deprecated and throws on a 2026-07-28 request. The client's capabilities are read from the request envelope (`CLIENT_CAPABILITIES_META_KEY`) and, on a 2025 connection, from `initialize`.

## Transports

- **stdio:** `npm run start:stdio -w packages/mcp-dev-agent`. stdout carries only JSON-RPC; the readiness line goes to stderr.
- **Streamable HTTP:** `npm run start:http -w packages/mcp-dev-agent` listens on `http://127.0.0.1:3334/mcp` (port from `DEV_AGENT_HTTP_PORT`). It binds the loopback interface and answers 403 to a foreign `Origin` or `Host` header. A request without `Origin` passes.
- The root directory is `DEV_AGENT_ROOT_DIR`, or the current directory.

## Agent

```sh
QA_AGENT_MODEL=<model id> GOOGLE_GENERATIVE_AI_API_KEY=<key> node packages/mcp-dev-agent/agent/cli.ts "audit http://127.0.0.1:5173/ and fix what you can"
```

The CLI starts the stdio server as a child process with only `DEV_AGENT_ROOT_DIR`, `AUDIT_ALLOWED_ORIGINS` and the transport's default variables, so the model key stays in the CLI process. The loop stops after 15 steps (`isStepCount(15)`), and the approval runner from `mcp-audit-server` asks a person before every patch.

## Tests

- `src/**/*.test.ts`: schemas, the scanners, the ARIA parser, the URL policy, the diff builder, all three tools through an MCP client (with a fake browser), and both transports.
- `src/stdioElicitation.test.ts`: the real stdio entry with the `@ai-sdk/mcp` client the agent uses; accept writes once, decline writes nothing.
- `agent/devAgent.test.ts`: a mock model shows the 15-step limit and that the patch tool does not run before approval.
- `tests/e2e/audit-route.spec.ts`: `audit_wcag_route` with real Chromium against a local page with planted defects, then a clean page.

## Not verified here

A session with a real model, an MCP host such as Claude Code listing the tools, the HTTP entry under a real host, and an audit of a deployed `https:` page. These are checked by the author by hand.
