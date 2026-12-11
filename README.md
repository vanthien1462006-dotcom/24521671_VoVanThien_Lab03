# Lab 6: Typed Full-Stack, Signed Media and Agents for Web Developers

An npm workspaces monorepo for the UIT S3T Lab 6 coursework: a TypeScript React 19 web app, an Express 5 API, signed media upload, realtime updates, and Model Context Protocol (MCP) tooling for agents.

Project rules are in `Agent.md` and `project-rules.md`. `TASK_DECOMPOSITION.md` is the work breakdown: Part 9 covers the in-class exercises and sprints, Parts 10 to 12 cover the homeworks.

## Status

Foundation only. The workspace root, the web and API scaffolds, linting, and the test setup exist. The exercises, sprints and homeworks are built row by row from `TASK_DECOMPOSITION.md`, so this README lists only what is in the tree. Nothing here has been checked against Firebase, MongoDB, Pusher, Cloudinary, Gemini, Sentry or a deployment.

## Layout

| Path | Purpose |
| --- | --- |
| `apps/web` | Vite, React 19 and strict TypeScript browser app |
| `apps/api` | Express 5 API, run with Node's native TypeScript support |
| `packages/*` | Shared and MCP packages, added by later rows |
| `tests/e2e` | Playwright smoke and end-to-end specs |
| `docs/evidence` | Evidence written by the author |

## Requirements

- Node.js 22.18 or newer (the API runs `.ts` files without a build step).
- npm 10 or newer.

## Commands

Run them from the repository root.

| Command | What it does |
| --- | --- |
| `npm ci` | Install the exact locked dependencies |
| `npm run dev:web` | Start the web app at http://localhost:5173 |
| `npm run dev:api` | Start the API at http://localhost:3001 (restarts on change) |
| `npm run typecheck` | Run `tsc --noEmit` in every workspace |
| `npm run lint` | Run ESLint on the whole repository |
| `npm test` | Run the Vitest projects (web in jsdom, api in node) |
| `npm run test:e2e` | Build the web app, serve it with `vite preview`, and run the Playwright specs |
| `npm run build` | Build every workspace that has a build script |

Start `dev:web` and `dev:api` in two terminals. The web dev server proxies `/api` to `http://localhost:3001`; set `VITE_DEV_API_TARGET` to change that.

The first `npm run test:e2e` needs a browser. Install it once with `npx playwright install chromium`.

## Environment

Copy `.env.example` to `.env`. The `.env` file is ignored by Git. `.env.example` lists names and empty placeholders only.

- `VITE_*` values are public: they are bundled into the browser build. Never put a secret in one.
- Everything else is server-side only: MongoDB, Pusher, Firebase Admin, Cloudinary and the Gemini key.
- A service-account JSON file stays outside Git. Point `GOOGLE_APPLICATION_CREDENTIALS` at it.

## API routes in the tree

| Route | Result |
| --- | --- |
| `GET /api/health` | `200 { "status": "ok" }`, needs no database |

## Direct media upload architecture

Media is stored in Cloudinary, not in MongoDB. Posts keep only the CDN URL. This section describes the design; the routes it names are built in the Sprint 2 rows and are not in the tree yet.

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

The signature covers the parameters the API signed (`folder` and `timestamp`, plus any other signed field the client sends). It is a hash of those parameters and the API secret, so the browser cannot choose another folder or change the timestamp without the signature failing. The API secret never leaves the server: it is not in the response, the logs or the client bundle.

### The one-hour window

Cloudinary accepts a signature for one hour after its `timestamp`. The server cannot make that shorter, so `expiresAt` is simply `timestamp + 3600`. There is no `ttl` upload parameter.

### Residual risk

The API cannot read the bytes of a direct upload. What limits abuse is the signed parameters, the client-side 5 MB and MIME check, Cloudinary's own validation, the Firebase-guarded signing route, and the URL rule in step 3. A signed-in user could still upload a file of another type that Cloudinary accepts. The small avatar route (Exercise 1.2) is the one exception that receives bytes, and it checks them itself.

## Sample data

Any person, club or post that appears in this project is synthetic sample data and is labelled as such in the interface.

## Known limits

- Realtime, upload, authentication and agent features are not built yet.
- `npm run test:e2e` has been run only against the placeholder page.
