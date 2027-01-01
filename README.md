# GitHub Rewind 2026

An interactive, Quorum-inspired 3D annual GitHub storytelling experience covering strictly **January 1, 2026 – December 31, 2026 (UTC)**. Connect a GitHub account via minimal read-only OAuth (`read:user`), explore your verified 2026 activity inside a 27-piece cobalt-glass 3D cube, inspect deep analytics and a locally generated Developer Story Yearbook, and export crisp A4 PDFs, high-resolution PNG pages, and shareable social highlight cards.

## Architecture

- **Frontend (`src/`)**: React 19 + TypeScript + Vite 8 + Tailwind CSS 4 + Three.js WebGL scene (`CobaltCubeScene`), lazy-loaded storytelling, identity, analytics, yearbook, and export sections.
- **Backend (`server.ts`, `api/index.ts`, `server/`)**: Shared Express application factory (`server/app.ts`) used by both the local/Node.js server (`server.ts`, mounting Vite middleware in dev or serving `dist/` in production) and the Vercel Serverless entry point (`api/index.ts`). Handles GitHub OAuth Authorization Code flow, persistent Upstash Redis sessions (fail-closed in production/Vercel), atomic single-use OAuth state consumption (`GETDEL`), atomic Lua rate limiting, security headers, and strict 2026 UTC GitHub REST + GraphQL collection/normalization.
- **Export Pipeline (`src/utils/`)**: Single-source-of-truth report model (`rewindReportModel.ts`) driving vector A4 PDF exports (`jsPDF`), multi-page high-resolution PNG exports, and 5 shareable 1200×630 PNG social cards — all rendered client-side with zero token or secret exposure.
- **Local Narrative Engine (`src/utils/developerStoryEngine.ts`)**: Generates deterministic, evidence-backed chapter narratives and insights directly from verified 2026 GitHub data with explicit disclosure (no external paid AI API calls required).

## Technology Stack

- **UI & Styling**: React 19, TypeScript, Tailwind CSS 4, Lucide icons
- **3D Rendering**: Three.js (`RoundedBoxGeometry`, `RoomEnvironment`, adaptive DPR, offscreen/reduced-motion pausing)
- **Exports**: `jsPDF` (vector A4 PDF), HTML5 Canvas (high-res PNG & social cards)
- **Server**: Node.js 22+, Express 4, `cookie-parser`, `dotenv`, `tsx`
- **Session Store**: Upstash Redis REST API via native `fetch` (zero extra dependencies, SHA-256 hashed keys, atomic `GETDEL` state replay prevention, atomic Lua rate limiting; local dev fallback strictly disabled in production and on Vercel)
- **Testing**: `node:test` + `tsx` unit and integration tests (8 test suites)
- **Tooling**: Vite 8, TypeScript

## Features (Phases 1–8)

1. **GitHub OAuth & Data Scope**: Read-only `read:user` popup OAuth with browser-bound CSRF state, `HttpOnly; Secure; SameSite=None` cookies, origin validation, rate limiting, and zero token exposure to the browser.
2. **Verified 2026 Activity Collection**: Strict `2026-01-01T00:00:00Z`–`2026-12-31T23:59:59Z` UTC filtering across GraphQL `contributionsCollection`, `contributionCalendar`, Search API PRs/issues, repositories created in 2026, repository language bytes (up to 12 most recent public repos), and recent public events (marked partial).
3. **Interactive 27-Piece 3D Cube**: Three horizontal layers of 9 cobalt-glass pieces (Commits, PRs & Reviews, Issues & Repos) with hover elevation, layer focus, split/reassemble, orbital drag, and WebGL fallback.
4. **Cinematic 8-Chapter Story**: Interactive documentary scenes revealing identity, coding year, contribution heatmap, PRs, issues, repositories, personality, and final reveal.
5. **Developer Identity**: Profile snapshot (clearly separated from 2026 historical metrics), evidence-backed personality traits, language breakdown, repository highlights, and verified achievements.
6. **Complete Report & Exports**: Dedicated preview, toggleable **6-page Yearbook PDF/PNG** vs **5-page Report PDF/PNG**, circular-cropped avatar (or monogram fallback), and 5 downloadable 1200×630 social cards.
7. **Advanced Analytics**: Averages, streaks, weekday vs weekend split, monthly consistency, longest inactive gap, repository intelligence, and collaboration funnels.
8. **AI-Powered Developer Story & Yearbook**: Seven-chapter interactive narrative stage, 7 evidence-backed insight cards, multi-trait evolution, chronological 2026 repository timeline, and `"THIS WAS YOUR 2026 IN CODE."` closing reveal with Replay & Download.

