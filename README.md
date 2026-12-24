# Lab 6: Typed Full-Stack, Signed Media and Agents for Web Developers

An npm workspaces monorepo for the UIT S3T Lab 6 coursework: a TypeScript React 19 web app, an Express 5 API, signed media upload, realtime updates, and Model Context Protocol (MCP) tooling for agents.

Project rules are in `Agent.md` and `project-rules.md`. `TASK_DECOMPOSITION.md` is the work breakdown: Part 9 covers the in-class exercises and sprints, Parts 10 to 12 cover the homeworks.

## Status

The code for the in-class work is in the tree: Exercises 0.1 to 2.2, 3.1 and 3.2, and Sprints 1 to 3. Homeworks 1 and 2 are built and described below. Homework 3 and the bonus homeworks are not built yet.

- **Web app:** email sign-up and sign-in with Firebase, an evidence feed with Like, Verify and Share toggles, a stories strip, a signed image upload with progress, and realtime inserts through Pusher when it is configured. If the API cannot be reached, the feed shows labelled sample posts, one of them with a moderator badge.
- **API:** the routes listed below, a Firebase ID token guard on every route that writes, and a MongoDB Change Stream that publishes new posts.
- **Agent tooling:** an MCP server with two read-only audit tools, and a QA agent that asks a person before it changes a file.
- **Quality gate:** text and secret checks, unit and integration tests, Playwright specs and a GitHub Actions workflow.

The automated tests replace every external service with a fake. What has and has not been checked against real services is listed under Known limits.

## Layout

| Path | Purpose |
| --- | --- |
| `apps/web` | Vite, React 19 and strict TypeScript browser app |
| `apps/api` | Express 5 API, run with Node's native TypeScript support |
| `packages/mcp-audit-server` | MCP server (`src/`) and QA agent (`agent/`); see its [README](packages/mcp-audit-server/README.md) |
| `packages/mcp-dev-agent` | Homework 2 MCP server and dev agent; see its [README](packages/mcp-dev-agent/README.md) |
| `tests/e2e` | Playwright smoke and accessibility specs |
| `scripts` | Text and secret checks run by `npm run check:text` |
| `.github/workflows` | CI workflow |
| `docs/evidence`, `docs/prompt_logs` | Written by the author: screenshots and AI prompt logs for Lab 3, and in `Ex_Lab6` for the Lab 6 exercises |

## Requirements

- Node.js 22.18 or newer (the API and the MCP server run `.ts` files without a build step).
- npm 10 or newer.
- To run the API: MongoDB as a replica set (Change Streams need one), a Firebase project and a Cloudinary account. Pusher is optional.

## Commands

Run them from the repository root.

| Command | What it does |
| --- | --- |
| `npm ci` | Install the exact locked dependencies |
| `npm run dev:web` | Start the web app at http://localhost:5173 |
| `npm run dev:api` | Start the API at http://localhost:3001 (restarts on change) |
| `npm run typecheck` | Run `tsc --noEmit` in every workspace |
| `npm run lint` | Run ESLint on the whole repository |
| `npm run check:text` | Fail on banned patterns and secret-looking text |
| `npm test` | Run the Vitest projects (web, api, packages and scripts) |
| `npm run verify` | `typecheck`, `lint`, `check:text` and `test`, stopping at the first failure |
| `npm run test:e2e` | Build the web app with placeholder settings, serve it and run the Playwright specs |
| `npm run build` | Build every workspace that has a build script |
| `npm run start:stdio -w @uits3t/mcp-audit-server` | Start the MCP server over stdio (`start:http` for HTTP) |
| `node --env-file=.env packages/mcp-audit-server/agent/cli.ts "what to check"` | Run the QA agent; needs `GOOGLE_GENERATIVE_AI_API_KEY` and `QA_AGENT_MODEL` |

Start `dev:web` and `dev:api` in two terminals. The web dev server proxies `/api` to `http://localhost:3001`; set `VITE_DEV_API_TARGET` to change that.

The first `npm run test:e2e` needs a browser. Install it once with `npx playwright install chromium`. It overwrites `apps/web/dist` with a build made from placeholders, so run `npm run build` again before using that folder.

## Environment

Copy `.env.example` to `.env`. The `.env` file is ignored by Git. `.env.example` lists names and empty placeholders only.

