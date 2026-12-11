# mcp-audit-server

A Model Context Protocol (MCP) server that audits a project directory. It uses `@modelcontextprotocol/server` v2 and Zod. It is read-only: it reads text and never runs or imports the code it scans.

Today it exposes one tool, `check_env_leaks`. `audit_wcag_buttons` is planned for Sprint 3 and is not in the code yet.

## Requirements

Node.js 22.18 or newer. The entry points are TypeScript files that Node runs directly, so there is no build step. Run all commands from the repository root after `npm ci`.

## Start it

| Transport | Command | Notes |
| --- | --- | --- |
| stdio | `npm run start:stdio -w @uits3t/mcp-audit-server` | For a host that launches the server as a child process. stdout carries JSON-RPC only; the readiness banner goes to stderr. |
| Streamable HTTP | `npm run start:http -w @uits3t/mcp-audit-server` | Listens on `http://127.0.0.1:3333/mcp`. |

Environment variables (both optional):

- `AUDIT_ROOT_DIR`: the directory every tool path is resolved against. Default: the current working directory. An npm workspace script runs inside the package folder, so set this to the repository root to scan the whole repository.
- `AUDIT_HTTP_PORT`: the HTTP port. Default: 3333.

To try the stdio server with the MCP Inspector: `npx @modelcontextprotocol/inspector node packages/mcp-audit-server/src/stdio.ts`. The Inspector has not been run for this README; the automated tests below are what has been verified.

## Tool: `check_env_leaks`

Scans a directory for secret-looking values and for `.env` files that `.gitignore` does not cover. It skips `node_modules`, `.git`, `dist`, `coverage`, binary files, files over 1 MiB and symbolic links. Annotation: `readOnlyHint: true`.

Input:

```json
{ "dir": "." }
```

`dir` is relative to the server root. Paths outside the root are refused.

Output (`structuredContent`):

```json
{
  "clean": false,
  "filesScanned": 12,
  "findings": [{ "file": "src/config.ts", "line": 3, "rule": "aws-access-key", "maskedValue": "AKIA***" }]
}
```

Rules: `key-assignment`, `aws-access-key`, `private-key-block`, `cloudinary-url`, `heroku-url`, `unignored-env-file`. A finding never contains a full secret: `maskedValue` is at most four characters followed by `***`.

Results:

- **Findings present:** `isError: true`, a text summary, and `structuredContent` with the findings.
- **Clean:** no `isError`, and `structuredContent.clean` is `true`.
- **The scan cannot run** (missing directory, a path that is a file, a path outside the root, an unreadable file, more than 5000 files): `isError: true` and one plain text block. No stack trace, no absolute path. The connection stays usable for the next call.

## Transport guards

- **stdio:** only the SDK writes to stdout. The test starts the real process, sends `initialize`, and checks that every stdout line is JSON-RPC and that the banner is on stderr.
- **HTTP:** the app comes from `createMcpExpressApp` and binds `127.0.0.1` only. A request with a foreign `Origin` or a foreign `Host` gets 403. A request without an `Origin` (a normal MCP client) is served. Only `/mcp` exists.

## Tests

`npm test` from the repository root runs this package's tests with Vitest: the leak scanner, the path guard, the tool through an in-process MCP client, the recoverable error results, the real stdio process, and the HTTP guards.

## Limits

- The scanner is pattern-based and approximate. It misses secrets it has no rule for and can flag harmless text. The `.gitignore` check is a text approximation of Git's rules, not Git itself.
- Connecting a real MCP host or the Inspector is not covered by an automated test.