## Screenshots

Screenshots are captured during browser verification in development (desktop `1440×900`, tablet `1024×768`, and mobile `390×844`) covering the 3D hero, expanded layers, heatmap, cinematic story, developer identity, deep analytics, Yearbook story stage, report preview, and social cards. Add your preferred exported screenshots to a `docs/screenshots/` folder when publishing your repository.

## Local Installation

**Prerequisites**: Node.js `>= 22.0.0`, npm (or Bun).

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your GitHub OAuth credentials:
   ```bash
   cp .env.example .env
   ```
3. Run the development server (port `3000`):
   ```bash
   npm run dev
   ```
4. Build and run in production mode:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```
5. Run type-checking and unit tests:
   ```bash
   npm run lint
   npx tsx --test server/githubData.test.ts server/sessionStore.test.ts src/scene/cubeMath.test.ts src/utils/rewindInsights.test.ts src/utils/developerIdentity.test.ts src/utils/rewindReportModel.test.ts src/utils/deepAnalytics.test.ts src/utils/developerStoryEngine.test.ts
   ```

## Environment Variables

Configure these 6 server-side variables in your hosting environment (never prefix secrets with `VITE_`):

| Variable | Required | Description |
| --- | --- | --- |
| `GITHUB_CLIENT_ID` | Yes | Client ID from your GitHub OAuth App. |
| `GITHUB_CLIENT_SECRET` | Yes | Client Secret from your GitHub OAuth App (server-side only). |
| `APP_URL` | Yes | Canonical public HTTPS origin of the app without a trailing slash (used to build the OAuth `redirect_uri` and enforce CSRF `Origin` checks). Injected automatically in AI Studio. |
| `GITHUB_TARGET_USERNAME` | Optional | Default target GitHub username (defaults to `codeambarish-hash`). |
| `UPSTASH_REDIS_REST_URL` | Yes (Production / Vercel) | HTTPS REST endpoint URL for your Upstash Redis database. Required in production and on Vercel (fails closed if missing or non-HTTPS). |
| `UPSTASH_REDIS_REST_TOKEN` | Yes (Production / Vercel) | Server-side REST token for Upstash Redis (never exposed to the browser or logs). |

> Note: Local non-production development (`NODE_ENV !== "production"` and `VERCEL !== "1"`) may omit both Upstash Redis variables to use an in-memory dev store. Partial configuration or missing Redis credentials in production/Vercel always fail closed with HTTP `503`. No `GEMINI_API_KEY` is used by this application; Phase 8 narratives run deterministically from verified GitHub data.

## GitHub OAuth Setup

1. Open [GitHub Developer Settings](https://github.com/settings/developers) and create an OAuth App.
2. Add your exact Authorization callback URLs:
   - **Development**: `https://<your-dev-domain>/auth/callback`
   - **Production / Shared**: `https://<your-production-domain>/auth/callback`
   - **AI Studio Preview (this workspace)**:
     - Dev: `https://ais-dev-x4fd56qsyn2e7v3zbv4yqd-154110705462.asia-southeast1.run.app/auth/callback`
     - Shared: `https://ais-pre-x4fd56qsyn2e7v3zbv4yqd-154110705462.asia-southeast1.run.app/auth/callback`