- `VITE_*` values are public: they are bundled into the browser build. Never put a secret in one.
- Everything else is server-side only: MongoDB, Pusher, Firebase Admin, Cloudinary and the Gemini key.
- The API does not start without `CLIENT_ORIGIN` (locally `http://localhost:5173`), `MONGODB_URI` and the three `CLOUDINARY_*` credentials.
- Realtime needs all four `PUSHER_*` values for the API and `VITE_PUSHER_KEY` with `VITE_PUSHER_CLUSTER` for the web app. Leave them all empty to turn it off.
- A service-account JSON file stays outside Git. Point `GOOGLE_APPLICATION_CREDENTIALS` at it with an absolute path: `dev:api` runs inside `apps/api`.

## API routes

Errors have the body `{ "error": "<generic text>" }`. "Bearer" means a Firebase ID token in the `Authorization` header.

| Route | Auth | Request | Success |
| --- | --- | --- | --- |
| `GET /api/health` | none | none | `200 { "status": "ok" }` |
| `GET /api/v2/posts` | none | none | `200`, at most 20 posts, newest first |
| `POST /api/v2/posts` | Bearer | `{ caption, mediaUrl }` | `201`, the stored post |
| `POST /api/v2/media/sign` | Bearer | `{ mimeType, size }` | `200`, the signed upload parameters |
| `POST /api/v2/users/me/avatar` | Bearer | multipart field `avatar`: JPEG, PNG or WebP up to 5 MB | `200 { "avatarUrl" }` |

The avatar route checks the file's first bytes against its declared type. The web app has no avatar form yet.

With Pusher configured, each inserted post is published on channel `posts` as event `inserted`.

## Direct media upload architecture

Media is stored in Cloudinary, not in MongoDB. Posts keep only the CDN URL.

### Why GridFS is not used

- `gridfs-stream` is marked as sunset on npm ("This project has been sunset. Please migrate to an alternative."). Its use in this project is banned and checked by a text search.
- `multer-gridfs-storage` is still published, but it ties every upload to the application server and to the database connection.
- GridFS splits a file into chunks inside MongoDB (255 KiB by default). Every image then costs many documents, database connections and working memory, and reading it back goes through the query path.
- A database cannot act as an edge cache. Cloudinary serves the file from its CDN and can make thumbnails on the fly; the API and MongoDB stay out of the read path.

### The three steps

1. **Sign.** The signed-in browser calls `POST /api/v2/media/sign` with the file's `mimeType` and `size`. The API checks the Firebase token and the input, then signs the upload parameters with the Cloudinary API secret and returns `uploadUrl`, `apiKey`, `cloudName`, `timestamp`, `folder`, `signature` and `expiresAt`.
2. **Direct upload.** The browser sends the file straight to Cloudinary with a `FormData` request (`XMLHttpRequest`, so a `<progress>` bar can show progress). The binary never passes through the API.
3. **Persist.** The browser calls `POST /api/v2/posts` with the caption and the `secure_url` Cloudinary returned. The API accepts only an `https:` URL on `res.cloudinary.com` whose first path segment is the configured cloud name, and stores that URL and nothing else about the file. `authorUid` and `username` come from the verified token, never from the request body.

### What the signature binds

The signature covers `folder` and `timestamp`. It is a hash of those parameters and the API secret, so the browser cannot choose another folder or change the timestamp without the signature failing. The API secret never leaves the server: it is not in the response, the logs or the client bundle.

### The 300-second lifetime

Cloudinary accepts a signature for one hour after its `timestamp` and has no TTL parameter. The server therefore signs a `timestamp` 3300 seconds in the past, which leaves 300 seconds, and returns `expiresAt` as `timestamp + 3600`.

A check against a real Cloudinary account on 2026-12-14 accepted a signature issued 240 seconds earlier and refused one issued 420 seconds earlier. It sent the same fields as the web app, from a script rather than from the browser.

The lifetime depends on the server clock. A clock more than 5 minutes slow makes every signature stale, and a fast clock lengthens the lifetime by the same amount.

### Residual risk

The API cannot read the bytes of a direct upload. What limits abuse is the signed parameters, the client-side 5 MB and MIME check, Cloudinary's own validation, the Firebase-guarded signing route, and the URL rule in step 3. A signed-in user could still upload a file of another type that Cloudinary accepts. The small avatar route (Exercise 1.2) is the one exception that receives bytes, and it checks them itself.

## Homework 1: media social platform

### Features

