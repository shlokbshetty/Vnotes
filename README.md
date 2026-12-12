<a id="readme-top"></a>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/header-dark.svg" />
    <img
      alt="VNotes — Voice recording, AI transcription, and structured note workflows"
      src="docs/assets/header-light.svg"
      width="100%"
    />
  </picture>
</p>

<p align="center">
  <a href="https://github.com/shlokbshetty/Vnotes/actions/workflows/ci.yml">
    <img src="https://github.com/shlokbshetty/Vnotes/actions/workflows/ci.yml/badge.svg" alt="CI Status" />
  </a>
  <a href="https://github.com/shlokbshetty/Vnotes/actions/workflows/codeql.yml">
    <img src="https://github.com/shlokbshetty/Vnotes/actions/workflows/codeql.yml/badge.svg" alt="CodeQL Analysis" />
  </a>
  <a href="https://github.com/shlokbshetty/Vnotes/actions/workflows/docker-build.yml">
    <img src="https://github.com/shlokbshetty/Vnotes/actions/workflows/docker-build.yml/badge.svg" alt="Docker Build" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License" />
  </a>
  <img src="https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white" alt="Node.js 22+" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5.9" />
  <img src="https://img.shields.io/badge/React-19-20232a?logo=react&logoColor=61dafb" alt="React 19" />
  <img src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white" alt="Express 5" />
</p>

<p align="center">
  <a href="docs/README.md">Docs</a> &middot;
  <a href="#quick-start">Quick Start</a> &middot;
  <a href="#architecture-overview">Architecture</a> &middot;
  <a href="docs/API.md">API Reference</a> &middot;
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

<br />

## What is VNotes?

**VNotes** is a full-stack voice and video workspace built for teams, researchers, engineers, and creators who turn spoken conversations into searchable knowledge. It captures live microphone audio or multi-format uploads (up to 500 MB), transcribes speech via ElevenLabs Scribe v2 (with an automatic local fallback when unconfigured), and generates executive summaries, action items, and waveform-pinned key moments.

Every recording stays protected behind `HttpOnly` cookie and HS256 JWT authentication, SQLite tenant ownership checks, and byte-range streaming rather than public static directories. Users can organize libraries with folders, favorites, tags, and archive filters, export notes to Markdown, Plain Text, JSON, CSV, or PDF, and publish revocable read-only `/share/:token` links.

<details open>
<summary><b>Table of Contents</b></summary>

