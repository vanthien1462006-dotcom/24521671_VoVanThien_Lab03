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

## Sample data

Any person, club or post that appears in this project is synthetic sample data and is labelled as such in the interface.

## Known limits

- Realtime, upload, authentication and agent features are not built yet.
- `npm run test:e2e` has been run only against the placeholder page.
