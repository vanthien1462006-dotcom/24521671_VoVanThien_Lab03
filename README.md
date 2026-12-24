# Lab 6: Typed Full-Stack, Signed Media and Agents for Web Developers

An npm workspaces monorepo for the UIT S3T Lab 6 coursework: a TypeScript React 19 web app, an Express 5 API, signed media upload, realtime updates, and Model Context Protocol (MCP) tooling for agents.

Project rules are in `Agent.md` and `project-rules.md`. `TASK_DECOMPOSITION.md` is the work breakdown: Part 9 covers the in-class exercises and sprints, Parts 10 to 12 cover the homeworks.

## Status

The code for the in-class work is in the tree: Exercises 0.1 to 2.2, 3.1 and 3.2, and Sprints 1 to 3. Homeworks 1, 2 and 3 and Bonuses 1 to 4 are built and described below.

- **Web app:** email sign-up and sign-in with Firebase, an evidence feed with Like, Verify and Share toggles, a stories strip, a signed image upload with progress, and realtime inserts through Pusher when it is configured. If the API cannot be reached, the feed shows labelled sample posts, one of them with a moderator badge. A second view (`#streak`) tracks the losing streak of the sample club Man Dan FC. Sentry error and performance reporting starts only when a DSN is configured.
- **API:** the routes listed below, a Firebase ID token guard on every route that writes, and MongoDB Change Streams that publish new posts and new match results.
- **Agent tooling:** an MCP server with two read-only audit tools, a QA agent that asks a person before it changes a file, and a read-only PR reviewer that posts a review table from GitHub Actions.
- **Quality gate:** text and secret checks, unit and integration tests, Playwright specs and a GitHub Actions workflow.

The automated tests replace every external service with a fake. What has and has not been checked against real services is listed under Known limits.

## Layout

| Path | Purpose |
| --- | --- |
| `apps/web` | Vite, React 19 and strict TypeScript browser app |
| `apps/api` | Express 5 API, run with Node's native TypeScript support |
| `packages/mcp-audit-server` | MCP server (`src/`) and QA agent (`agent/`); see its [README](packages/mcp-audit-server/README.md) |
| `packages/mcp-dev-agent` | Homework 2 MCP server and dev agent; see its [README](packages/mcp-dev-agent/README.md) |
| `packages/mcp-pr-reviewer` | Bonus 3 stateless MCP server and Gemini PR reviewer; see its [README](packages/mcp-pr-reviewer/README.md) |
| `tests/e2e` | Playwright smoke and accessibility specs |
| `scripts` | Text and secret checks run by `npm run check:text` |
| `.github/workflows` | CI workflow |
| `docs/evidence`, `docs/prompt_logs` | Written by the author: screenshots and AI prompt logs for Lab 3, and in `Ex_Lab6` for the Lab 6 exercises |

## Requirements

- Node.js 22.18 or newer (the API and the MCP server run `.ts` files without a build step).
- npm 10 or newer.
- To run the API: MongoDB as a replica set (Change Streams need one), a Firebase project and a Cloudinary account. Pusher is optional.
- For moderation and shared rate limits (Bonus 2): Docker, to run PostgreSQL and Redis from `compose.yaml`. Both are optional; see Bonus 2.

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
| `docker compose up -d` | Start PostgreSQL and Redis on 127.0.0.1 (needs the `POSTGRES_*` values in `.env`) |
| `npm run db:deploy -w @uits3t/api` | Apply the Prisma migrations to `DATABASE_URL` (`db:migrate` makes a new one in development) |
| `npm run grant-role -w @uits3t/api -- <firebaseUid> moderator` | Grant a role; the grant and its audit row are written in one transaction |
| `node --env-file=.env packages/mcp-audit-server/agent/cli.ts "what to check"` | Run the QA agent; needs `GOOGLE_GENERATIVE_AI_API_KEY` and `QA_AGENT_MODEL` |

Start `dev:web` and `dev:api` in two terminals. The web dev server proxies `/api` to `http://localhost:3001`; set `VITE_DEV_API_TARGET` to change that.

The first `npm run test:e2e` needs a browser. Install it once with `npx playwright install chromium`. It overwrites `apps/web/dist` with a build made from placeholders, so run `npm run build` again before using that folder.

## Environment

Copy `.env.example` to `.env`. The `.env` file is ignored by Git. `.env.example` lists names and empty placeholders only.