- **Stories carousel** ([`StoriesCarousel.tsx`](apps/web/src/components/StoriesCarousel.tsx)): a `<section>` with `aria-roledescription="carousel"`, a heading, and Previous and Next buttons that scroll the list by one story. Focus stays on the button that was pressed. The list can take focus and also scrolls with the Left and Right arrow keys. Scrolling snaps to each story, and it is smooth only when the user has not asked for reduced motion.
- **Optimistic post** ([`submitEvidencePost.ts`](apps/web/src/lib/submitEvidencePost.ts)): when the form is sent, a pending card with the local preview appears at the top of the feed at once. It is marked `aria-busy`, shows a `<progress>` bar and the text "Posting… not visible to others yet.", and has no Like, Verify or Share buttons. When the API answers, the pending card is replaced by the stored post. If any step fails, the card is removed and the form shows an alert.
- **Picker and form** ([`ImageUpload.tsx`](apps/web/src/components/ImageUpload.tsx), [`EvidenceUploadForm.tsx`](apps/web/src/components/EvidenceUploadForm.tsx)): the picker only chooses and checks the file (JPEG, PNG or WebP, at most 5 MB). The upload starts when the form is submitted. While a post is being sent, the submit button cannot be pressed again.

### Sign, upload and persist on submit

1. The form gives the caption and the file to `submitEvidencePost`.
2. A pending post with the id `pending-<uuid>` and a `blob:` preview URL is added to the feed.
3. The browser asks `POST /api/v2/media/sign` for a signature, uploads the file to Cloudinary with progress, and then calls `POST /api/v2/posts` with the caption and the returned URL (the three steps above).
4. The stored post replaces the pending one. If the send is aborted while `POST /api/v2/posts` is open, the post may already exist on the server, so it is still confirmed. An abort before that step stops the upload and removes the pending card; the feed aborts the send when it unmounts. The preview URL is revoked in every case.

### Feed reducer rules

All feed changes go through the pure [`feedReducer.ts`](apps/web/src/lib/feedReducer.ts), so the result does not depend on the order in which the API, Pusher and the form answer.

| Action | Effect |
| --- | --- |
| `LOADED` | Takes the posts from the API and keeps, in front, any post already shown that the API list does not have yet, such as a pending post or a realtime insert. |
| `DELTA` | Adds a realtime post at the top, unless a post with that id is already shown. |
| `OPTIMISTIC_ADD` | Adds the pending post at the top. |
| `CONFIRM` | Replaces the pending post with the stored one in the same place. If Pusher already delivered the stored post, only the pending post is removed, so no post is shown twice. |
| `ROLLBACK` | Removes the pending post with that id, and nothing else. |

An action that changes nothing returns the same state object, so React does not render again.

### Sample data label

If the API cannot be reached, the feed shows the labelled sample posts. A pending post is shown above them while it is being sent.

### Homework 1 limits

- The API cannot inspect the bytes of a direct upload (see Residual risk). The 5 MB and MIME checks in the browser and on the sign route only cover the values the browser reports.
- The new flows are checked by Vitest and by Playwright with the API, Firebase and Cloudinary mocked. They have not been run against real Firebase, MongoDB Atlas, Pusher or Cloudinary.

## Homework 2: web-dev MCP server and QA agent

The package [`packages/mcp-dev-agent`](packages/mcp-dev-agent/README.md) holds three tools and a bounded agent.

| Tool | Permission |
| --- | --- |
| `scan_env_secrets` | Read only: regular expressions plus a TypeScript AST rule, masked values |
| `audit_wcag_route` | Read only: real Chromium, `page.ariaSnapshot()`, loopback or allowlisted `https:` URLs only |
| `propose_a11y_patch` | Writes one file only after a human accepts the exact diff |

- **Consent:** a patch needs two answers. The agent stops at `toolApproval: 'user-approval'`, and the server then shows the unified diff through MCP elicitation and writes only on accept. A client that cannot elicit gets `isError: true` and nothing is written.
- **Guards:** paths outside the root, `.env*` files, `node_modules` and `.git` are refused. The HTTP entry binds `127.0.0.1` and answers 403 to a foreign `Origin` or `Host`. stdout of the stdio entry carries only JSON-RPC.
- **Run:** `npm run start:stdio -w packages/mcp-dev-agent`, `npm run start:http -w packages/mcp-dev-agent`, or the agent with `QA_AGENT_MODEL` and `GOOGLE_GENERATIVE_AI_API_KEY` set: `node packages/mcp-dev-agent/agent/cli.ts "<task>"`.
- **Not verified here:** a session with a real model, the tools listed in a real MCP host, and a deployed `https:` page. The automated tests use a mock model; the route audit runs real Chromium against a local page only.

