# VNotes — Voice Recording, AI Transcription & Structured Notes

[![CI](https://github.com/shlokbshetty/Vnotes/actions/workflows/ci.yml/badge.svg)](https://github.com/shlokbshetty/Vnotes/actions/workflows/ci.yml)
[![CodeQL](https://github.com/shlokbshetty/Vnotes/actions/workflows/codeql.yml/badge.svg)](https://github.com/shlokbshetty/Vnotes/actions/workflows/codeql.yml)
[![Docker Build](https://github.com/shlokbshetty/Vnotes/actions/workflows/docker-build.yml/badge.svg)](https://github.com/shlokbshetty/Vnotes/actions/workflows/docker-build.yml)
[![Node](https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js)](backend/package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript)](backend/tsconfig.json)
[![React](https://img.shields.io/badge/React-19-61dafb?logo=react)](frontend/package.json)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express)](backend/package.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**VNotes** is a full-stack voice and video intelligence workspace that captures browser microphone recordings or multi-format media uploads (up to 500 MB), generates speech-to-text transcripts via **ElevenLabs Scribe**, and synthesizes structured executive summaries, key points, action items, and waveform-pinned key moments.

---

## Core Capabilities

- **Capture & Playback Workspace**: Record live audio via `MediaRecorder` or upload audio/video files (`WAV`, `MP3`, `M4A`, `AAC`, `OGG`, `FLAC`, `MP4`, `WebM`, `MOV`, `MKV`, `AVI`) with magic-byte upload inspection and HTTP `206` byte-range streaming.
- **AI Transcription & Summaries**: Generate transcripts and structured summaries (`keyPoints`, `actionItems`, timestamped `keyMoments`), pin moments onto the interactive waveform, and search inside notes.
- **Organization, Sharing & Multi-Format Export**: Organize notes with folders, favorites, tags, archive views, search, filters, and sort orders; export to `.md`, `.txt`, `.json`, `.csv`, or print-ready PDF; create revocable expiring read-only `/share/:token` links.
- **Authentication, Quotas & Account Ownership**: Email/password registration, sign-in, password reset, and Google OAuth 2.0 backed by `HttpOnly` cookies + HS256 JWT sessions with JTI revocation; monthly usage metering per tier (`free`, `pro`, `enterprise`), JSON account export, and self-service account deletion.
- **Design System & Accessibility**: Semantic light/dark theme tokens, reusable UI primitives (`Button`, `Card`, `Input`, `Modal`, `Tabs`, `Badge`, `Toast`, `Table`, `Skeleton`, `EmptyState`), keyboard shortcuts, mobile responsiveness, and friendly `404` / `500` recovery views.

---

## Architecture

```mermaid
flowchart TD
    subgraph Client ["Frontend SPA (React 19 + Vite 8 + Tailwind CSS v4)"]
        Pages["Landing, Auth, Dashboard, Workspace/Editor, Library, Settings, Public Share"]
        Audio["HTML5 Audio/Video + MediaRecorder Capture"]
        Hooks["ApiService + AuthContext + ToastContext + Analytics (DNT-aware)"]
    end

    subgraph Server ["Backend API (Express 5 + Node 22 + TypeScript)"]
        Security["Helmet CSP/HSTS + CORS Allowlist + Tiered Rate Limiters"]
        Auth["Email/scrypt Auth + Google OAuth 2.0 + HttpOnly Cookie & JWT"]
        API["Recordings (PATCH, Range Stream, Share), Folders, User Usage/Export, Feedback"]
        AI["ElevenLabs Transcription + Summary Engine"]
    end

    subgraph Storage ["Persistence & Media Storage"]
        SQLite[("SQLite via node:sqlite (WAL + FK pragmas)")]
        Uploads[("Protected Uploads Volume (uploads/)")]
    end

    Pages --> Audio
    Pages --> Hooks
    Hooks --> Security
    Security --> Auth
    Security --> API
    API --> AI
    Auth --> SQLite
    API --> SQLite
    API --> Uploads
```

---

## Prerequisites

- **Node.js** `>= 22.5.0` (uses built-in `node:sqlite`)
- **npm** `>= 10`
- Optional: **Docker** + **Docker Compose** for containerized deployment
- Optional: **ElevenLabs API key** for external speech-to-text transcription and **Google OAuth** client credentials for Google sign-in

---

## Quick Start (Local Development)

1. **Install dependencies**:

   ```bash
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```

2. **Configure environment files**:

   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

   Generate a 256-bit `JWT_SECRET` for `backend/.env`:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. **Run frontend + backend together**:

   ```bash
   npm run dev
   ```

   - Frontend: `http://localhost:3000`
   - Backend API: `http://localhost:3001`
   - Liveness / Readiness probes: `http://localhost:3001/health`, `http://localhost:3001/ready`

---

## Environment Variables

### Backend (`backend/.env`)

| Variable                     | Default                                     | Description                                                                        |
| ---------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------- |
| `PORT`                       | `3001`                                      | HTTP port for the Express server                                                   |
| `NODE_ENV`                   | `development`                               | `development`, `staging`, `production`, or `test` (`production` enforces HTTPS/cookies) |
| `JWT_SECRET`                 | Required in prod (min 32 chars)             | Secret used to sign HS256 session JWTs                                             |
| `JWT_EXPIRATION`             | `86400`                                     | Session lifetime in seconds (`60`–`604800`)                                        |
| `CORS_ORIGIN`                | `http://localhost:3000`                     | Comma-separated allowed frontend origin(s); wildcard `*` is rejected               |
| `DATABASE_PATH`              | `src/data/vnotes.sqlite`                    | SQLite database file path                                                          |
| `UPLOADS_DIR`                | `uploads`                                   | Protected directory for uploaded media blobs                                       |
| `MAX_FILE_SIZE`              | `524288000`                                 | Maximum upload size in bytes (500 MB default)                                      |
| `ELEVENLABS_API_KEY`         | `""`                                        | Optional ElevenLabs API key for cloud STT                                          |
| `GOOGLE_OAUTH_CLIENT_ID`     | `""`                                        | Optional Google OAuth 2.0 client ID                                                |
| `GOOGLE_OAUTH_CLIENT_SECRET` | `""`                                        | Optional Google OAuth 2.0 client secret                                            |
| `GOOGLE_OAUTH_CALLBACK_URI`  | `http://localhost:3001/auth/oauth/callback` | Google OAuth redirect URI                                                          |
| `LOG_LEVEL`                  | `info`                                      | Pino structured logger level                                                       |

### Frontend (`frontend/.env`)

| Variable                      | Default                     | Description                                  |
| ----------------------------- | --------------------------- | -------------------------------------------- |
| `VITE_API_URL`                | `http://localhost:3001/api` | Backend REST base URL (use `/api` behind Nginx) |
| `VITE_GOOGLE_OAUTH_CLIENT_ID` | `""`                        | Optional Google OAuth web client ID          |
| `VITE_PLAUSIBLE_DOMAIN`       | `""`                        | Optional Plausible analytics domain          |
| `VITE_UMAMI_WEBSITE_ID`       | `""`                        | Optional Umami analytics website ID          |

---

## Testing & CI Checks

```bash
# Run full CI verification (lint, format check, typecheck, unit/integration, backend E2E, build)
npm run ci

# Individual suites
npm run lint
npm run format:check
npm run typecheck
npm run test:backend
npm run test:frontend
npm run test:e2e

# Browser E2E tests (Chromium via Playwright — build frontend first via npm run ci or build)
npm run test:playwright
```

---

## Deployment

### Docker Compose (Local Production Stack)

```bash
docker compose build
JWT_SECRET="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")" docker compose up -d
```

- Serves the production React SPA + Nginx reverse proxy on `http://localhost:3000`
- Runs the hardened non-root Node 22 backend on `:3001` with persistent named volumes `vnotes_data` (`/app/data`) and `vnotes_uploads` (`/app/uploads`)

### Render Blueprint

Connect the repository in Render and deploy via [`render.yaml`](render.yaml), setting secret env vars (`CORS_ORIGIN`, `VITE_API_URL`, and optional API keys) in the Render dashboard.

---

## Documentation & Governance

- [AUDIT.md](AUDIT.md) — Initial repository security, architecture, dependency, and UX audit
- [ROADMAP.md](ROADMAP.md) — Phased implementation checklist (Phases 0–5)
- [CONTRIBUTING.md](CONTRIBUTING.md) — Local workflow, coding conventions, and PR checklist
- [CHANGELOG.md](CHANGELOG.md) — Release history
- [LICENSE](LICENSE) — MIT License