- `VITE_*` values are public: they are bundled into the browser build. Never put a secret in one.
- Everything else is server-side only: MongoDB, Pusher, Firebase Admin, Cloudinary and the Gemini key.
- The API does not start without `CLIENT_ORIGINS` (a comma-separated list of exact origins, locally `http://localhost:5173`), `MONGODB_URI` and the three `CLOUDINARY_*` credentials. Each origin is `https:`, or `http:` on `localhost`, `127.0.0.1` or `[::1]`, with no path, no trailing slash and no `*`.
- Realtime needs all four `PUSHER_*` values for the API and `VITE_PUSHER_KEY` with `VITE_PUSHER_CLUSTER` for the web app. Leave them all empty to turn it off.
- `VITE_SENTRY_DSN` turns Sentry on; it must be an `https:` DSN. `VITE_SENTRY_TRACES_SAMPLE_RATE` (0 to 1, default 0.1) sets the share of page loads that send a trace. Never commit a Sentry auth token.
- `DATABASE_URL` (`postgresql://…`) turns on moderation; without it the moderation routes answer `503`. `REDIS_URL` (`redis://…`) keeps the sign rate-limit counters in Redis; without it they are kept in memory. `SIGN_RATE_LIMIT_PER_MINUTE` (1 to 1000, default 10) sets the limit. `POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DB` are read by `compose.yaml` only.
- A service-account JSON file stays outside Git. Point `GOOGLE_APPLICATION_CREDENTIALS` at it with an absolute path: `dev:api` runs inside `apps/api`.

## API routes

Errors have the body `{ "error": "<generic text>" }`. "Bearer" means a Firebase ID token in the `Authorization` header. Every response, errors included, carries the security headers of Bonus 4, and CORS answers only the origins in `CLIENT_ORIGINS`.

| Route | Auth | Request | Success |
| --- | --- | --- | --- |
| `GET /api/health` | none | none | `200 { "status": "ok" }` |
| `GET /api/v2/posts` | none | none | `200`, at most 20 posts, newest first |
| `POST /api/v2/posts` | Bearer | `{ caption, mediaUrl, clientRequestId? }` | `201`, the stored post; `200`, the same post for a repeated `clientRequestId`; `409` if another user used it; `400` if the file's first bytes are not JPEG, PNG or WebP; `502` if they cannot be read |
| `POST /api/v2/media/sign` | Bearer | `{ mimeType, size }` | `200`, the signed upload parameters; `429` with `Retry-After` past the per-minute limit |
| `POST /api/v2/posts/:id/verify` | Bearer, moderator | `{ reason? }` | `200 { _id, moderatorVerified: true }`; `403` without the role; `404` for an unknown post; `503` without PostgreSQL |
| `DELETE /api/v2/posts/:id/verify` | Bearer, moderator | `{ reason? }` | `200 { _id, moderatorVerified: false }`; same errors |
| `GET /api/v2/users/me` | Bearer | none | `200 { roles }`; `503` without PostgreSQL |
| `POST /api/v2/users/me/avatar` | Bearer | multipart field `avatar`: JPEG, PNG or WebP up to 5 MB | `200 { "avatarUrl" }` |
| `GET /api/v2/matches` | none | none | `200`, at most 100 matches, newest matchday first |
| `POST /api/v2/matches` | Bearer | `{ matchday, opponent, result, goalsFor, goalsAgainst, playedAt, clientRequestId? }` | `201`, the stored match; `200` for a repeated `clientRequestId`; `409` for a matchday that exists or an id another user used |

The avatar route checks the file's first bytes against its declared type. The web app has no avatar form yet.

With Pusher configured, each inserted post is published on channel `posts` as event `inserted`, and each inserted match on channel `matchday` as event `result-recorded`. Both payloads carry the `clientRequestId` when the document has one. A change to a post's moderator verification is published on `posts` as event `updated`.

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

The upload itself never passes through the API. What limits abuse is the signed parameters, the client-side 5 MB and MIME check, Cloudinary's own validation, the Firebase-guarded signing route, the URL rule in step 3, and, since Bonus 4, a check of the file's first 16 bytes before the post is saved (see Bonus 4). That check reads only the signature at the start of the file: a file that starts like an image but carries something else after it still passes, and the file stays in Cloudinary even when the post is refused. The small avatar route (Exercise 1.2) is the one route that receives bytes, and it checks them itself.

