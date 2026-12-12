<a id="changelog-top"></a>

# Changelog

All notable changes to VNotes are documented in this file. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/divider-dark.svg">
    <img alt="" src="docs/assets/divider-light.svg" width="100%">
  </picture>
</p>

## [2.0.0] - 2026-12-11

### Added

- **SQLite Persistence Layer (`node:sqlite`)**: Migrated recordings, revoked sessions, users, password resets, folders, revocable share links, and feedback storage from local JSON files to SQLite with WAL mode and foreign-key constraints.
- **Complete SaaS Auth & Account Management**: Added email/password registration and login, `scrypt` password hashing, password reset and change flows, `HttpOnly` cookie session support alongside Bearer JWTs, usage quota metering (`free`, `pro`, `enterprise`), JSON account export, and confirmed self-service account deletion.
- **Real Media Capture, Playback & Export**: Added HTML5 `<audio>`/`<video>` playback synchronized with waveform seeking, keyboard shortcuts, `MediaRecorder` live mic capture UI, drag-and-drop uploads, debounced `PATCH` persistence, AI transcript & summary triggers, key moment pinning, folders, favorites, tags, archive filtering/sorting, client-side Markdown/TXT/JSON/CSV/PDF exports, and public `/share/:token` views.
- **Product Pages & Toast/Feedback System**: Added `/dashboard` with usage bars and 3-step onboarding checklist, backend-synced `/settings`, `FeedbackModal`, `ToastProvider`, privacy-friendly DNT-respecting analytics hook, `/about`, `/privacy`, `/terms`, and friendly `404` / `500` recovery screens.
- **Unified Design System & UI Primitives**: Built reusable accessible components (`Button`, `Card`, `Input`, `Modal`, `Tabs`, `Badge`, `Toast`, `Table`, `Skeleton`, `EmptyState`), light/dark parity, and responsive `<768px` stacked workspace layout.
- **Automation, Security & Production Tooling**: Added GitHub Actions CI, Dependabot, CodeQL, Docker build CI, Husky pre-commit hooks, Playwright E2E suite, `helmet` security headers (CSP, Permissions-Policy, Referrer-Policy), `/ready` DB/storage readiness probe, multi-stage Node 22/Nginx Dockerfiles, `render.yaml`, and SEO/Open Graph assets.

### Security & Fixes

- Removed hardcoded production JWT fallback secrets via strict Zod env validation.
- Removed public `/uploads` static mount in favor of authenticated `200`/`206` range streaming with magic-byte upload inspection.
- Fixed Tailwind CSS v4 `spacing` vs `max-w-*` collision so modals and toast containers render at intended responsive widths.

<p align="right"><a href="#changelog-top">↑ Back to top</a></p>
