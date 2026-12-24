# mcp-pr-reviewer (Bonus 3)

A read-only pull request reviewer. A stateless MCP server on `127.0.0.1` exposes three tools, Gemini decides which to call, and the workflow posts the result as a Markdown table. The reviewer cannot write files, push, merge or approve.

## Architecture in four steps

1. **Preview.** The workflow builds the web app of the head commit and serves it with `vite preview` on `127.0.0.1:4173` inside the runner (D31). There is no API, so the feed shows its labelled sample data.
2. **MCP server.** [`http.ts`](src/http.ts) serves `POST /mcp` on `127.0.0.1:3335` with `createMcpExpressApp` and `createMcpHandler`. Each request gets a fresh server; there is no session.
3. **Gemini bridge.** [`cli.ts`](src/cli.ts) connects to the server over Streamable HTTP, lists its tools and declares them to the Gemini Interactions API as functions ([`geminiBridge.ts`](src/lib/geminiBridge.ts), D29). For each function call it calls the MCP tool and returns a `function_result`, at most 15 rounds.
4. **Comment.** The executed tool calls become table rows and the model's text a quoted summary ([`reviewTable.ts`](src/lib/reviewTable.ts)). The CLI writes `review.md`; a separate job posts it with `gh pr comment`.

## Tools

All tools are `readOnlyHint: true`. Failures and violations are `isError: true` results (D12).

| Tool | Input | What it does |
| --- | --- | --- |
| `get_pr_changes` | `baseSha`, `headSha` (40 lowercase hex) | `git diff --name-status -z` and `--numstat -z` on `base...head` through `execFile` with an argument array, no shell. Status, paths and line counts; at most 300 files listed. |
| `audit_preview_route` | `url`, `timeoutMs?` | The Homework 2 route audit, imported from `@uits3t/mcp-dev-agent`: loopback or `AUDIT_ALLOWED_ORIGINS` only, `ariaSnapshot()`, browser always closed. |
| `get_web_vitals` | `url` | Starts `npx chrome-devtools-mcp@1.16.0 --headless --isolated` over stdio, opens the page, runs `performance_start_trace` with reload, reads LCP and CLS, closes the page and the client. A load trace has no interaction, so INP is `null` with a reason. |

The DevTools tool names (`new_page`, `performance_start_trace`, `close_page`) and the trace text format were read from the real `chrome-devtools-mcp@1.16.0` on 2026-12-24.

## Guardrails

- **HTTP.** Bound to `127.0.0.1`. A foreign `Origin` or `Host` gets 403, `GET` and `DELETE` get 405, an unsupported `MCP-Protocol-Version` gets 400 (all from the SDK). A `Mcp-Method` header that does not match the JSON-RPC method gets 400 (added here, the only check the SDK 2.5.0 does not make for 2025-era requests).
- **Tools offered to the model.** Only tools marked `readOnlyHint: true` with a snake_case name. A call to anything else is answered "This tool is not available." and never executed.
- **Loop.** At most 15 `interactions.create` rounds.
- **Model text is data.** Every cell and summary line is escaped: no table break, no `@` mention, no HTML, no heading. A summary that says "approved" stays quoted text. The body always ends with "Automated review. A human maintainer must approve before merge." The body is capped at 65,536 characters (D41).
- **Workflow ([`pr-review.yml`](../../.github/workflows/pr-review.yml)).** Triggered by `pull_request` only. Job `review` has `contents: read` and the Gemini secret, in the environment of one step. Job `comment` has `pull-requests: write`, no secret and no checkout. PRs from forks are skipped. `@modelcontextprotocol/sdk` never enters the lockfile (`npm run check:text`, C9).

## Setup for the author

1. Repository secret `GOOGLE_GENERATIVE_AI_API_KEY`; repository variable `PR_REVIEW_MODEL` (a Gemini model id that supports the Interactions API).
2. Branch protection on `main` (Settings, Branches): require a pull request, require one approving review, dismiss stale approvals, and do not allow bypassing the rules. A bot comment is not a review, so the reviewer can never count as the approval.
3. Push a branch and open a PR from this repository. A PR from a fork shows both jobs as skipped.

Run locally (Node 22.18 or newer), in two terminals:

```sh
node packages/mcp-pr-reviewer/src/http.ts
node --env-file=.env packages/mcp-pr-reviewer/src/cli.ts
```

## Deviations

- **D29.** The Interactions API's remote `mcp_server` tool needs a public URL, but this server binds `127.0.0.1`. The CLI is a client-side bridge instead: it declares the MCP tools as Gemini functions and calls the server itself.
- **D31.** "Preview container deployments" is a `vite preview` inside the runner, not a container or a preview host.

## Tests

`npm test` covers the HTTP rules, each tool with injected `execFile`, browser and DevTools fakes, the bridge with a fake `interactions.create`, and the formatter. `get_pr_changes` and `get_web_vitals` were also run once against the real git history and the real DevTools server.

## Not verified here

A run against Gemini (no key in this session), the workflow on GitHub (needs the secret, a pushed branch and a PR), and the branch protection screen.