## Architecture

```text
 Browser (React 19, Vite build)
   |  Firebase Auth SDK -------------------> Firebase Authentication (ID token)
   |  fetch /api/v2/* with "Bearer <ID token>"
   |  XMLHttpRequest upload (signed) ------> Cloudinary (stores and serves images)
   |  pusher-js WebSocket <---------------- Pusher (channels posts, matchday)
   |  @sentry/react (optional) ------------> Sentry (errors, traces, LCP/INP/CLS)
   v
 API (Express 5, Node 22+, no build step)
   |  Firebase Admin: verifies every write
   |  Cloudinary API secret: signs uploads, never sent to the browser
   |  Mongoose 9 -------------------------> MongoDB replica set (posts, matches)
   |  Change Streams on inserts ----------> Pusher (server-side trigger)
   v
 MCP tooling (packages/*): read-only audit tools, one approved patch tool, bounded agents
```

The browser never sends image bytes to the API, and the API never sends a secret to the browser. Every route that writes checks a Firebase ID token.

## Homework 3: Man Dan FC streak tracker

All Man Dan FC data is synthetic sample data, labelled "Sample data, not real match results." in the view, here and in the tests.

- **Streak counter:** `computeLosingStreak` counts consecutive losses from the most recent matchday; a win or a draw ends it; an empty season gives 0. The number is announced in an `<output aria-live="polite">` as text, never by colour alone.
- **Standings:** a `<table>` with a caption. The team's row is marked with `aria-current` and bold text, a text badge says "Second from bottom", and a sentence states the move since the previous matchday. Standings and fan reactions always come from the sample season; there is no standings API (decision D38).
- **Data:** `useMatchday` loads `GET /api/v2/matches` with an `AbortController`, adds `result-recorded` events without duplicates, and falls back to the sample season with a visible notice when the API cannot be reached.
- **Observability:** `initObservability` starts Sentry only for a valid `https:` DSN, with `browserTracingIntegration()` (which reports LCP, INP and CLS through its web vitals integration) and `tracePropagationTargets` set to the configured API origin only. React's three root error hooks go to `reactErrorHandler()` only when Sentry is running. Without a DSN nothing is sent.
- **CI:** `.github/workflows/ci.yml` runs `npm ci`, typecheck, lint, the text and secret checks, the unit tests, the Playwright browser install and the e2e specs. It uses no secret.

## Deployment

Any static host serves the web app and any Node 22 host runs the API. The steps are the same everywhere:

1. Create a MongoDB replica set (Change Streams need one), a Firebase project with email sign-in, a Cloudinary account and, optionally, Pusher and Sentry projects.
2. On the API host, set `CLIENT_ORIGINS` to the web app's exact origin (several origins are separated by commas), `MONGODB_URI`, the three `CLOUDINARY_*` values, the four `PUSHER_*` values if realtime is wanted, and Firebase Admin credentials through the host's secret store. Set `TRUST_PROXY` to the number of proxies in front of the API. Start it with `npm ci` and `npm run start -w apps/api` (or `node apps/api/src/server.ts`).
3. Build the web app with `VITE_API_BASE_URL` set to the API origin (no trailing slash), the four `VITE_FIREBASE_*` values, and optionally `VITE_PUSHER_KEY`, `VITE_PUSHER_CLUSTER`, `VITE_SENTRY_DSN` and `VITE_SENTRY_TRACES_SAMPLE_RATE`: `npm ci && npm run build -w apps/web`. Upload `apps/web/dist`.
4. In Firebase Authentication, add the web app's domain to the authorised domains.
5. Run the checklist below against the deployed URLs.

## Verification checklist

Automated, run in this repository: `npm run verify` (typecheck, lint, text and secret checks, unit and integration tests) and `npm run test:e2e` (Playwright, every external service mocked).

To be checked by hand after a deployment (not done here):

- [ ] The deployed web app loads over `https:` and sign-in works on its domain.
- [ ] One WebSocket to Pusher opens, and a new post or match appears without a reload.
- [ ] A `POST` without a token answers 401.
- [ ] Lighthouse Accessibility is 95 or more on the feed and on `#streak`.
- [ ] Sentry shows a render error and a web vital (LCP, INP or CLS) from the deployed app.
- [ ] The first CI run on a pull request is green.
- [ ] Bonus 4: the Network panel shows the security headers on API responses, the deployed page has the CSP meta tag and the console shows no CSP violation, a real JPEG, PNG and WebP upload still posts, INP stays good while the sample AI summary streams, and Lighthouse Accessibility holds in the light and the dark theme.