3. Set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` in your host's secrets manager (AI Studio **Settings > Secrets** or your cloud provider's env vars).
4. Keep the requested scope minimal (`read:user` — public profile and public contributions only).

## API Endpoints

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Readiness probe (`200 ok` when session store is configured, `503 degraded` when unconfigured; exposes `sessionStore.mode` and `configured` only, never secrets). |
| `GET` | `/api/auth/status` | Public | Safe config/connection status (never returns tokens, Redis credentials, or secrets). |
| `GET` | `/api/auth/url` | Public | Mints single-use browser-bound CSRF state in Upstash Redis and returns GitHub authorize URL. |
| `GET` | `/auth/callback` & `/auth/callback/` | OAuth State | Atomically consumes state via `GETDEL`, validates nonce cookie, exchanges code server-side, rotates session, sets `HttpOnly` session cookie. |
| `POST` | `/api/auth/logout` | Origin + Cookie | Revokes session in persistent store and clears session cookie. |
| `POST` | `/api/github/collect` | Origin + Session | Collects, filters (2026 UTC), deduplicates, persists, and returns activity (coalesces duplicate concurrent calls per warm instance). |
| `GET` | `/api/github/activity` | Session | Returns the session's latest validated 2026 activity report from the persistent store. |

## API Limitations

- **Public-Only Scope (`read:user`)**: Private repository commits, private PRs/issues, and restricted contributions are excluded by design and disclosed in the UI and exported reports.
- **GitHub Search API Cap**: Search endpoints cap results at 1,000 items per query (tracked via `pagination.completed` and marked `partial` if capped).
- **Public Events API Retention**: GitHub retains only recent public events (typically up to 90 days / 300 events), so non-contribution events are always marked `partial`.
- **Snapshot vs Historical Data**: Repository stars, forks, open issues, followers, and following reflect current point-in-time snapshots — not historical 2026 year-end totals.
- **Language Byte Breakdown**: Fetched for up to the 12 most recent public 2026 repositories to stay well within GitHub REST rate limits.

## Deployment Instructions

### Vercel Serverless Deployment (Ready for Configuration)
`vercel.json` and `api/index.ts` are configured to run the shared Express backend (`server/app.ts`) as a Vercel Serverless Function (`maxDuration: 30`) alongside the Vite static build (`dist/`), with rewrites for `/api/*`, `/auth/callback`, and `/auth/callback/`.

1. **Provision Upstash Redis**: Create a Redis database at [Upstash Console](https://console.upstash.com/) and copy the HTTPS REST URL and token.
2. **Import the repository in Vercel** (framework preset: **Vite**, build command: `npm run build`, output directory: `dist`).
3. **Configure all 6 environment variables** in Vercel Project Settings → Environment Variables:
   - `GITHUB_CLIENT_ID`
   - `GITHUB_CLIENT_SECRET`
   - `APP_URL` (your exact `https://<project>.vercel.app` or custom domain, no trailing slash)
   - `GITHUB_TARGET_USERNAME` (optional; defaults to `codeambarish-hash`)
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
4. **Update your GitHub OAuth App** Authorization callback URL to `https://<your-vercel-domain>/auth/callback`.
5. **Verify readiness** after deployment by checking `GET https://<your-vercel-domain>/api/health` returns `200` with `"sessionStore": { "mode": "upstash-redis", "configured": true }`.

### Single-Instance Node.js Host (Cloud Run / Railway / Render / Fly.io)
1. Ensure Node.js `>= 22` is installed.
2. Run `npm run build`.
3. Set `NODE_ENV=production` and the 6 environment variables above (including `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, since production always fails closed without persistent session storage).
4. Start with `npm start` (`node server.ts`).
5. Register `https://<your-domain>/auth/callback` in your GitHub OAuth App.

## Security Notes

- GitHub OAuth `client_secret`, user `access_token`, and Upstash Redis credentials remain strictly server-side and never appear in frontend JS, browser storage, console logs, PDFs, PNGs, or social cards.
- All Redis keys (`ghr:state:*`, `ghr:session:*`, `ghr:rl:*`) are SHA-256 hashed so raw session IDs and OAuth states are never stored as plaintext Redis keys.
- OAuth uses cryptographically random single-use `state` consumed atomically via Redis `GETDEL`, bound to an `HttpOnly; Secure; SameSite=None` nonce cookie (SHA-256 + constant-time comparison) to prevent replay across concurrent serverless instances.
- Sessions rotate on login, enforce a 7-day TTL (and automatic deletion on expiration or `401` upstream revocation), and fail closed in production/Vercel when Redis is missing, partial, or unreachable.
- Oversized collected activity reports (> 900 KB serialized) omit the cached report from the Redis session value rather than failing the login/session write.
- Cookie-authenticated `POST` endpoints require an exact `Origin` header match against `APP_URL`.
- Outbound GitHub API requests enforce an `https://api.github.com` allowlist and 12-second timeout; token exchange enforces a 12-second timeout; Upstash Redis requests enforce HTTPS and an 8-second timeout.
- External URLs from GitHub payloads and user profile websites are validated to allow strictly `http:` / `https:` schemes.
- Security headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, production HTTPS `Strict-Transport-Security`, and `Cache-Control: no-store, private` on `/api/*` and `/auth/callback`) are enabled without `X-Frame-Options` so iframe preview works cleanly.
- Atomic Lua-backed per-IP and per-session rate limits protect auth and collection endpoints across serverless instances.

## Known Limitations

- **Live External Verification Pending Credentials**: Live GitHub OAuth sign-in, live Upstash Redis connectivity, and live Vercel deployment cannot be executed until real credentials are configured in the target environment.
- **Bundle Size**: The main client bundle includes Three.js (`~1.1 MB` minified / `~298 kB` gzipped), while secondary sections and the report/PDF generator are lazy-loaded into separate chunks.
- **No Automated Cloud Deployment**: Deployment is intentionally paused pending user review and approval.
