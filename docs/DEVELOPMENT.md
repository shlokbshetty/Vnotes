<a id="development-top"></a>

# Local Development Guide

This guide covers setting up **VNotes v2.0.0** locally, configuring SQLite storage and optional OAuth/AI integrations, and running every local verification suite.

<details open>
<summary><b>📑 Table of Contents</b></summary>

- [System Requirements](#system-requirements)
- [Installing Dependencies](#installing-dependencies)
- [Environment Configuration](#environment-configuration)
- [Local Storage & Offline AI Fallback](#local-storage--offline-ai-fallback)
- [Testing Strategy & Suites](#testing-strategy--suites)
- [Linting, Formatting & Builds](#linting-formatting--builds)

</details>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/divider-dark.svg">
    <img alt="" src="assets/divider-light.svg" width="100%">
  </picture>
</p>

## System Requirements

- **Node.js**: `>= 22.5.0` *(required for built-in `node:sqlite`)* — verify with `node -v`
- **npm**: `>= 10.0.0`
- **Git**: `>= 2.30`
- **Chromium** *(optional)*: installed via Playwright for browser E2E specs

> [!NOTE]
> Running `npm run dev` executes `node scripts/preflightCheck.js` automatically via the `predev` lifecycle hook to verify workspace dependencies, uploads storage, and local `.env` files.

<p align="right"><a href="#development-top">↑ Back to top</a></p>

## Installing Dependencies

VNotes coordinates a root toolchain plus standalone `backend/` and `frontend/` packages:

```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

<p align="right"><a href="#development-top">↑ Back to top</a></p>

## Environment Configuration

Copy each template to its `.env` target:

```bash
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Generate a cryptographically random 32+ character `JWT_SECRET` for `backend/.env`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

> [!TIP]
> If configuring Google sign-in, set the same client ID for `GOOGLE_OAUTH_CLIENT_ID` in `backend/.env` and `VITE_GOOGLE_OAUTH_CLIENT_ID` in `frontend/.env`. Leave them as placeholders if you only want email/password authentication locally.

Start both servers concurrently:

```bash
npm run dev
```

- **Frontend SPA**: `http://localhost:3000`
- **Backend API**: `http://localhost:3001`

<p align="right"><a href="#development-top">↑ Back to top</a></p>

## Local Storage & Offline AI Fallback

| Feature | Local Implementation | Location / Notes |
| --- | --- | --- |
| **Database** | SQLite via `node:sqlite` (`WAL` + `FK` pragmas) | Path configured by `DATABASE_PATH` (default `src/data/vnotes.sqlite`) |
| **Media Files** | Disk storage served via authenticated `200`/`206` streams | Directory configured by `UPLOADS_DIR` (default `uploads`) |
| **Pricing Plans** | JSON tier matrix validated by `pricingController.ts` | `backend/src/data/pricing.json` |
| **Upload Reconciliation** | Startup scan registers untracked uploads | `backend/src/utils/syncUploads.ts` |
| **Offline Transcription** | Deterministic fallback when `ELEVENLABS_API_KEY` is blank/placeholder | Safe for offline UI development without API credits |

<p align="right"><a href="#development-top">↑ Back to top</a></p>

## Testing Strategy & Suites

VNotes combines **unit tests**, **Supertest API integration tests**, **React Testing Library component tests**, **`fast-check` property-based tests**, and **Playwright browser E2E tests**.

| Command | Scope | Details |
| --- | --- | --- |
| `npm run test:backend` | Backend Vitest suites | Unit, integration, SQLite persistence, and `*.pbt.test.ts` invariants |
| `npm run test:frontend` | Frontend Vitest suites | Hooks, contexts, design-system components, pages, and PBT suites |
| `npm run test:e2e` | Backend HTTP workflow | End-to-end API workflow (`backend/tests/e2e.workflow.test.ts`) |
| `npm run test:playwright` | Browser E2E (Chromium) | Auth, capture/upload, playback, editing, filtering, export, and 404 |

Install Chromium once before your first Playwright run:

```bash
npx --prefix frontend playwright install chromium
npm run test:playwright
```

<p align="right"><a href="#development-top">↑ Back to top</a></p>

## Linting, Formatting & Builds

```bash
# Run the full local verification pipeline (same core checks as GitHub Actions CI)
npm run ci

# Individual workspace checks
npm run lint
npm run format:check
npm run typecheck
npm run build
npm run docs:check
```

<p align="right"><a href="#development-top">↑ Back to top</a></p>