## Homework 1: media social platform

### Features

- **Stories carousel** ([`StoriesCarousel.tsx`](apps/web/src/components/StoriesCarousel.tsx)): a `<section>` with `aria-roledescription="carousel"`, a heading, and Previous and Next buttons that scroll the list by one story. Focus stays on the button that was pressed. The list can take focus and also scrolls with the Left and Right arrow keys. Scrolling snaps to each story, and it is smooth only when the user has not asked for reduced motion.
- **Optimistic post** ([`submitEvidencePost.ts`](apps/web/src/lib/submitEvidencePost.ts)): when the form is sent, a pending card with the local preview appears at the top of the feed at once. It is marked `aria-busy`, shows a `<progress>` bar and the text "Posting… not visible to others yet.", and has no Like, Verify or Share buttons. When the API answers, the pending card is replaced by the stored post. Since Bonus 1 the pending card lives in a `useOptimistic` layer, and a failed post stays as a failed card with Retry and Discard instead of being removed (decision D39, see Bonus 1 below).
- **Picker and form** ([`ImageUpload.tsx`](apps/web/src/components/ImageUpload.tsx), [`EvidenceUploadForm.tsx`](apps/web/src/components/EvidenceUploadForm.tsx)): the picker only chooses and checks the file (JPEG, PNG or WebP, at most 5 MB). The upload starts when the form is submitted. While a post is being sent, the submit button cannot be pressed again.

### Sign, upload and persist on submit

1. The form gives the caption, the file and the draft's `clientRequestId` to the feed page.
2. A pending card with a `blob:` preview URL is shown through `useOptimistic`.
3. The browser asks `POST /api/v2/media/sign` for a signature, uploads the file to Cloudinary with progress, and then calls `POST /api/v2/posts` with the caption and the returned URL (the three steps above).
4. The stored post replaces the pending one. If the send is aborted while `POST /api/v2/posts` is open, the post may already exist on the server, so it is still confirmed. An abort before that step stops the upload and removes the pending card; the feed aborts the send when it unmounts. The preview URL is revoked once no card shows it.

### Feed reducer rules

All changes to confirmed posts go through the pure [`feedReducer.ts`](apps/web/src/lib/feedReducer.ts), so the result does not depend on the order in which the API, Pusher and the form answer. Since Bonus 1 the reducer holds confirmed posts only; pending posts are in [`useOptimisticFeed.ts`](apps/web/src/hooks/useOptimisticFeed.ts) (decision D24).

| Action | Effect |
| --- | --- |
| `LOADED` | Takes the posts from the API and keeps, in front, any post already shown that the API list does not have yet, such as a realtime insert or a post just created. |
| `DELTA` | Adds a realtime post at the top, unless a post with that id is already shown. |
| `CONFIRMED` | Adds the post the user just created at the top, unless a post with the same `_id` or `clientRequestId` is already shown (Pusher may deliver it first). |

An action that changes nothing returns the same state object, so React does not render again.

### Sample data label

If the API cannot be reached, the feed shows the labelled sample posts. A pending post is shown above them while it is being sent.

### Homework 1 limits

- The 5 MB and MIME checks in the browser and on the sign route only cover the values the browser reports. Since Bonus 4 the API checks the first 16 bytes of the uploaded file before saving the post (see Residual risk).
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

## Bonus 1: optimistic UI, idempotency and offline queue

Slide 36. One user intent (one submit) creates at most one post, however many clicks, retries, reloads or offline flushes it goes through.

### Idempotency rule

- The form makes a `clientRequestId` (`crypto.randomUUID()`) once per draft. Every retry of that draft, from the form, from the card's Retry button or from the offline queue, sends the same id. A new id is made only after a post was created.
- `Post` and `Match` have an optional `clientRequestId` with a unique index limited to documents that have one (`partialFilterExpression: { clientRequestId: { $type: 'string' } }`), so older documents stay valid.
- `POST /api/v2/posts` and `POST /api/v2/matches` ([`idempotency.ts`](apps/api/src/lib/idempotency.ts)): the first request gets `201`. A repeat from the same user gets `200` and the stored document, with no second insert. A repeat from another user gets `409`. Requests without an id behave as before. A match stores the recorder's uid (`recordedByUid`, never sent to clients) for this check.
- **Race handling.** Two identical requests can both miss the lookup and both try to insert. The unique index lets only one win; the loser gets MongoDB error `11000`, looks the id up again and answers `200` with the winner's document (or `409` if another user won). For matches the loser may hit the matchday index first; the second lookup tells the two cases apart, so a different id on a recorded matchday still gets `409 Matchday already recorded`.

