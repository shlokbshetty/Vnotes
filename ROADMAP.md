# VNotes Market-Readiness Roadmap

This roadmap takes **VNotes** from its current prototype state (documented in [AUDIT.md](./AUDIT.md)) to a reliable, secure, market-ready SaaS product across five sequential, gated phases.

**Product Summary**: VNotes helps knowledge workers, engineering teams, researchers, students, and creators record or upload audio/video sessions, automatically transcribe and summarize them, bookmark timestamped key moments, and export or share structured notes.

---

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

## Phase 0 — Audit & Plan *(Completed)*

- [x] Read full repository structure, backend/frontend source, configs, CI, Docker, and dependency manifests.
- [x] Document architecture, dead/broken features, security vulnerabilities, outdated packages, test gaps, and UX issues in [AUDIT.md](./AUDIT.md).
- [x] Propose VNotes-specific features and concrete execution plan in [ROADMAP.md](./ROADMAP.md).
- [x] **Gate**: Approved to proceed into Phase 1.

---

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

## Phase 3 — Market-Ready Product Features

### VNotes-Specific Features (What Paying Users Expect)
1. **Real Synchronized Audio/Video Player & Waveform Seeking**: Bind a hidden `<audio>` (and `<video>` preview toggle for video files) inside `EditorPanel.tsx` to play authenticated `/api/recordings/:id/media` streams with working Play/Pause, ±10s skip, playback rate (`0.5x–2x`), volume/mute, keyboard shortcuts (`Space`, `J`/`L`, `M`), clickable waveform scrubbing, and clickable transcript segment jumps.
2. **Real Workspace Capture & Persistent Editing**: Add visible **Record Microphone** (`MediaRecorder` with live timer, pause/resume, audio level meter) and **Upload Audio/Video** (button + drag-and-drop with upload progress) triggers right in the workspace header; implement `PATCH /api/recordings/:id` with auto-save indicators so title, rich notes, tags, folder, and favorite state persist; trigger real `Transcribe` & `Generate Summary` actions per recording and remove all hardcoded `"Jane Doe"` / `"Marcus Kane"` / fake insights mockups.
3. **Folders, Favorites, Tags & Archive**: Add `folders` CRUD, favorite/pin toggles, custom color-coded tags, and soft-archive/restore views—wiring up the dead sidebar navigation links (`Favorites`, `Folders`, `Archive`).
4. **Interactive Key Moments on Waveform**: Full add/edit/delete of timestamped Key Moments rendered directly as pins along the waveform timeline, with one-click seek.
5. **Real Multi-Format Export & Tokenized Share Links**: Replace the stubbed `ShareExportModal` download button with real client/server exports (`.md`, `.txt`, `.json`, `.csv` of key moments & action items, print-friendly styled PDF), plus revocable read-only shareable links (`/share/:token`) with optional expiry.
6. **Usage Metering & Plan Enforcement**: Track monthly transcription minutes, saved recordings count, and storage bytes per user against Free / Pro / Team tiers, surfacing live usage bars and clear upgrade prompts/402–429 messaging when a limit is hit.

### Standard SaaS Product Features
7. **Database Persistence Layer**: Migrate storage from `recordings.json` and mocked user objects to SQLite migrations (`users`, `sessions`, `password_resets`, `folders`, `recordings`, `key_moments`, `share_links`, `usage_records`, `feedback`).
8. **Complete Authentication**: Add Email + Password signup/login (`POST /auth/register`, `POST /auth/login`), Forgot/Reset Password flow (`/forgot-password`, `/reset-password`), Google OAuth 2.0 parity, `HttpOnly` cookie session handling, and a real Logout menu everywhere (`SideNavBar` + `SettingsPage`).
9. **User Dashboard & History (`/dashboard`)**: Welcome summary, usage quota progress cards, recent recordings/activity timeline, quick Record / Upload CTAs, and action-item rollup.
10. **Settings Page (`/settings`, Backend-Synced)**: Profile editing (display name, avatar URL), audio/AI preferences (default transcription language, auto-transcribe on upload, default playback speed), theme selection, password update, full JSON/ZIP data export, and confirmed self-service **Delete Account & All Data**.
11. **First-Time User Onboarding**: Non-intrusive 3-step interactive onboarding checklist (Try sample / record first note -> Run transcription & summary -> Pin a key moment / share) persisted per user with dismiss/skip option.
12. **Advanced Search, Filtering & Sorting**: Full-text search across titles, notes, transcripts, and summaries, combined with filters (All / Audio / Video, Transcribed / Pending, Folder, Favorites, Tag) and sorting (Newest, Oldest, Longest, Alphabetical).
13. **In-App Toast Notification System (+ Email Hooks)**: Accessible toast stack (`ToastProvider`) for upload completion, auto-save status, clipboard copy, errors, and quota warnings; pluggable SMTP/console email service for password resets and welcome emails.
14. **In-App Feedback & Bug-Report Button**: Accessible modal reachable from sidebar/header saving user feedback/bug category + description + optional page metadata to `POST /api/feedback`.
15. **Public Marketing & Legal Pages**: Enhanced Landing Page (`/welcome`), About (`/about`), Pricing (`/pricing`), Privacy Policy (`/privacy`), and Terms of Service (`/terms`).
16. **Privacy-Friendly Analytics Hook**: `trackEvent()` + SPA route tracker supporting Plausible/Umami config while honoring Do Not Track.

