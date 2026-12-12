<a id="arch-top"></a>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.svg" />
    <img alt="VNotes System Architecture" src="assets/header-light.svg" width="100%" />
  </picture>
</p>

# VNotes System Architecture

This document explains how **VNotes** is structured across its client SPA, Express 5 API gateway, domain services, SQLite persistence layer, and media/AI pipeline.

<details open>
<summary><b>Table of Contents</b></summary>

- [System Overview](#system-overview)
- [Authentication and Session Flow](#authentication-and-session-flow)
- [Media Ingestion and AI Pipeline](#media-ingestion-and-ai-pipeline)
- [Quantitative Guarantees and Formulas](#quantitative-guarantees-and-formulas)
  - [Plan Quota Utilization](#plan-quota-utilization)
  - [Bounded Exponential Retry Backoff](#bounded-exponential-retry-backoff)
  - [HTTP 206 Byte-Range Length](#http-206-byte-range-length)
- [Core Functions and Services Reference](#core-functions-and-services-reference)
- [SQLite Schema Summary](#sqlite-schema-summary)

</details>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/divider-dark.svg" />
    <img alt="" src="assets/divider-light.svg" width="100%" />
  </picture>
</p>

## System Overview

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="diagrams/architecture-overview-dark.svg" />
    <img
      alt="Four-tier VNotes system diagram connecting the React 19 client, Express 5 security gateway, domain services, and SQLite plus protected upload storage"
      src="diagrams/architecture-overview-light.svg"
      width="100%"
    />
  </picture>
</p>

The frontend SPA records browser audio, plays streams synced with a clickable waveform, and manages state through `ApiService` (`frontend/src/services/api.ts`). Requests pass through Express security middleware (Helmet, strict CORS allowlist, Zod validators, and tiered rate limiters) before reaching tenant-scoped domain services backed by `node:sqlite` (`backend/src/db/database.ts`) and a private `uploads/` directory.

> [!NOTE]
> Diagram SVGs live in `docs/diagrams/` alongside canonical sources in `docs/diagrams/src/`. Regenerate all diagrams deterministically after edits by running `npm run docs:diagrams`.

<p align="right"><a href="#arch-top">↑ Back to top</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/divider-dark.svg" />
    <img alt="" src="assets/divider-light.svg" width="100%" />
  </picture>
</p>

## Authentication and Session Flow

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="diagrams/auth-session-flow-dark.svg" />
    <img
      alt="Sequence diagram of VNotes email scrypt login, Google OAuth JWKS verification, HttpOnly cookie issuance, and SQLite JTI session revocation"
      src="diagrams/auth-session-flow-light.svg"
      width="100%"
    />
  </picture>
</p>

VNotes supports both email/password authentication (`scrypt` salted hashes via `backend/src/utils/password.ts`) and Google OAuth 2.0 authorization code exchange (`google-auth-library` JWKS verification). Every login sets an `HttpOnly` `vnotes_session` cookie (marked `Secure` in production) and returns a signed HS256 JWT with a unique `jti`; signing out persists the token and `jti` into the SQLite `revoked_sessions` table to block replay immediately.

<p align="right"><a href="#arch-top">↑ Back to top</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/divider-dark.svg" />
    <img alt="" src="assets/divider-light.svg" width="100%" />
  </picture>
</p>

## Media Ingestion and AI Pipeline

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="diagrams/media-ai-pipeline-dark.svg" />
    <img
      alt="Flowchart of VNotes media upload magic-byte inspection, plan quota checks, authenticated byte-range streaming, ElevenLabs transcription, summarization, and share links"
      src="diagrams/media-ai-pipeline-light.svg"
      width="100%"
    />
  </picture>
</p>

Uploaded files pass MIME filtering, allowlisted extension normalization (`getSafeMediaExtension`), and leading-byte container inspection (`hasValidMediaSignature`) before plan quotas are evaluated. Media is stored outside public web roots and delivered exclusively via authenticated `GET /api/recordings/:id/media` or tokenized `GET /api/share/:token/media` endpoints with HTTP `206` byte-range support.

<p align="right"><a href="#arch-top">↑ Back to top</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/divider-dark.svg" />
    <img alt="" src="assets/divider-light.svg" width="100%" />
  </picture>
</p>

## Quantitative Guarantees and Formulas

### Plan Quota Utilization

User quota progress bars (`buildUsagePayload` in `backend/src/routes/userRoutes.ts`) cap reported utilization at $100\%$ per metric:

```math
P = \min\left(100, \operatorname{round}\left(\frac{u}{L} \times 100\right)\right)
```

where:

- $P$ is the percentage displayed for recordings count, storage bytes, or monthly transcription minutes (equal to $0$ when $L$ is `null` / unlimited)
- $u$ is the user's current consumed usage (`usage.recordingCount`, `usage.storageBytes`, or `usage.monthlyTranscriptionMinutes`)
- $L$ is the plan's maximum allowed quota (`limits.maxRecordings`, `limits.maxStorageBytes`, or `limits.maxMonthlyMinutes`)

### Bounded Exponential Retry Backoff

Transient network failures, timeouts, `429`, and `5xx` responses are retried by `withRetry` (`backend/src/utils/retry.ts`) with a capped exponential delay:

```math
d_{k} = \min\left(d_{\max}, \; d_{0} \cdot 2^{k}\right)
```

where:

- $d_{k}$ is the wait duration in milliseconds after failed attempt $k \in \{0, 1, \dots, r - 1\}$
- $d_{0}$ is `baseDelayMs` (`300` ms by default outside tests, `10` ms in `test` mode)
- $d_{\max}$ is `maxDelayMs` (`5000` ms by default)
- $r$ is `retries` (`2` by default)

### HTTP 206 Byte-Range Length

Audio and video scrubbing (`streamMediaFile` in `backend/src/utils/streamMedia.ts`) computes the inclusive byte span `[start, end]` and exact `Content-Length`:

```math
\begin{aligned}
e &= \min\left(e_{\text{req}}, \; S - 1\right) \\
\text{Content-Length} &= e - s + 1
\end{aligned}
```

where:

- $S$ is the total media file size in bytes
- $s$ is the inclusive byte start offset (default $0$)
- $e_{\text{req}}$ is the requested end offset (or $S - 1$ for open-ended ranges such as `bytes=1024-`)
- $e$ is the clamped inclusive end offset satisfying $0 \le s \le e < S$

<p align="right"><a href="#arch-top">↑ Back to top</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/divider-dark.svg" />
    <img alt="" src="assets/divider-light.svg" width="100%" />
  </picture>
</p>

## Core Functions and Services Reference

| Name | Signature | Returns | Example |
| :--- | :--- | :--- | :--- |
| `generateSessionToken` | `(googleId: string, userId: string, email: string) => string` | Signed HS256 JWT with `jti` | `generateSessionToken(u.google_id, u.user_id, u.email)` |
| `hasValidMediaSignature` | `(filePath: string) => boolean` | `true` for known audio/video headers | `hasValidMediaSignature(req.file.path)` |
| `streamMediaFile` | `(req: Request, res: Response, filePath: string, contentType: string) => void` | Writes `200` or `206` stream | `streamMediaFile(req, res, filePath, 'audio/wav')` |
| `withRetry` | `<T>(fn: (attempt: number) => Promise<T>, options?: RetryOptions) => Promise<T>` | Resolved async result | `await withRetry(() => axios.post(url, body))` |
| `isDatabaseHealthy` | `() => boolean` | `true` if `SELECT 1` succeeds | `const dbOk = isDatabaseHealthy()` |
| `downloadExportedRecording` | `(rec: ExportableRecording, format: 'md'\|'txt'\|'json'\|'csv'\|'pdf', opts?: ExportOptions) => void` | Triggers download or print | `downloadExportedRecording(rec, 'md')` |

<p align="right"><a href="#arch-top">↑ Back to top</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/divider-dark.svg" />
    <img alt="" src="assets/divider-light.svg" width="100%" />
  </picture>
</p>

## SQLite Schema Summary

Defined in [`backend/src/db/database.ts`](../backend/src/db/database.ts) with `PRAGMA journal_mode = WAL` and `PRAGMA foreign_keys = ON`:

| Table | Primary Key | Purpose |
| :--- | :--- | :--- |
| `users` | `id` | Accounts (`email`, `password_hash`, `google_id`, `plan`, `onboarding_completed`, `preferences_json`) |
| `revoked_sessions` | `token_id` | Logged-out JWT IDs and token hashes with automatic expiry cleanup |
| `password_resets` | `token_hash` | SHA-256 hashed 1-hour password reset tokens cascading on `users(id)` |
| `folders` | `id` | User-owned folders (`name`, `color`, `created_at`) |
| `recordings` | `id` | Recording metadata, `notes`, `transcription`, `summary`, key points/moments, `tags_json`, `folder_id`, `is_favorite`, `is_archived` |
| `share_links` | `token` | Public read-only recording share tokens with optional `expires_at` cascading on `recordings(id)` |
| `feedback` | `id` | User bug reports and feature requests (`category`, `message`, `page_url`) |

<p align="right"><a href="#arch-top">↑ Back to top</a></p>