### Pending cards

- [`useOptimisticFeed.ts`](apps/web/src/hooks/useOptimisticFeed.ts) wraps React 19 `useOptimistic`. `sending` exists only while its transition runs; `failed` and `queued` cards are kept in state. A card is hidden as soon as the confirmed list holds a post with its `clientRequestId`, whether the HTTP answer or Pusher came first.
- Each step has a timeout ([`submitEvidencePost.ts`](apps/web/src/lib/submitEvidencePost.ts)): sign 10 s, upload 60 s, create 10 s. A timeout or failure turns the card into a failed card ([`PendingPostCard.tsx`](apps/web/src/components/PendingPostCard.tsx)) with a `role="alert"` that names the step, plus Retry (same id) and Discard. The form keeps the draft and shows no second alert (D39).
- **Double submit.** [`submitGuard.ts`](apps/web/src/lib/submitGuard.ts) lets one submission per `clientRequestId` run at a time; the submit button uses `aria-disabled` so focus stays on it.

### Offline queue lifecycle

1. A submit while `navigator.onLine` is false, or one whose sign, upload or create step fails with a network error (not a timeout, not an HTTP answer), is stored in IndexedDB ([`idbQueueStore.ts`](apps/web/src/lib/idbQueueStore.ts), database `l6-offline`, store `posts`, key `clientRequestId`, native `indexedDB` only). Its card shows the text badge "Pending sync".
2. After a reload the queued items are shown again from IndexedDB.
3. [`flushQueue`](apps/web/src/lib/offlineQueue.ts) runs on the window `online` event and on page load, once the user is signed in. It goes oldest first, asks for a fresh ID token per item, removes an item once it is created, marks it failed on a 4xx answer (the card then offers Retry), and stops at the first network failure. A second flush started meanwhile joins the running one, so no item is sent twice.
4. Discard removes the card and the queued item.

### Bonus 1 limits

- The queue belongs to one browser profile. Another device or browser does not see it. Private windows may drop IndexedDB when they close, or not offer it at all; the queue then lasts only as long as the page.
- HTTP status is read from the error text of the network helpers ("… failed with status 409"), because they do not expose a status field.
- Checked by Vitest and by Playwright ([`bonus1.spec.ts`](tests/e2e/bonus1.spec.ts)) with the network mocked and the browser's real IndexedDB. Airplane mode against real MongoDB, Pusher and Cloudinary has not been run.

## Bonus 2: polyglot data layer

Each kind of data lives in the store that fits it.

| Data | Store | Why |
| --- | --- | --- |
| Posts, matches, likes | MongoDB | Flexible documents, read as a feed; Change Streams drive realtime |
| Users, roles, user roles | PostgreSQL | Relations with foreign keys and a composite primary key; a role check is a join |
| Moderation audit log | PostgreSQL | Append only: a trigger rejects `UPDATE`, `DELETE` and `TRUNCATE`, and a `CHECK` limits the action names |
| Sign rate-limit counters | Redis | Short-lived counters with `EXPIRE`, shared by every API instance |

### Schema and migration

- [`schema.prisma`](apps/api/prisma/schema.prisma): `users` (uuid id, unique `firebase_uid`), `roles` (`member`, `moderator`, seeded by the migration), `user_roles` (primary key `user_id, role_id`) and `moderation_audit_log` (identity id, actor, target, action, reason, timestamp; index on target and time).
- The migration in [`prisma/migrations`](apps/api/prisma/migrations) is the Prisma diff plus hand-written SQL for the check constraint, the append-only trigger and the role seed.
- [`moderationAudit.ts`](apps/api/src/lib/moderationAudit.ts) writes rows with a tagged-template `$executeRaw`, so every value is a bound parameter.

### Docker steps