- **Phase 3 Verification**: Full unit, API integration, and Playwright E2E coverage across all new features; clean build & typecheck.

---

## Phase 4 — UI Overhaul

- **Unified Design System**: Replace the 3 conflicting styling systems with one coherent CSS-variable + Tailwind token architecture (colors, typography scale, spacing rhythm, border radii, glass/hairline borders, elevation shadows).
- **Reusable Component Primitives (`frontend/src/components/ui/`)**: Build typed, accessible components: `Button`, `Card`, `Input`, `Modal`, `Tabs`, `Badge`, `Toast`, `Table`, `Skeleton`, and `EmptyState`.
- **End-to-End Screen Consistency**: Refactor Landing, Auth flows, Dashboard, Workspace/Editor, Library, Settings, Pricing, Help, Shared View, About, Privacy, and Terms onto the shared primitives—refining VNotes' editorial-studio aesthetic rather than replacing it with a generic template.
- **Loading, Empty & Error States**: Add shimmer `Skeleton` loaders across lists/cards/editor, helpful `EmptyState` views with contextual CTAs, friendly **404 Not Found** page, and styled **500 Error Boundary** recovery view.
- **Dark & Light Mode Parity**: Verify every screen and modal in both modes with zero unreadable contrast or leftover dark-only `neutral-*` hacks.
- **Responsive & Accessible (WCAG AA)**: Audit mobile (`375px`), tablet (`768px`), and desktop (`1280px+`) layouts; ensure keyboard navigation (modals trap/restore focus, `Escape` closes, skip-to-content link), visible `:focus-visible` rings, ARIA attributes, `alt` text, WCAG AA contrast ratios, and `prefers-reduced-motion` support.
- **Micro-Interactions**: Subtle button press states, smooth panel/tab transitions, tactile recording level pulse, and drag-and-drop highlight feedback.
- **Phase 4 Verification**: Responsive/a11y/theme checks + Playwright visual & keyboard flows + full test suite & build.

---

## Phase 5 — Production Readiness

- **Containerization & Local Stack**:
  - [ ] Fix and harden multi-stage `backend/Dockerfile` and `frontend/Dockerfile` (Node 22 LTS Alpine, non-root `node` user, deterministic `npm ci`, Nginx SPA + reverse proxy in frontend image).
  - [ ] Update `docker-compose.yml` (remove deprecated `version`, add persistent named volumes for SQLite DB & uploads, pass env config cleanly, verify healthchecks).
- **Deployment Configuration**:
  - [ ] Add `render.yaml` (and/or `fly.toml`) infrastructure blueprint plus `.github/workflows/docker-build.yml` image build/push verification on release/main.
- **Production Security Hardening**:
  - [ ] Integrate `helmet` with tuned Content-Security-Policy, HSTS, `Referrer-Policy`, and `Permissions-Policy`.
  - [ ] Lock down CORS via strict origin allowlist from env; ensure `HttpOnly` cookies enforce `Secure` and `trust proxy` handling behind reverse proxies.
- **Health & Readiness Probes**:
  - [ ] Enhance `/health` (liveness) and `/ready` (checks SQLite DB read/write, uploads directory writability, version, and uptime).
- **SEO & Web Metadata**:
  - [ ] Add complete SEO meta tags, Open Graph + Twitter card tags, custom SVG/PNG favicon, generated `og-image`, `robots.txt`, `sitemap.xml`, and `manifest.webmanifest`.
- **Documentation & Repository Governance**:
  - [ ] Rewrite root `README.md` with clear feature overview, Mermaid architecture diagram, screenshots/visual summary, step-by-step setup, accurate environment variable reference, testing commands, and deployment guide.
  - [ ] Promote and update `CONTRIBUTING.md`, `LICENSE` (MIT), and `CHANGELOG.md` at the repository root.
- **Phase 5 Verification**: Verify `docker compose build` (where Docker daemon is available), full `lint`, `format:check`, `typecheck`, unit, integration, Playwright E2E, and production build pass on a clean tree.
