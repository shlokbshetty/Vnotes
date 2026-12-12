<a id="vision-top"></a>

# VNotes Product & Architectural Vision

**VNotes** removes the friction between spoken audio/video sessions and durable institutional memory. Teams, researchers, students, and creators record or import media once and leave with searchable transcripts, timestamped key moments, structured notes, and portable exports.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/divider-dark.svg">
    <img alt="" src="assets/divider-light.svg" width="100%">
  </picture>
</p>

## Core Architectural Pillars

### 1. Zero-Trust Tenant Isolation & Flexible Identity

Authentication combines first-class Email/Password accounts (`crypto.scrypt` hashing + password reset) with Google OAuth 2.0/OIDC. Sessions issue HS256 JWTs (`iss: 'vnotes-backend'`, revocable `jti` stored in SQLite `revoked_sessions`) delivered via `HttpOnly; SameSite=Lax` cookies, while uploads bypass static hosting in favor of ownership-checked `200`/`206` HTTP Range media streaming.

### 2. Zero-Dependency Local Persistence (`node:sqlite`)

Using Node 22's built-in `node:sqlite` (`WAL` mode + strict foreign keys) lets any contributor clone VNotes, run `npm run dev` or `docker compose up`, and immediately have ACID relational storage for users, folders, recordings, share links, and feedback without compiling native C++ addons.

### 3. Property-Based & Real-Browser Verification

Authentication boundaries, Zod configuration parsing, JWT claims, recording ownership, and UI state invariants are tested with `fast-check` Property-Based Testing alongside Vitest unit/Supertest suites and real-browser Playwright end-to-end specs.

### 4. Decoupled AI Synthesis Pipeline

Media ingestion (`multer` + magic-byte verification), speech-to-text transcription (`ElevenLabs Scribe v2` with offline development fallback), and summary synthesis (`summaryService.ts`) remain isolated behind clean service boundaries so new transcription engines or summarization models can drop in without breaking REST contracts or frontend state.

<p align="right"><a href="#vision-top">↑ Back to top</a></p>