1. Fill `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL` and `REDIS_URL` in `.env`.
2. `docker compose up -d`. PostgreSQL 18.7 and Redis 8.12.2 listen on 127.0.0.1 only. Redis keeps nothing on disk.
3. `npm run db:deploy -w @uits3t/api` applies the migration. `npm install` already ran `prisma generate`; the client is written to `apps/api/src/generated` and ignored by Git.
4. `npm run grant-role -w @uits3t/api -- <firebaseUid> moderator`.
5. Start the API. Its log says which parts are off when a URL is missing; it never prints a URL.

### Moderation flow

- `requireRole` ([`requireRole.ts`](apps/api/src/middleware/requireRole.ts)) answers `401` without a token, `503` without PostgreSQL and `403` without the role. The user row is created or refreshed on the first request.
- [`moderation.ts`](apps/api/src/routes/moderation.ts) writes the audit row first, then changes `moderatorVerified` in MongoDB. If MongoDB fails, it appends a `post_verify_reverted` row and answers `500`, so the log never claims a change that did not happen without saying so.
- The change stream publishes the updated post; every open feed swaps the card and shows the "Moderator verified" badge. A moderator sees one button per card that verifies the post or removes the verification; other users do not.

### Rate limit

[`rateLimit.ts`](apps/api/src/lib/rateLimit.ts) is a sliding-window counter per uid: the current minute's count plus the previous minute's count weighted by how much of it still overlaps the window. Over the limit the sign route answers `429` with `Retry-After`. If Redis fails, the request is allowed and the error name is logged (fail open), so a Redis outage does not stop uploads.

### Bonus 2 limits

- Without Redis each API instance counts on its own, so the real limit is the setting times the number of instances.
- The CLI has no signed-in actor; its audit row names the granted user as actor and says in `reason` that the command granted the role.
- A MongoDB write and a PostgreSQL write cannot share a transaction; the revert row is the compensation.
- Checked by Vitest with fakes for Prisma, Redis and MongoDB. The migration, the trigger and a live grant have not been run against PostgreSQL in this session (Docker was not running).

## Bonus 3: read-only PR reviewer

Slide 38. On each pull request from this repository, [`pr-review.yml`](.github/workflows/pr-review.yml) builds the head commit, serves it with `vite preview` on `127.0.0.1`, starts the stateless MCP server of [`packages/mcp-pr-reviewer`](packages/mcp-pr-reviewer/README.md) and lets Gemini call its three read-only tools (`get_pr_changes`, `audit_preview_route`, `get_web_vitals`). The result is posted as a Markdown table that ends with "Automated review. A human maintainer must approve before merge."

- The job that holds the Gemini secret can only read the repository; the job that comments holds no secret. Fork PRs are skipped.
- The model sees only read-only tools, runs at most 15 rounds, and its text is escaped data that cannot approve anything.
- Needs the repository secret `GOOGLE_GENERATIVE_AI_API_KEY`, the variable `PR_REVIEW_MODEL` and branch protection with one required human approval; steps are in the package README. Not run on GitHub or against Gemini in this session.

## Bonus 4: security headers, magic bytes and INP

Slide 39. Bonus 4 hardens what the other parts built. It adds no new package (`helmet` was not approved).

### API security headers and CORS

[`securityHeaders.ts`](apps/api/src/middleware/securityHeaders.ts) runs before every route, so 200, 400, 401, 404 and 500 responses all carry:

| Header | Value |
| --- | --- |
| `Content-Security-Policy` | `default-src 'none'; frame-ancestors 'none'; base-uri 'none'` (the API serves JSON only) |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `no-referrer` |

The `preload` directive only makes the domain eligible. Submitting it to the HSTS preload list is the domain owner's step, and it has not been done. A browser applies HSTS only to a response that arrives over `https:`.

CORS reads `CLIENT_ORIGINS` ([`env.ts`](apps/api/src/lib/env.ts)). A listed origin gets its own value back in `Access-Control-Allow-Origin`. Any other origin, and a request with no `Origin`, gets no CORS header. There is no `*`.

### First-bytes check of direct uploads

Before `POST /api/v2/posts` saves a post, [`readHeadBytes.ts`](apps/api/src/lib/readHeadBytes.ts) fetches the posted Cloudinary URL, and only a URL that passes the step 3 rule. It asks for `Range: bytes=0-15`, refuses redirects, reads the body only until it has 16 bytes, then cancels the body and aborts the request. It gives up after 3 seconds. [`detectImageType`](apps/api/src/lib/imageSignature.ts) then checks the JPEG, PNG or WebP signature:

