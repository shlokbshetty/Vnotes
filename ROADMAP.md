<a id="roadmap-top"></a>

# VNotes Market-Readiness Roadmap

This roadmap tracks **VNotes** from its Phase 0 prototype baseline ([AUDIT.md](AUDIT.md)) to a reliable, secure, market-ready **v2.0.0** product across five completed phases.

> [!NOTE]
> **Implementation note**: In Phase 3, SQLite moved from `better-sqlite3` to Node.js built-in `node:sqlite`, and password hashing uses standard-library `crypto.scrypt` to eliminate native C++ build dependencies.

<details open>
<summary><b>📑 Table of Contents</b></summary>

- [Architectural Defaults & Key Decisions](#architectural-defaults--key-decisions)
- [Phase 0 — Audit & Plan (Completed)](#phase-0--audit--plan-completed)
- [Phase 1 — Update & Stabilize (Completed)](#phase-1--update--stabilize-completed)
- [Phase 2 — GitHub Automation (CI, Tests, Dependabot) (Completed)](#phase-2--github-automation-ci-tests-dependabot-completed)
- [Phase 3 — Market-Ready Product Features [Completed]](#phase-3--market-ready-product-features-completed)
- [Phase 4 — UI Overhaul [Completed]](#phase-4--ui-overhaul-completed)
- [Phase 5 — Production Readiness [Completed]](#phase-5--production-readiness-completed)

</details>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/divider-dark.svg">
    <img alt="" src="docs/assets/divider-light.svg" width="100%">
  </picture>
</p>

## Architectural Defaults & Key Decisions

To keep execution moving smoothly, the following sensible defaults apply unless adjusted before Phase 1:

1. **Database & Persistence**: **SQLite (`better-sqlite3` with repository abstraction & SQL migrations) for zero-config local development, tests, and single-node Docker**, paired with a database configuration abstraction designed to swap cleanly to PostgreSQL/Supabase in multi-instance production. Replaces flat `recordings.json`, eliminates mocked user profiles, and persists users, sessions/revocations, password reset tokens, recordings, key moments, folders, share links, preferences, usage metrics, and feedback.
2. **Authentication & Sessions**: Support **Email + Password registration/login** (`bcryptjs` hashing, Zod validation, expiring password-reset tokens) alongside existing **Google OAuth 2.0/OIDC**. Issue JWT sessions in **`HttpOnly; Secure (prod); SameSite=Lax` cookies** (with Bearer header fallback for programmatic API/E2E clients) backed by DB session revocation.
3. **Media Storage & Access Control**: Store uploads on configurable disk storage (`UPLOADS_DIR`, Docker volume-mounted) and serve media exclusively through authenticated `GET /api/recordings/:id/media` (or valid `/api/share/:token/media`) endpoints with HTTP Range (`206 Partial Content`) support for instant seeking—never public static `/uploads`.
4. **Hosting & Deployment**: Multi-stage Docker builds (`backend` on Node 22 LTS Alpine, `frontend` served via Nginx with API reverse proxy), updated `docker-compose.yml` for local full-stack runs, plus deployment manifests (`render.yaml` / `fly.toml`) and CI release verification.
5. **Privacy-Friendly Analytics**: Plausible/Umami-compatible lightweight `useAnalytics` / `trackEvent` hook configured via `VITE_ANALYTICS_DOMAIN` and `VITE_ANALYTICS_SRC`, respecting Do Not Track (`navigator.doNotTrack === '1'`) and cleanly operating as a no-op when unconfigured.
6. **Brand & Design System**: Preserve and elevate VNotes' warm editorial-studio identity (Obsidian dark surface + warm alabaster light mode, refined electric indigo/slate accent, serif editorial display headings + crisp sans UI + tabular monospace timecodes) consolidated into one Tailwind + CSS-variable token layer.
7. **Dependency Upgrade Policy**: Commit npm lockfiles and upgrade dependencies across root, `backend/`, and `frontend/` to current stable releases verified to pass Node 22 LTS + Express + React + Vite + Tailwind + ESLint + Vitest + TypeScript compilation cleanly without breaking toolchains.
8. **Clutter Cleanup**: Remove static mockup directory (`stitch_vnotes_website_redesign/`) and stray root `uploads/` test files during Phase 1 dead-code cleanup (confirming no application code depends on them).

---

<p align="right"><a href="#roadmap-top">↑ Back to top</a></p>

## Phase 0 — Audit & Plan *(Completed)*

- [x] Read full repository structure, backend/frontend source, configs, CI, Docker, and dependency manifests.
- [x] Document architecture, dead/broken features, security vulnerabilities, outdated packages, test gaps, and UX issues in [AUDIT.md](./AUDIT.md).
- [x] Propose VNotes-specific features and concrete execution plan in [ROADMAP.md](./ROADMAP.md).
- [x] **Gate**: Approved to proceed into Phase 1.

---

<p align="right"><a href="#roadmap-top">↑ Back to top</a></p>

## Phase 1 — Update & Stabilize *(Completed)*

- **Dependencies & Lockfiles**
  - [x] Remove `package-lock.json` exclusions from `.gitignore` and generate clean lockfiles so `npm ci` and CI caching work deterministically.
  - [x] Upgrade root (`concurrently`), backend (`express`, `multer`, `google-auth-library`, `express-rate-limit`, `dotenv`, `axios`, `eslint`, `@typescript-eslint/*`, `vitest`, `typescript`, `@types/*`), and frontend (`react`, `react-dom`, `react-router-dom`, `vite`, `@vitejs/plugin-react`, `tailwindcss`, `eslint`, `vitest`, `jsdom`, `@testing-library/*`) packages to current stable versions and migrate breaking APIs/configs.
- **Environment & Secrets Hygiene**
  - [x] Introduce Zod-validated environment configuration in `backend/src/config/env.ts`; **remove hardcoded `JWT_SECRET` fallback** and fail fast on startup in production if required secrets are missing or weak.
  - [x] Align `.env.example`, `backend/.env.example`, and `frontend/.env.example` variable names (`CORS_ORIGIN`, `GOOGLE_OAUTH_*`, `UPLOADS_DIR`, `RATE_LIMIT_*`, `VITE_*`) and fix `scripts/preflightCheck.js`.
  - [x] Verify no `.env` files or secrets exist in git history/tracked files.
- **Security & Backend Hardening**
  - [x] Remove unauthenticated `app.use('/uploads', express.static(...))` in `backend/src/server.ts`; add authenticated `GET /api/recordings/:id/media` streaming endpoint with ownership check and Range headers.
  - [x] Add `zod` request validation middleware (params, queries, JSON bodies), set explicit `express.json({ limit: '1mb' })` limit, sanitize upload filenames, and verify audio/video magic bytes on upload.
  - [x] Add global API rate limiter plus stricter tiered rate limiters for auth, upload, and AI endpoints wired to `RATE_LIMIT_*` env vars.
- **Structured Logging & Resilience**
  - [x] Replace `console` logger with `pino` + `pino-http` featuring log levels, request IDs, and automatic redaction of `authorization`, `cookie`, and token fields; clean sensitive `JSON.stringify(error)` logs in `authRoutes.ts` and `oauthService.ts`.
  - [x] Add timeouts and bounded retries with exponential backoff (`oauthService.ts`, `transcriptionService.ts`, and `frontend/src/services/api.ts` using `AbortController`).
  - [x] Add top-level React `ErrorBoundary` and standardized API error normalization across frontend hooks/views.
- **Code Hygiene, Formatting & Linting**
  - [x] Remove confirmed dead/orphan components (`PricingModal.tsx`, unused legacy shells `Workspace/Sidebar.tsx`, `ListPanel.tsx`, etc.) or consolidate reusable pieces, and clean `stitch_vnotes_website_redesign/` + stray root `uploads/` test artifact.
  - [x] Add Prettier config (`.prettierrc`, `.prettierignore`, `format` / `format:check` scripts) and flat ESLint config across root/backend/frontend; format & lint with zero warnings.
- **Phase 1 Verification**: `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`, and `npm run build` all pass cleanly.

---

<p align="right"><a href="#roadmap-top">↑ Back to top</a></p>

## Phase 2 — GitHub Automation (CI, Tests, Dependabot) *(Completed)*

- **Continuous Integration (`.github/workflows/ci.yml`)**
  - [x] Create `.github/workflows/ci.yml` triggered on every `push` and `pull_request` to `main` (retiring legacy `test.yml`).
  - [x] Configure Node 22 LTS setup with npm lockfile caching and deterministic `npm ci`.
  - [x] Run strict sequential/parallel quality gates: `lint`, `format:check`, `typecheck`, backend & frontend unit/integration tests, production builds, and Playwright E2E tests—failing the workflow on any error.
- **Security Scanning & Dependency Automation**
  - [x] Add `.github/dependabot.yml` with weekly updates covering npm ecosystems (root, `backend/`, `frontend/`) AND `github-actions`, grouping minor and patch PRs to reduce noise.
  - [x] Add `.github/workflows/codeql.yml` analyzing `javascript-typescript` on push to `main`, PRs to `main`, and a weekly schedule.
- **Pre-Commit Hooks**
  - [x] Configure `husky` + `lint-staged` on root `.husky/pre-commit` to run ESLint, Prettier check, and fast affected tests before each commit.
- **Comprehensive Test Suite**
  - [x] Unit tests: transcription, summary, auth/JWT/password hashing, Zod validators, rate limiters, API client retry/timeout, waveform/formatters (all external APIs cleanly mocked).
  - [x] Integration tests: Supertest suites covering auth, recordings CRUD, upload validation, authenticated media Range streaming, key moments, share tokens, usage limits, settings, and feedback. *(Note: core API integration expanded; Phase 3 routes added alongside their features.)*
  - [x] End-to-End tests (**Playwright**): real browser flows across auth/login, recording/upload in workspace, media playback & seeking, note editing & saving, search/filtering, export/share, settings, dark/light toggle, and 404 recovery. *(Core E2E suite added; Phase 3/4 features extend these specs as implemented.)*
- **Status Badges**
  - [x] Add live GitHub Actions CI and CodeQL badges to `README.md`.
- **Phase 2 Verification**: All lint, format, typecheck, unit, integration, build, and Playwright E2E checks pass locally.

---

<p align="right"><a href="#roadmap-top">↑ Back to top</a></p>

## Phase 3 — Market-Ready Product Features [Completed]

### VNotes-Specific Features (What Paying Users Expect)
- [x] 1. **Real Synchronized Audio/Video Player & Waveform Seeking**: Bound `<audio>`/`<video>` playback inside `EditorPanel.tsx` to play authenticated `/api/recordings/:id/media` streams with working Play/Pause, ±10s skip, playback rate (`0.5x–2x`), volume control, keyboard shortcuts (`Space`, `ArrowLeft`/`ArrowRight`), clickable waveform scrubbing, and key moment timestamp jumps.
- [x] 2. **Real Workspace Capture & Persistent Editing**: Added visible **Record** (`MediaRecorder` with live timer & `RecordingDock`) and **Upload** (button + drag-and-drop) controls in the workspace; implemented `PATCH /api/recordings/:id` with auto-save indicators for title, notes, tags, folder, favorite, and archive state; wired real `Transcribe` & `Generate Summary` actions per recording and removed all hardcoded `"Jane Doe"` / `"Marcus Kane"` / fake insights mockups.
- [x] 3. **Folders, Favorites, Tags & Archive**: Implemented `folders` CRUD, favorite toggles, custom tags, and archive views—wiring up the sidebar navigation links (`Favorites`, `Folders`, `Archive`).
- [x] 4. **Interactive Key Moments on Waveform**: Full add/delete/seek of timestamped Key Moments per recording.
- [x] 5. **Real Multi-Format Export & Tokenized Share Links**: Replaced the stubbed `ShareExportModal` download button with real client-side exports (`.md`, `.txt`, `.json`, `.csv`, print-friendly PDF), plus revocable read-only shareable links (`/share/:token`) with optional expiry.
- [x] 6. **Usage Metering & Plan Enforcement**: Track monthly transcription minutes, saved recordings count, and storage bytes per user against `free` / `pro` / `enterprise` tiers (`PLAN_LIMITS`), surfacing live usage bars and upgrade prompts / 402 `PLAN_LIMIT_EXCEEDED` messaging.

### Standard SaaS Product Features
- [x] 7. **Database Persistence Layer**: Migrated storage from `recordings.json` and mocked user objects to SQLite (`node:sqlite`, WAL + FK pragmas, tables `users`, `revoked_sessions`, `password_resets`, `folders`, `recordings`, `share_links`, `feedback`).
- [x] 8. **Complete Authentication**: Added Email + Password signup/login (`POST /auth/register`, `POST /auth/login`), Forgot/Reset Password & Change Password flows (`/forgot-password`, `/reset-password`), Google OAuth 2.0 parity, `HttpOnly` `vnotes_session` cookie + Bearer JWT session handling, and a real Logout action in `SideNavBar` + `SettingsPage`.
- [x] 9. **User Dashboard & History (`/dashboard`)**: Welcome summary, usage quota progress cards, recent recordings activity list, and quick Record / Library / Settings CTAs.
- [x] 10. **Settings Page (`/settings`, Backend-Synced)**: Profile editing, audio/AI preferences (`defaultLanguage`, `autoTranscribe`, `defaultPlaybackSpeed`), theme selection, password update, full JSON data export, analytics opt-out, and confirmed self-service **Delete Account & All Data**.
- [x] 11. **First-Time User Onboarding**: 3-step interactive onboarding checklist persisted per user (`onboarding_completed`) with dismiss/complete action.
- [x] 12. **Advanced Search, Filtering & Sorting**: Full-text search across titles, notes, transcripts, and summaries, combined with filters (All / Audio / Video, Transcribed / Pending, Folder, Favorites, Archive, Tag) and sorting (Newest, Oldest, Duration, Alphabetical).
- [x] 13. **In-App Toast Notification System (+ Email Hooks)**: Accessible toast stack (`ToastProvider`) and `emailService` for welcome and password reset emails.
- [x] 14. **In-App Feedback & Bug-Report Button**: Accessible `FeedbackModal` reachable from `SideNavBar` and `HelpPage` saving user feedback/bug reports to `POST /api/feedback`.
- [x] 15. **Public Marketing & Legal Pages**: Landing Page (`/`, `/welcome`), About (`/about`), Pricing (`/pricing`), Privacy Policy (`/privacy`), and Terms of Service (`/terms`).
- [x] 16. **Privacy-Friendly Analytics Hook**: `trackEvent()` + SPA route tracker supporting Plausible/Umami config while honoring Do Not Track and user opt-out.

- [x] **Phase 3 Verification**: Full unit, API integration, and Playwright E2E coverage across all new features; clean lint, format, build, and typecheck.

---

<p align="right"><a href="#roadmap-top">↑ Back to top</a></p>

## Phase 4 — UI Overhaul [Completed]

- [x] **Unified Design System**: Coherent CSS-variable + Tailwind token architecture (`theme.css`, `index.css`) covering surfaces, inks, hairline/strong borders, radii, elevation shadows, and semantic status tokens.
- [x] **Reusable Component Primitives (`frontend/src/components/ui/`)**: Built typed, accessible components: `Button`, `Card`, `Input`, `Modal`, `Tabs`, `Badge`, `Toast`, `Table`, `Skeleton`, and `EmptyState`.
- [x] **End-to-End Screen Consistency**: Applied shared primitives and semantic tokens consistently across Workspace, Editor, SideNavBar, RecordingsList, Dashboard, Pricing, Public Share, Feedback, Settings, and Auth screens.
- [x] **Loading, Empty & Error States**: Added shimmer `Skeleton` loaders, `EmptyState` views, friendly **404 Not Found** (`NotFoundPage`), and styled **500 Error Boundary** recovery view.
- [x] **Dark & Light Mode Parity**: Semantic surface/ink/border CSS variables verified across both light and dark modes.
- [x] **Responsive & Accessible (WCAG AA)**: Mobile single-column stacking for `Workspace` (`< 768px`), responsive modal height scrolling (`max-h-[90vh]`), keyboard navigation (`Tabs` arrow keys, `Modal` Escape/focus restore), visible focus rings, and `prefers-reduced-motion` support.
- [x] **Micro-Interactions**: Tactile button press scale, hover borders, panel transitions, and drag-and-drop highlight feedback.
- [x] **Phase 4 Verification**: Full UI primitive unit tests, 404 tests, Playwright 404 + mobile viewport checks, and clean `npm run ci` + `npm run test:playwright`.

---

<p align="right"><a href="#roadmap-top">↑ Back to top</a></p>

## Phase 5 — Production Readiness [Completed]

- **Containerization & Local Stack**:
  - [x] Fix and harden multi-stage `backend/Dockerfile` and `frontend/Dockerfile` (Node 22 LTS Alpine, non-root `node` user, deterministic `npm ci`, Nginx SPA + reverse proxy in frontend image).
  - [x] Update `docker-compose.yml` (remove deprecated `version`, add persistent named volumes for SQLite DB & uploads, pass env config cleanly, verify `/ready` & `/` healthchecks).
- **Deployment Configuration**:
  - [x] Add `render.yaml` infrastructure blueprint plus `.github/workflows/docker-build.yml` image build verification on push/PR to `main`.
- **Production Security Hardening**:
  - [x] Integrate `helmet` with tuned Content-Security-Policy, HSTS, `Referrer-Policy`, and `Permissions-Policy`.
  - [x] Lock down CORS via strict origin allowlist from env; ensure `HttpOnly` cookies enforce `Secure` and `trust proxy` handling behind reverse proxies.
- **Health & Readiness Probes**:
  - [x] Enhance `/health` (liveness) and `/ready` (checks SQLite DB read/write, uploads directory writability, version, and uptime).
- **SEO & Web Metadata**:
  - [x] Add complete SEO meta tags, Open Graph + Twitter card tags, custom SVG favicon, generated `og-image.svg`, `robots.txt`, `sitemap.xml`, and `manifest.webmanifest`.
- **Documentation & Repository Governance**:
  - [x] Rewrite root `README.md` with clear feature overview, Mermaid architecture diagram, setup, accurate environment variable reference, testing commands, and deployment guide.
  - [x] Promote and update `CONTRIBUTING.md`, `LICENSE` (MIT), and `CHANGELOG.md` at the repository root.
- [x] **Phase 5 Verification**: Verify `docker compose config`, full `lint`, `format:check`, `typecheck`, unit, integration, Playwright E2E, and production build pass on a clean tree.

<p align="right"><a href="#roadmap-top">↑ Back to top</a></p>