- [What is VNotes?](#what-is-vnotes)
- [Key Features](#key-features)
- [Quick Start](#quick-start)
- [Architecture Overview](#architecture-overview)
- [Usage Examples](#usage-examples)
- [Configuration](#configuration)
- [Testing & Quality](#testing--quality)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License](#license)
- [Acknowledgements](#acknowledgements)

</details>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/divider-dark.svg" />
    <img alt="" src="docs/assets/divider-light.svg" width="100%" />
  </picture>
</p>

## Key Features

| Area | Capabilities |
| :--- | :--- |
| **Live Capture & Upload** | Browser `MediaRecorder` capture plus drag-and-drop uploads for `WAV`, `MP3`, `M4A`, `AAC`, `OGG`, `FLAC`, `MP4`, `WebM`, `MOV`, `MKV`, and `AVI` with magic-byte validation. |
| **Playback & Waveform Seek** | Synchronized HTML5 `<audio>` / `<video>` player with variable speed (`0.5x`–`2.0x`), `+/- 10s` skips, keyboard shortcuts (`Space`, arrows), and `206 Partial Content` streaming. |
| **AI Transcripts & Summaries** | One-click speech-to-text transcription, executive summaries, bullet key points, action items, and interactive waveform Key Moments. |
| **Search, Folders & Export** | Full-text search, media/status filters, folders, favorites, tags, archive view, client-side exports (`.md`, `.txt`, `.json`, `.csv`, print PDF), and expiring `/share/:token` links. |
| **SaaS Auth & Usage Quotas** | Email/password signup, login, password reset, Google OAuth 2.0, `HttpOnly` cookies + JWT sessions with JTI revocation, plan quotas (`free`, `pro`, `enterprise`), JSON export, and self-service account deletion. |
| **Hardened Operations** | Node 22 `node:sqlite` persistence (WAL + FK pragmas), Helmet CSP/HSTS/Permissions-Policy headers, tiered rate limiters, `/health` & `/ready` probes, multi-stage Dockerfiles, and `render.yaml`. |

<p align="right"><a href="#readme-top">↑ Back to top</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/divider-dark.svg" />
    <img alt="" src="docs/assets/divider-light.svg" width="100%" />
  </picture>
</p>

## Quick Start

> [!NOTE]
> VNotes requires **Node.js `>= 22.5.0`** (for built-in `node:sqlite`) and **npm `>= 10`**.

Get the frontend (`http://localhost:3000`) and backend API (`http://localhost:3001`) running locally in four steps:

```bash
# 1. Install workspace dependencies
npm install && npm --prefix backend install && npm --prefix frontend install

# 2. Create environment files from templates
cp backend/.env.example backend/.env && cp frontend/.env.example frontend/.env

# 3. Generate a 256-bit JWT secret for backend/.env
node -e "console.log('JWT_SECRET=' + require('crypto').randomBytes(32).toString('hex'))" >> backend/.env

# 4. Run preflight checks and start both dev servers
npm run dev
```

Verify the backend readiness probe in another terminal:

```bash
curl -s http://localhost:3001/ready
```

> [!TIP]
> On Windows PowerShell, use `Copy-Item backend/.env.example backend/.env` and `Copy-Item frontend/.env.example frontend/.env`. You do not need an ElevenLabs API key or Google OAuth client ID to run locally: email authentication works out of the box and AI services provide a built-in fallback.

<p align="right"><a href="#readme-top">↑ Back to top</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/divider-dark.svg" />
    <img alt="" src="docs/assets/divider-light.svg" width="100%" />
  </picture>
</p>

## Architecture Overview

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/architecture-overview-dark.svg" />
    <img
      alt="VNotes four-tier architecture showing React 19 SPA, Express 5 gateway middleware, domain services, and SQLite plus protected upload storage"
      src="docs/diagrams/architecture-overview-light.svg"
      width="100%"
    />
  </picture>
</p>

The React 19 + Vite 8 web client communicates over CORS-protected HTTPS endpoints with an Express 5 security gateway running Helmet headers, Zod request validation, and tiered rate limiters. Domain services handle email/`scrypt` and Google OAuth authentication, tenant-isolated media ingestion with `node:sqlite` metadata storage, HTTP `206` byte-range streaming, and ElevenLabs transcription.

See the **[System Architecture Guide](docs/ARCHITECTURE.md)** for sequence diagrams, streaming math, and service APIs, or browse the **[Documentation Hub](docs/README.md)**.

<p align="right"><a href="#readme-top">↑ Back to top</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/divider-dark.svg" />
    <img alt="" src="docs/assets/divider-light.svg" width="100%" />
  </picture>
</p>

## Usage Examples

### Authenticate, Upload, Transcribe, and Share via API

```bash
# Register an account (sets HttpOnly vnotes_session cookie + returns sessionToken)
curl -s -X POST http://localhost:3001/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Alex Rivera","email":"alex@example.com","password":"Password123!"}'

# Upload a voice recording and capture its ID
curl -s -X POST http://localhost:3001/api/recordings/upload \
  -H "Authorization: Bearer <TOKEN>" \
  -F "file=@./sample.wav"

# Trigger transcription and create a 7-day read-only share link
curl -s -X POST http://localhost:3001/api/recordings/<ID>/transcribe -H "Authorization: Bearer <TOKEN>"
curl -s -X POST http://localhost:3001/api/recordings/<ID>/share \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"expiresInHours":168}'
```

### Run the Production Container Stack

```bash
JWT_SECRET="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")" docker compose up --build -d
```

The frontend SPA and Nginx reverse proxy listen on `http://localhost:3000`, forwarding `/api/*` and `/auth/*` requests to the non-root Node 22 backend container with persistent `vnotes_data` and `vnotes_uploads` volumes.

<p align="right"><a href="#readme-top">↑ Back to top</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/divider-dark.svg" />
    <img alt="" src="docs/assets/divider-light.svg" width="100%" />
  </picture>
</p>

## Configuration

### Core Environment Variables

| Scope | Variable | Default | Purpose |
| :--- | :--- | :--- | :--- |
| Backend | `JWT_SECRET` | Required in prod (min 32 chars) | HS256 signing secret for session JWTs |
| Backend | `CORS_ORIGIN` | `http://localhost:3000` | Comma-separated allowed browser origins (`*` rejected) |
| Backend | `DATABASE_PATH` | `src/data/vnotes.sqlite` | Path to the SQLite database file |
| Backend | `UPLOADS_DIR` | `uploads` | Directory for protected media uploads |
| Backend | `ELEVENLABS_API_KEY` | `""` | ElevenLabs Scribe v2 API key (optional fallback in dev) |
| Frontend | `VITE_API_URL` | `http://localhost:3001/api` | Backend REST base URL (use `/api` behind Nginx) |
| Frontend | `VITE_GOOGLE_OAUTH_CLIENT_ID` | `""` | Google OAuth 2.0 web client ID (optional) |

<details>
<summary><b>Optional server, OAuth, rate-limit, and analytics variables</b></summary>

| Scope | Variable | Default | Purpose |
| :--- | :--- | :--- | :--- |
| Backend | `PORT` | `3001` | Express HTTP port |
| Backend | `NODE_ENV` | `development` | `development`, `staging`, `production`, or `test` |
| Backend | `JWT_EXPIRATION` | `86400` | JWT lifetime in seconds (`60`–`604800`) |
| Backend | `MAX_FILE_SIZE` | `524288000` | Max upload size in bytes (`500 MB`) |
| Backend | `GOOGLE_OAUTH_CLIENT_ID` | `""` | Server-side Google OAuth client ID |
| Backend | `GOOGLE_OAUTH_CLIENT_SECRET` | `""` | Server-side Google OAuth client secret |
| Backend | `GOOGLE_OAUTH_CALLBACK_URI` | `http://localhost:3001/auth/oauth/callback` | Authorized OAuth redirect URI |
| Backend | `LOG_LEVEL` | `info` | Pino logger level (`fatal` to `silent`) |
| Frontend | `VITE_PLAUSIBLE_DOMAIN` | `""` | Optional DNT-aware Plausible analytics domain |
| Frontend | `VITE_UMAMI_WEBSITE_ID` | `""` | Optional DNT-aware Umami website ID |

</details>

<p align="right"><a href="#readme-top">↑ Back to top</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/divider-dark.svg" />
    <img alt="" src="docs/assets/divider-light.svg" width="100%" />
  </picture>
</p>

## Testing & Quality

```bash
# Run lint, format check, typecheck, all Vitest suites, and production builds
npm run ci

# Run Chromium browser end-to-end tests (requires fresh frontend build)
npm run test:playwright

# Validate documentation links, heading anchors, SVGs, and MathJax macros
npm run docs:check
```

| Check | Command | Coverage Scope |
| :--- | :--- | :--- |
| **Full CI Gate** | `npm run ci` | ESLint (`--max-warnings 0`), Prettier check, `tsc --noEmit`, 429 backend tests, 169 frontend tests, HTTP E2E workflow, production build |
| **Playwright E2E** | `npm run test:playwright` | Landing, pricing, auth redirects, library & editor flows, registration, dashboard quotas, feedback, 404, and `375px` mobile layout |
| **Diagram Sync** | `npm run docs:diagrams` | Re-renders all light/dark architecture SVGs from `docs/diagrams/src/` |

<p align="right"><a href="#readme-top">↑ Back to top</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/divider-dark.svg" />
    <img alt="" src="docs/assets/divider-light.svg" width="100%" />
  </picture>
</p>

## Deployment

- **Docker Compose**: Run the multi-stage Node 22 + Nginx stack via [`docker-compose.yml`](docker-compose.yml).
- **Render Blueprint**: Deploy backend (with a persistent 10 GB `/var/data` disk and `/ready` probe) and frontend static site directly via [`render.yaml`](render.yaml).
- **Detailed Guide**: Read **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** for TLS, Nginx reverse proxy, and secret management checklists.

<p align="right"><a href="#readme-top">↑ Back to top</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/divider-dark.svg" />
    <img alt="" src="docs/assets/divider-light.svg" width="100%" />
  </picture>
</p>

## Contributing

Contributions are welcome! Please read **[CONTRIBUTING.md](CONTRIBUTING.md)** for setup, Conventional Commit guidelines, and pre-PR verification, and follow our **[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)**.

For security disclosures, see **[SECURITY.md](SECURITY.md)**. Release history is tracked in **[CHANGELOG.md](CHANGELOG.md)** and milestones live in **[ROADMAP.md](ROADMAP.md)**.

<p align="right"><a href="#readme-top">↑ Back to top</a></p>

## License

VNotes is open-source software licensed under the **[MIT License](LICENSE)**.

## Acknowledgements

Built with React 19, Vite 8, Express 5, Node.js `node:sqlite`, Tailwind CSS v4, Zod, Pino, Helmet, Vitest, fast-check, Playwright, Google Auth Library, and ElevenLabs Scribe v2.

<p align="right"><a href="#readme-top">↑ Back to top</a></p>