## Hiring skills and where this repository shows them (Exercise 3.2)

The six skill names come from slide 16 of the Lab 6 slides. The table says which files show each one and what is not covered. A linked file shows that the code exists, not that it has run against a real service.

| Skill (slide 16) | Files in this repository | Not covered here |
| --- | --- | --- |
| Strict typing and runtime schemas | [`tsconfig.base.json`](tsconfig.base.json) (strict mode), [`types/post.ts`](apps/web/src/types/post.ts), [`lib/env.ts`](apps/web/src/lib/env.ts), [`lib/mediaSchemas.ts`](apps/api/src/lib/mediaSchemas.ts) (Zod at the boundaries) | `npm run typecheck` does not include `scripts/` or `tests/` |
| Modern component architectures | [`main.tsx`](apps/web/src/main.tsx) (React 19 `createRoot` in `StrictMode`), [`App.tsx`](apps/web/src/App.tsx), [`EvidencePostCard.tsx`](apps/web/src/components/EvidencePostCard.tsx), [`vite.config.ts`](apps/web/vite.config.ts) | No Next.js and no server components: the app renders in the browser. Forms use `onSubmit` with `FormData`, not React 19 Actions |
| Robust backend and security | [`verifyFirebaseToken.ts`](apps/api/src/middleware/verifyFirebaseToken.ts) (Bearer token, not a cookie), [`app.ts`](apps/api/src/app.ts) (one allowed origin, body size limit), [`errorHandler.ts`](apps/api/src/middleware/errorHandler.ts), [`imageSignature.ts`](apps/api/src/lib/imageSignature.ts), [`cloudinarySign.ts`](apps/api/src/lib/cloudinarySign.ts) | MongoDB, not PostgreSQL. Sign-in is Firebase Authentication; there is no OAuth 2.1 server, rate limit or security header middleware |
| Automated CI/CD and observability | [`ci.yml`](.github/workflows/ci.yml), [`vitest.config.ts`](vitest.config.ts), [`feed.a11y.spec.ts`](tests/e2e/feed.a11y.spec.ts) | No deployment step. No Sentry or OpenTelemetry tracing is set up |
| AI verification discipline | [`AGENTS.md`](AGENTS.md), [`check-text.ts`](scripts/check-text.ts) (banned patterns and secrets), [`TASK_DECOMPOSITION.md`](TASK_DECOMPOSITION.md) (one task, one commit), [`runQaAgent.ts`](packages/mcp-audit-server/agent/runQaAgent.ts) (a person approves each file change), [`AI_FAILURE_AUDIT.md`](AI_FAILURE_AUDIT.md) (real AI defects and their fixes) | AI output is not benchmarked |
| MCP tooling and accessibility | [`server.ts`](packages/mcp-audit-server/src/server.ts) (two read-only tools), [`qaAgent.ts`](packages/mcp-audit-server/agent/qaAgent.ts), [`scanWcagButtons.ts`](packages/mcp-audit-server/src/lib/scanWcagButtons.ts), [`feed.a11y.spec.ts`](tests/e2e/feed.a11y.spec.ts) | WCAG 2.2 AA conformance is not claimed: the checks cover buttons and feed structure only. The agent's run with a real model was checked by hand, not by an automated test |

## Sample data

Any person, club or post that appears in this project is synthetic sample data and is labelled as such in the interface.

## Known limits

- Checked by hand against real services on a local machine, with screenshots in [`docs/evidence/Ex_Lab6`](docs/evidence/Ex_Lab6): Firebase sign-up and sign-in, posts stored in MongoDB, realtime inserts through Pusher, the signed upload and the refusal of an expired signature, 401 and 400 refusals, the avatar route, and the agent with Gemini (one change approved, one denied).
- Also checked there: Claude Code as an MCP host lists the audit server's two tools, a Playwright MCP snapshot of the feed, LCP and INP through DevTools MCP on the development server, and a Lighthouse run on the local production build (Accessibility 100, Best Practices 100).
- Not yet done: a session with the MCP Inspector. The checks above were made once, by hand; the automated tests still replace every external service with a fake.
- The API has no rate limit and no security header middleware.
- Nothing is deployed, and no error tracing is set up.