- Other bytes (an `MZ` executable, HTML, an empty file): `400 { "error": "Media is not a JPEG, PNG or WebP image" }`, and nothing is saved.
- Bytes that cannot be read (timeout, network error, a non-2xx answer, a redirect): `502 { "error": "Media could not be checked" }`, and nothing is saved (decision D42).

Limits: only the signature is checked, not the whole file. The file stays in Cloudinary when the post is refused. Each post costs one small request to Cloudinary. Whether Cloudinary serves the original first bytes has not been confirmed with a live upload here. A refused non-image is covered by unit tests only, because Cloudinary may reject such a file before the API ever sees it.

### Content Security Policy of the web app

[`cspPolicy.ts`](apps/web/src/lib/cspPolicy.ts) builds the policy, and a Vite plugin adds it to the production `index.html` as `<meta http-equiv="Content-Security-Policy">`. The plugin runs only for `vite build`, because the dev server injects inline scripts. `script-src` and `style-src` are `'self'` only, with no `unsafe-inline` and no `unsafe-eval`. `connect-src` lists `'self'`, the Firebase Auth hosts (`identitytoolkit.googleapis.com`, `securetoken.googleapis.com`), `api.cloudinary.com`, and only the origins derived from the public build env: the `VITE_API_BASE_URL` origin, `wss://ws-<cluster>.pusher.com` and `https://sockjs-<cluster>.pusher.com` for `VITE_PUSHER_CLUSTER`, and the `VITE_SENTRY_DSN` origin. `img-src` adds `data:`, `blob:` (the upload preview) and `res.cloudinary.com`. The hosts and their sources are recorded in decision D43.

- The policy is fixed at build time, so a change to a `VITE_*` value needs a rebuild.
- `frame-ancestors` has no effect in a `<meta>` tag. Framing is refused by the API's header, and a static host should send its own `frame-ancestors` header.
- Zod 4 probes `Function('')` before its fast path, which the policy reports as an eval. The web entry turns that path off with `z.config({ jitless: true })` ([`zodConfig.ts`](apps/web/src/lib/zodConfig.ts)).
- No Pusher script host is allowed. If the WebSocket fails, Pusher's HTTP fallback script is blocked.
- The Playwright smoke test fails on any `securitypolicyviolation` event in the built page. Sign-in and realtime under the policy have not been checked against the real services.

### INP: frame-batched streaming text

[`useRafBatchedText`](apps/web/src/hooks/useRafBatchedText.ts) buffers incoming tokens and commits them at most once per animation frame, inside `startTransition`. A burst of 100 tokens costs one React commit, and typing or clicking stays responsive. Unmounting cancels the pending frame. [`AiSummaryPanel`](apps/web/src/components/AiSummaryPanel.tsx) on the feed demonstrates it with [`createSampleTokenStream`](apps/web/src/lib/sampleTokenStream.ts):

- The panel is labelled "Sample AI text, not real model output". No model is called.
- It has Start and Stop buttons. They use `aria-disabled`, so the pressed button keeps focus.
- The text is `aria-busy` while it grows. Only the final text, or "Sample summary stopped.", is announced.
- Stop ends the stream and its timer. INP during the stream has not been measured with DevTools in this session.

### Contrast, dark theme and keyboard

- [`contrast.ts`](apps/web/src/lib/contrast.ts) computes the WCAG 2.2 contrast ratio. [`tokens.contrast.test.ts`](apps/web/src/styles/tokens.contrast.test.ts) reads `tokens.css` and checks every colour pair the stylesheets use, in both themes: text at 4.5:1, borders and focus rings at 3:1.
- [`tokens.css`](apps/web/src/styles/tokens.css) has dark tokens under `prefers-color-scheme: dark`.
- Under `prefers-reduced-motion: reduce`, transitions are off (`0s`) and animations end at once (decision D44).
- [`bonus4.spec.ts`](tests/e2e/bonus4.spec.ts) runs the feed, the streak page and the sign-in dialog in the light and the dark theme. It checks that:
  - every visible control is at least 44 by 44 CSS pixels;
  - Tab and Shift+Tab reach every enabled control and cycle without a trap;
  - each focus stop has an outline of at least 2 px;
  - Escape closes the dialog and returns focus to its opener;
  - no animation is running under reduced motion.
- Lighthouse in the dark theme has not been run here.

## Hiring skills and where this repository shows them (Exercise 3.2)

