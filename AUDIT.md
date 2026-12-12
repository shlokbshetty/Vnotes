<a id="audit-top"></a>

# VNotes Repository Audit (Phase 0 Baseline)

> [!NOTE]
> **Historical Phase 0 Baseline**: This audit was captured prior to Phase 1–5 stabilization and feature work. All findings below have since been resolved in **v2.0.0** — see [ROADMAP.md](ROADMAP.md) and [CHANGELOG.md](CHANGELOG.md).

<details open>
<summary><b>📑 Table of Contents</b></summary>

- [1. Product, Target Users & Stack](#1-product-target-users--stack)
  - [What the Product Does](#what-the-product-does)
  - [Target Users](#target-users)
  - [Current Tech Stack](#current-tech-stack)
- [2. Architecture Assessment](#2-architecture-assessment)
- [3. Broken, Stubbed, or Dead Code](#3-broken-stubbed-or-dead-code)
- [4. Security Issues (By Severity)](#4-security-issues-by-severity)
- [5. Missing Error Handling, Timeouts & Resilience](#5-missing-error-handling-timeouts--resilience)
- [6. Outdated Dependencies](#6-outdated-dependencies)
- [7. Testing & CI/CD Gaps](#7-testing--cicd-gaps)
- [8. UX & Design System Problems](#8-ux--design-system-problems)

</details>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/divider-dark.svg">
    <img alt="" src="docs/assets/divider-light.svg" width="100%">
  </picture>
</p>

## 1. Product, Target Users & Stack

### What the Product Does
**VNotes** is a full-stack voice and video note workspace built to capture browser-recorded audio (`MediaRecorder` API) or uploaded audio/video files (up to 500 MB), transcribe speech via the ElevenLabs Scribe v2 API, generate summaries/key points/action items, and organize timestamped key moments on an interactive waveform timeline.

### Target Users
- **Knowledge workers & product teams** recording meetings, standups, and design reviews who need structured takeaways and action items.
- **Engineers, researchers & students** capturing technical discussions, interviews, or lectures with timestamped bookmarks and searchable notes.
- **Creators & podcasters** working with spoken recordings who want fast transcripts, quotes, and shareable/exportable notes.

### Current Tech Stack

| Layer | Technology / Version | Notes |
| :--- | :--- | :--- |
| **Monorepo Orchestration** | npm (`npm --prefix`) + `concurrently` `8.2.2` | No npm `workspaces` configured; `package-lock.json` is listed in `.gitignore`. |
| **Backend Runtime & Framework** | Node.js (`>= 18.0.0`), Express `4.22.2`, TypeScript `5.9.3` | Entry point: `backend/src/server.ts`. |
| **Backend Middleware & Utilities** | `multer` `1.4.5-lts.2`, `cors` `2.8.5`, `express-rate-limit` `7.0.0`, `dotenv` `16.6.1`, `axios` `1.16.1`, `form-data` `4.0.5` | Plain `console` logger; no `helmet`, no schema validator (`zod`), no `pino`. |
| **Auth & Tokens** | `google-auth-library` `9.3.0`, `jsonwebtoken` `9.0.2` | Google OAuth 2.0/OIDC authorization code flow only; no email/password auth. |
| **Frontend Framework** | React `18.3.1`, React Router `6.30.3`, Vite `5.4.21`, TypeScript `5.9.3` | Entry point: `frontend/src/App.tsx`. |
| **Styling** | Tailwind CSS `3.4.19`, PostCSS `8.5.15`, Autoprefixer `10.5.0`, custom CSS files | Fragmented across 3 conflicting token/palette schemes. |
| **Persistence** | Flat JSON file (`backend/src/data/recordings.json`), local disk (`backend/uploads/`), in-memory `Map` (`backend/src/utils/sessionStore.ts`) | `.env.example` references Supabase (`SUPABASE_*`), but zero Supabase client or SQL/ORM code exists. |
| **External APIs** | Google OAuth 2.0 / JWKS, ElevenLabs Scribe v2 (`POST /v1/speech-to-text`) | Falls back to placeholder text when `ELEVENLABS_API_KEY` is unset or errors. |
| **Testing & Linting** | Vitest `4.1.8`, Supertest `7.2.2`, `fast-check` `4.8.0`, Testing Library, ESLint `8.57.1` | No browser E2E runner (Playwright) and no Prettier formatter. |

---

<p align="right"><a href="#audit-top">↑ Back to top</a></p>

## 2. Architecture Assessment

### Request & Data Flow
1. **Frontend SPA (`frontend/`)** stores the HS256 JWT and user profile in `localStorage` (`vnotes_session_token`, `vnotes_user_data`) and attaches `Authorization: Bearer <token>` headers in `frontend/src/services/api.ts`.
2. **Express API (`backend/src/server.ts`)** exposes `/health`, `/auth/*`, `/api/recordings/*`, `/api/user/*`, `/api/pricing`, and static `/uploads`.
3. **Recording Storage (`backend/src/services/recordingService.ts`)** loads `backend/src/data/recordings.json` into an in-memory array/map cache synced via `fs.statSync` and writes updates synchronously with `fs.writeFileSync`.

### Architectural Weaknesses
- **Blocking & Corruption-Prone File Persistence**: `RecordingService.writeRecordings` uses synchronous `fs.writeFileSync` without file locking or atomic write-then-rename. Concurrent uploads/transcriptions block the event loop and risk partial JSON writes or lost updates.
- **Mocked Identity Layer**: `backend/src/routes/authRoutes.ts` (`mockUserId = \`user_${userProfile.google_id}\``) and `backend/src/routes/userRoutes.ts` (`name: null`, `profile_picture_url: null`) return stubbed data with `TODO (Supabase team)` comments; there is no persisted user table.
- **Ephemeral Session Revocation**: `backend/src/utils/sessionStore.ts` stores revoked full JWT tokens in an in-memory `Map`, which is wiped on every server restart and is incompatible with multi-instance deployments. Additionally, `startPeriodicCleanup()` is never called in `backend/src/server.ts`, creating an unbounded memory leak.
- **Broken Containerization (`Dockerfile` / `docker-compose.yml`)**:
  - `backend/Dockerfile` and `frontend/Dockerfile` execute `RUN npm ci`, which fails because `package-lock.json` is excluded via `.gitignore` and not committed inside `backend/` or `frontend/`.
  - Both Dockerfiles use Node 18 Alpine (approaching/past EOL relative to Node 22 LTS).
  - `docker-compose.yml` uses the deprecated top-level `version: '3.8'` attribute, omits required runtime environment variables (`JWT_SECRET`, OAuth vars), defines an unused named `uploads` volume while bind-mounting `./backend/uploads`, and does not persist `backend/src/data`.
- **Cluttered Workspace Layout & Duplicated Shells**: `RecordingPage.tsx` and `LibraryPage.tsx` invoke `<Workspace hideSidebar ... />` wrapped inside `AppPageShell` (`SideNavBar`), leaving legacy `Sidebar.tsx` and `ListPanel.tsx` unused.

---

<p align="right"><a href="#audit-top">↑ Back to top</a></p>

## 3. Broken, Stubbed, or Dead Code

### Broken Core User Flows
1. **Edits Silently Discarded (`onUpdate={() => {}}`)**: Both `frontend/src/pages/RecordingPage.tsx` (line 153) and `frontend/src/pages/LibraryPage.tsx` (line 96) pass a no-op `onUpdate={() => {}}` to `EditorPanel`. Any title or note edits vanish on navigation/reload, and there is no backend `PATCH /api/recordings/:id` endpoint.
2. **Non-Functional Audio/Video Playback**: `frontend/src/components/Editor/EditorPanel.tsx` wires Play/Pause, skip ±10s, playback speed, volume, and waveform click-to-seek only to React state (`isPlaying`, `currentTime`, `volume`, `playbackSpeed`). There is **no `<audio>` or `<video>` element** bound to real media streams.
3. **Hardcoded Fake Transcript & AI Insights**: `EditorPanel.tsx` (lines 315–497) permanently renders fake transcript speakers (`"Jane Doe"`, `"Marcus Kane"`) and static mock AI insights (`"Sarah"`, `"Mark, CTO"`, hardcoded sentiment bars, hardcoded `45% / 30% / 25%` topic bars) for every recording regardless of its actual transcription or summary.
4. **Missing Recording & Upload Triggers in Workspace**: `frontend/src/pages/RecordingPage.tsx` defines `handleToggleRecording`, `handleFileUpload`, and a hidden `<input type="file">` (`fileInputRef`), yet renders no visible Record button or Upload button in the main workspace (`RecordingDock` only renders *after* `isRecording` is already `true`).
5. **No Logout Control in Workspace Sidebar**: `SideNavBar.tsx` displays a non-interactive user card without a menu/sign-out action, while `UserMenu.tsx` (which implements Logout) is orphaned. Meanwhile `SettingsPage.tsx` Logout only runs `localStorage.clear()` without calling `POST /auth/logout` to revoke the JWT server-side.
6. **Non-Functional Share & Export Modal**: `frontend/src/components/ShareExportModal.tsx` renders fake collaborators (`"Alex Rivera"`, `"Sarah Chen"`), fakes email invites via local state, copies the generic page URL instead of a share token link, and closes on Download without generating or downloading any file.
7. **Dead Sidebar Navigation & Hardcoded Plan Badge**: `SideNavBar.tsx` (lines 14–16, 75, 200) links `#favorites`, `#folders`, and `#archive` as empty hash anchors and hardcodes `"PRO"` / `"Pro Plan"` badges for all users.
8. **Placeholder Summary Engine**: `backend/src/services/summaryService.ts` (`generateWithElevenLabs`, lines 62–72) ignores `_apiKey` and unconditionally delegates to regex-based sentence extraction (`generateFallbackSummary`).
9. **Local-Only Settings**: `frontend/src/pages/SettingsPage.tsx` reads/writes `localStorage.getItem('vnotes_settings')` only, with no backend persistence, preferences, or account/data deletion.

### Dead / Orphan Frontend Components & Repository Clutter
Scan of non-test imports across `frontend/src` shows the following modules are never mounted by active pages:
- `frontend/src/pages/PricingModal.tsx` (0 non-test references)
- `frontend/src/components/Editor/EditorHeader.tsx` (0 non-test references)
- `frontend/src/components/RecordingCard.tsx` (0 non-test references)
- `frontend/src/components/RecordingControls.tsx` (0 non-test references)
- `frontend/src/components/TranscriptPanel.tsx` (0 non-test references)
- `frontend/src/components/UserMenu.tsx` (only referenced by unused `Workspace/Sidebar.tsx`)
- `frontend/src/components/Workspace/ListPanel.tsx` & `Sidebar.tsx` (0 non-test references)
- `frontend/src/components/Timeline/PlaybackControls.tsx` (only referenced by `Timeline.tsx`)

Repository clutter:
- `stitch_vnotes_website_redesign/` contains 16 static HTML/PNG design mockups checked into the root repository.
- Root `uploads/` exists alongside `backend/uploads/`.

---

<p align="right"><a href="#audit-top">↑ Back to top</a></p>

## 4. Security Issues (By Severity)

| Severity | Finding | Location | Impact & Remediation |
| :--- | :--- | :--- | :--- |
| **CRITICAL** | **Unauthenticated public media exposure** | `backend/src/server.ts:45-48` | `app.use('/uploads', express.static(...))` serves every uploaded audio/video file publicly with zero authentication or user ownership verification, completely bypassing `authMiddleware` tenant isolation. **Fix**: Remove public `/uploads` static serving and replace with `GET /api/recordings/:id/media` protected by auth + ownership/share-token check and Range support. |
| **CRITICAL** | **Hardcoded JWT secret fallback** | `backend/src/config/env.ts:17` | `JWT_SECRET` defaults to `'dev-256-bit-secret-key-minimum-for-hmac-sha256-token-generation'` in all environments including `production`. Anyone reading the source can forge valid session tokens for any user. **Fix**: Fail startup immediately via Zod env validation if `JWT_SECRET` is missing/weak in production (and remove static production fallback). |
| **HIGH** | **Unprotected expensive endpoints & ignored rate-limit config** | `backend/src/middlewares/rateLimiter.ts`, `backend/src/routes/recordingRoutes.ts` | Only `/auth/oauth` (5/5m) and `/auth/logout` (10/1h) are rate-limited. File uploads (`/api/recordings/upload`), ElevenLabs calls (`/transcribe`), `/summary`, and read APIs have no rate limits; `RATE_LIMIT_*` env vars documented in `backend/.env.example` are ignored. **Fix**: Add global API limiter plus strict upload/AI cost-protection limiters configured from validated env vars. |
| **HIGH** | **Missing request schema validation & spoofable upload MIME checks** | `backend/src/controllers/recordingController.ts`, `backend/src/routes/recordingRoutes.ts`, `backend/src/server.ts:38` | Request params (`id`), queries (`q`), and JSON bodies (`time`, `label`, `code`) lack Zod schema validation; `express.json()` has no payload size limit; `multer` trusts client-supplied `file.mimetype` and keeps `file.originalname` in disk filenames without sanitization or magic-byte inspection. **Fix**: Validate all inputs with Zod, enforce JSON body limits, sanitize stored filenames, and verify file magic bytes. |
| **HIGH** | **XSS-exposed JWTs & leaking session store** | `frontend/src/services/api.ts:10-25`, `backend/src/utils/sessionStore.ts` | Session JWTs live in `localStorage` (readable by any injected script); server revocation uses an unbounded in-memory `Map` because `startPeriodicCleanup()` is never called. **Fix**: Move sessions to `HttpOnly; Secure; SameSite=Lax` cookies (with persisted DB revocation/session tracking) and schedule cleanup. |
| **MEDIUM** | **Incomplete security headers & single-origin CORS** | `backend/src/server.ts:23-36` | Manually sets only 3 headers (including deprecated `X-XSS-Protection`); lacks `helmet`, CSP, HSTS, `Referrer-Policy`, and `Permissions-Policy`; CORS only parses a single `CORS_ORIGIN` string rather than an allowlist. **Fix**: Adopt `helmet` and comma-separated origin allowlist validation. |
| **MEDIUM** | **Environment variable documentation drift** | `README.md:187-210` vs `backend/src/config/env.ts` & `frontend/.env.example` | `README.md` documents wrong variable names (`FRONTEND_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_REDIRECT_URI`, `UPLOAD_DIR`, `VITE_GOOGLE_CLIENT_ID`) that do not match the codebase (`CORS_ORIGIN`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CALLBACK_URI`, `UPLOADS_DIR`, `VITE_GOOGLE_OAUTH_CLIENT_ID`). `.env` files are properly gitignored and verified absent from `git ls-files`. |
| **LOW** | **Verbose error serialization in auth logs** | `backend/src/routes/authRoutes.ts:55-59`, `backend/src/services/oauthService.ts:97-102` | Logs `JSON.stringify(error, Object.getOwnPropertyNames(error))`, which on Axios/Google client errors can expose request config, secrets, or headers in logs. **Fix**: Replace with `pino` redaction and sanitized error serialization. |

---

<p align="right"><a href="#audit-top">↑ Back to top</a></p>

## 5. Missing Error Handling, Timeouts & Resilience

- **Frontend HTTP client (`frontend/src/services/api.ts`)**: `fetch` requests have **no timeout (`AbortController`)** and **no retry/backoff** on transient network or 5xx errors. Upload failures throw a generic `'Upload failed'` discarding server error codes/messages.
- **No React `ErrorBoundary`**: `frontend/src/App.tsx` wraps lazy-loaded routes in `<Suspense>`, but any render exception or dynamic chunk load failure crashes the entire React tree without recovery UI.
- **External API calls (`backend/src/services/oauthService.ts`, `transcriptionService.ts`)**:
  - Google OAuth token exchange (`client.getToken`) and ID token verification lack explicit timeout bounds and transient retries.
  - ElevenLabs `transcribeAudio` sets a 120s timeout but performs zero retries on `429` or `5xx`, silently masking outages behind a development placeholder message inside real transcription text.
- **Logging (`backend/src/utils/logger.ts`)**: Outputs unstructured `console.*` text without request IDs, HTTP request logging middleware, log level filtering, or sensitive-field redaction.

---

<p align="right"><a href="#audit-top">↑ Back to top</a></p>

## 6. Outdated Dependencies

Measured via `npm outdated --json` across root, `backend/`, and `frontend/` at Phase 0:

<details>
<summary><b>Outdated dependency inventory captured during Phase 0</b></summary>

| Scope | Package | Audit → Latest | Notes |
| :--- | :--- | :--- | :--- |
| **Root** | `concurrently` | `8.2.2` → `10.1.0` | Major upgrade |
| **Backend** | `express` | `4.22.2` → `5.3.0` | Major upgrade (v5 async error handling & path syntax changes) |
| **Backend** | `multer` | `1.4.5-lts.2` → `2.5.0` | Major upgrade (1.x has historical security/maintenance deprecations) |
| **Backend** | `google-auth-library` | `9.3.0` → `11.4.0` | Major upgrade |
| **Backend** | `express-rate-limit` | `7.0.0` → `8.7.6` | Major upgrade |
| **Backend** | `dotenv` | `16.6.1` → `18.0.10` | Major upgrade |
| **Backend** | `axios` / `form-data` / `jsonwebtoken` / `supertest` | `1.16.1`/`4.0.5`/`9.0.2`/`7.2.2` → `1.22.0`/`4.0.7`/`9.0.3`/`7.3.2` | Minor/patch updates |
| **Backend** | `eslint` / `@typescript-eslint/*` | `8.57.1` / `6.21.0` → `10.16.0` / `8.75.0` | ESLint v8 is EOL; migrate to flat config |
| **Backend** | `typescript` / `vitest` / `fast-check` | `5.9.3` / `4.1.8` / `4.8.0` → `7.0.2` / `5.1.2` / `4.11.0` | Check TypeScript / Vitest ecosystem compatibility |
| **Backend** | `@types/node` / `@types/express` / `@types/multer` | `20.19.41`/`4.17.25`/`1.4.13` → `26.6.12`/`5.0.6`/`2.3.0` | Align `@types/node` to target LTS & Express/Multer v5/v2 |
| **Frontend** | `react` / `react-dom` | `18.3.1` → `19.3.1` | Major upgrade + `@types/react*` `19.x` |
| **Frontend** | `react-router-dom` | `6.30.3` → `7.18.7` | Major upgrade |
| **Frontend** | `vite` / `@vitejs/plugin-react` | `5.4.21` / `4.7.0` → `8.4.2` / `6.3.1` | Major upgrade |
| **Frontend** | `tailwindcss` / `postcss` / `autoprefixer` | `3.4.19`/`8.5.15`/`10.5.0` → `4.3.5`/`8.5.34`/`10.7.1` | Tailwind v4 CSS-first config migration |
| **Frontend** | `eslint` / `eslint-plugin-react-hooks` / `eslint-plugin-react-refresh` | `8.57.1`/`4.6.2`/`0.4.26` → `10.16.0`/`7.1.1`/`0.5.8` | ESLint flat config migration |
| **Frontend** | `vitest` / `jsdom` / `@testing-library/jest-dom` | `4.1.8` / `29.1.1` / `6.9.1` → `5.1.2` / `31.2.0` / `8.0.0` | Align Testing Library + Vitest versions |

</details>

Missing foundational tooling: `prettier`, `husky`, `lint-staged`, `zod`, `helmet`, `pino`, Playwright (`@playwright/test`), and a real database driver.

---

<p align="right"><a href="#audit-top">↑ Back to top</a></p>

## 7. Testing & CI/CD Gaps

- **No Real Browser E2E Tests**: `npm run test:e2e` runs a backend HTTP script (`backend/tests/e2e.workflow.test.ts`), not Playwright browser tests. No core UI flows (auth, capture/upload, playback, editing, filtering, settings, responsive/theme) are tested end-to-end in a browser.
- **Critical Frontend & Backend Gaps**: Complex interactive components (`EditorPanel.tsx`, `RecordingDock.tsx`, `Workspace.tsx`, `RichEditor.tsx`, `LibraryPage.tsx`) lack unit/integration coverage; error boundaries and 404 routes do not exist.
- **CI Workflow Gaps (`.github/workflows/test.yml`)**:
  - Named `test.yml` instead of `ci.yml` and triggers on `develop` in addition to `main`.
  - Uses `npm install` without lockfiles or dependency caching (`package-lock.json` is gitignored).
  - Lacks Prettier format verification, Playwright E2E testing, and root-level unified checks.
- **Missing Automation & Repository Files**:
  - No `.github/dependabot.yml` (npm across root/`backend`/`frontend` + `github-actions`).
  - No CodeQL security scanning workflow.
  - No Husky / `lint-staged` pre-commit hooks.
  - `README.md` has static shield badges rather than live CI/CodeQL status badges, and links `LICENSE`, `CONTRIBUTING.md`, and `CHANGELOG.md` which are absent from the repository root (`CONTRIBUTING.md` and `CHANGELOG.md` are tucked inside `docs/`, and no `LICENSE` file exists anywhere).

---

<p align="right"><a href="#audit-top">↑ Back to top</a></p>

## 8. UX & Design System Problems

- **Conflicting Theme Token Systems Break Light Mode**: Three incompatible styling systems coexist:
  1. CSS custom properties (`--surface-page`, `--ink-primary`, `--accent-surface`) in `frontend/src/styles/theme.css` (used on Landing/Login/Pricing).
  2. Material/surface classes (`bg-surface`, `text-on-surface`, `bg-primary`) in `SideNavBar.tsx` and `EditorPanel.tsx`.
  3. Legacy dark-only Tailwind classes (`bg-surface-0`, `text-neutral-50`, `bg-neutral-800`, `text-neutral-400`) in `SettingsPage.tsx`, `HelpPage.tsx`, and `TranscriptPanel.tsx`, producing broken contrast or dark blocks in Light Mode.
- **Missing Standard Product States & UX Flows**:
  - No **404 Not Found** fallback route (`<Route path="*" />`) and no **500 Error Boundary** screen.
  - Plain text loading labels instead of skeleton loaders; no toast notifications for saves, copies, uploads, or errors.
  - No search filtering/sorting beyond basic text query (`?q=`), no folders/favorites/tags views, and no email/password onboarding or self-service account/data management.
  - No About, Privacy Policy, or Terms of Service pages, no feedback/bug-report flow, and no usage limits/plan messaging.

<p align="right"><a href="#audit-top">↑ Back to top</a></p>