The six skill names come from slide 16 of the Lab 6 slides. The table says which files show each one and what is not covered. A linked file shows that the code exists, not that it has run against a real service.

| Skill (slide 16) | Files in this repository | Not covered here |
| --- | --- | --- |
| Strict typing and runtime schemas | [`tsconfig.base.json`](tsconfig.base.json) (strict mode), [`types/post.ts`](apps/web/src/types/post.ts), [`lib/env.ts`](apps/web/src/lib/env.ts), [`lib/mediaSchemas.ts`](apps/api/src/lib/mediaSchemas.ts) (Zod at the boundaries) | `npm run typecheck` does not include `scripts/` or `tests/` |
| Modern component architectures | [`main.tsx`](apps/web/src/main.tsx) (React 19 `createRoot` in `StrictMode`), [`App.tsx`](apps/web/src/App.tsx), [`EvidencePostCard.tsx`](apps/web/src/components/EvidencePostCard.tsx), [`vite.config.ts`](apps/web/vite.config.ts) | No Next.js and no server components: the app renders in the browser. Forms use `onSubmit` with `FormData`, not React 19 Actions |
| Robust backend and security | [`verifyFirebaseToken.ts`](apps/api/src/middleware/verifyFirebaseToken.ts) (Bearer token, not a cookie), [`app.ts`](apps/api/src/app.ts) (one allowed origin, body size limit), [`errorHandler.ts`](apps/api/src/middleware/errorHandler.ts), [`imageSignature.ts`](apps/api/src/lib/imageSignature.ts), [`cloudinarySign.ts`](apps/api/src/lib/cloudinarySign.ts) | MongoDB, not PostgreSQL. Sign-in is Firebase Authentication; there is no OAuth 2.1 server, rate limit or security header middleware |
| Automated CI/CD and observability | [`ci.yml`](.github/workflows/ci.yml), [`vitest.config.ts`](vitest.config.ts), [`feed.a11y.spec.ts`](tests/e2e/feed.a11y.spec.ts) | No deployment step. Sentry tracing and web vitals are in the code ([`observability.ts`](apps/web/src/lib/observability.ts)) but have not been seen in a real Sentry project; no OpenTelemetry |
| AI verification discipline | [`AGENTS.md`](AGENTS.md), [`check-text.ts`](scripts/check-text.ts) (banned patterns and secrets), [`TASK_DECOMPOSITION.md`](TASK_DECOMPOSITION.md) (one task, one commit), [`runQaAgent.ts`](packages/mcp-audit-server/agent/runQaAgent.ts) (a person approves each file change), [`AI_FAILURE_AUDIT.md`](AI_FAILURE_AUDIT.md) (real AI defects and their fixes) | AI output is not benchmarked |
| MCP tooling and accessibility | [`server.ts`](packages/mcp-audit-server/src/server.ts) (two read-only tools), [`qaAgent.ts`](packages/mcp-audit-server/agent/qaAgent.ts), [`scanWcagButtons.ts`](packages/mcp-audit-server/src/lib/scanWcagButtons.ts), [`feed.a11y.spec.ts`](tests/e2e/feed.a11y.spec.ts) | WCAG 2.2 AA conformance is not claimed: the checks cover buttons and feed structure only. The agent's run with a real model was checked by hand, not by an automated test |

## Sample data

Any person, club or post that appears in this project is synthetic sample data and is labelled as such in the interface.

## Known limits

- Checked by hand against real services on a local machine, with screenshots in [`docs/evidence/Ex_Lab6`](docs/evidence/Ex_Lab6): Firebase sign-up and sign-in, posts stored in MongoDB, realtime inserts through Pusher, the signed upload and the refusal of an expired signature, 401 and 400 refusals, the avatar route, and the agent with Gemini (one change approved, one denied).
- Also checked there: Claude Code as an MCP host lists the audit server's two tools, a Playwright MCP snapshot of the feed, LCP and INP through DevTools MCP on the development server, and a Lighthouse run on the local production build (Accessibility 100, Best Practices 100).
- Not yet done: a session with the MCP Inspector. The checks above were made once, by hand; the automated tests still replace every external service with a fake.
- Nothing is deployed. The Sentry code runs only with a DSN, and no Sentry event has been checked here.
- Homework 3 has been checked only with automated tests and mocked services: the matches API against a real MongoDB, the `matchday` realtime channel, Sentry, Lighthouse and the CI run on GitHub are not verified.
