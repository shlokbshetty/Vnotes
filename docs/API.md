<a id="api-top"></a>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.svg" />
    <img alt="VNotes REST API Reference" src="assets/header-light.svg" width="100%" />
  </picture>
</p>

# VNotes REST API Reference

This document specifies the HTTP endpoints, authentication schemes, rate limits, quota behavior, and JSON error structures exposed by **VNotes Backend (`backend/src/server.ts`)**.

<details open>
<summary><b>Table of Contents</b></summary>

- [Base URLs](#base-urls)
- [Authentication and Security](#authentication-and-security)
- [Rate Limiting](#rate-limiting)
- [Endpoint Catalog](#endpoint-catalog)
  - [System and Probes](#system-and-probes)
  - [Authentication Routes](#authentication-routes)
  - [User Profile, Quotas, and Account Ownership](#user-profile-quotas-and-account-ownership)
  - [Recordings, Streaming, AI, and Sharing](#recordings-streaming-ai-and-sharing)
  - [Folders, Public Share, Feedback, and Pricing](#folders-public-share-feedback-and-pricing)
- [Error Responses and Plan Quotas](#error-responses-and-plan-quotas)

</details>

---

## Base URLs

| Environment | API Base URL | CORS Origin |
| :--- | :--- | :--- |
| **Local Development** | `http://localhost:3001` | `http://localhost:3000` |
| **Docker Compose** | `http://localhost:3000` (Nginx proxies `/api/*` & `/auth/*`) | `http://localhost:3000` |

<p align="right"><a href="#api-top">↑ Back to top</a></p>

## Authentication and Security

Protected routes accept authentication from either:

1. **HttpOnly Cookie**: `vnotes_session` automatically set on `/auth/register`, `/auth/login`, and `/auth/oauth` (with `Secure` enabled in production and `SameSite=Lax`).
2. **Bearer Token Header**: `Authorization: Bearer <sessionToken>`.

> [!IMPORTANT]
> If a malformed `Authorization` header (for example missing the `Bearer ` prefix) is sent, `authMiddleware` rejects the request immediately with HTTP `400 MALFORMED_AUTH_HEADER`. Revoked tokens return HTTP `401 TOKEN_REVOKED`.

<p align="right"><a href="#api-top">↑ Back to top</a></p>

## Rate Limiting

All rate limiters live in [`backend/src/middlewares/rateLimiter.ts`](../backend/src/middlewares/rateLimiter.ts) and return HTTP `429 RATE_LIMIT_EXCEEDED`:

| Limiter | Applied Scope | Default Window | Max Requests |
| :--- | :--- | :--- | :---: |
| `apiLimiter` | `/api/*` | 1 minute | 120 |
| `oauthLimiter` | `POST /auth/oauth` | 5 minutes | 5 |
| `passwordAuthLimiter` | `/auth/register`, `/login`, `/forgot-password`, `/reset-password` | 15 minutes | 15 |
| `logoutLimiter` | `POST /auth/logout` | 1 hour | 10 |
| `uploadLimiter` | `POST /api/recordings/upload` | 15 minutes | 20 |
| `aiLimiter` | `/transcribe`, `/summary` | 15 minutes | 15 |

<p align="right"><a href="#api-top">↑ Back to top</a></p>

## Endpoint Catalog

### System and Probes

| Method | Path | Auth | Description |
| :---: | :--- | :---: | :--- |
| `GET` | `/` | No | Service name, version, and running status |
| `GET` | `/health` | No | Liveness probe returning `{ status: "ok", version, uptimeSeconds, timestamp }` |
| `GET` | `/ready` | No | Readiness probe verifying `SELECT 1` SQLite health and `uploads/` R/W access (`200` or `503`) |

### Authentication Routes

| Method | Path | Auth | Description |
| :---: | :--- | :---: | :--- |
| `POST` | `/auth/register` | No | Create email/password account (`{ email, password, name }`), set cookie + return JWT |
| `POST` | `/auth/login` | No | Authenticate with `{ email, password }`, set cookie + return JWT |
| `POST` | `/auth/oauth` | No | Exchange Google OAuth 2.0 `{ code }` using JWKS verification, set cookie + return JWT |
| `POST` | `/auth/forgot-password` | No | Generate 1-hour reset token for `{ email }` |
| `POST` | `/auth/reset-password` | No | Consume `{ token, password }` and update password hash |
| `POST` | `/auth/change-password` | **Yes** | Update password for signed-in user (`{ currentPassword, newPassword }`) |
| `POST` | `/auth/logout` | **Yes** | Revoke token/`jti` in SQLite `revoked_sessions` and clear `vnotes_session` cookie |

### User Profile, Quotas, and Account Ownership

| Method | Path | Auth | Description |
| :---: | :--- | :---: | :--- |
| `GET` | `/api/user/profile` | **Yes** | Retrieve user profile (`plan`, `onboarding_completed`, `preferences`) |
| `PATCH` | `/api/user/profile` | **Yes** | Update `name`, `profile_picture_url`, `onboarding_completed`, or `preferences` |
| `GET` | `/api/user/usage` | **Yes** | Retrieve current plan limits, usage counts/bytes/minutes, and `percentUsed` |
| `GET` | `/api/user/export` | **Yes** | Download complete JSON archive of user profile, folders, and recordings |
| `DELETE` | `/api/user/account` | **Yes** | Permanently delete user account, database rows, media files, and revoke active session |

### Recordings, Streaming, AI, and Sharing

| Method | Path | Auth | Description |
| :---: | :--- | :---: | :--- |
| `POST` | `/api/recordings/upload` | **Yes** | Multipart media upload (`file`), validates magic bytes and plan limits (`402` if exceeded) |
| `GET` | `/api/recordings` | **Yes** | List user's recordings with filters: `q`, `type`, `favorite`, `archived`, `folderId`, `tag`, `status`, `sort` |
| `GET` | `/api/recordings/:id` | **Yes** | Fetch single recording metadata (owner only) |
| `GET` | `/api/recordings/:id/media` | **Yes** | Stream audio/video with `Accept-Ranges: bytes` (`200` / `206` / `416`) |
| `PATCH` | `/api/recordings/:id` | **Yes** | Update `originalName`, `notes`, `tags`, `folderId`, `isFavorite`, `isArchived`, `duration` |
| `DELETE` | `/api/recordings/:id` | **Yes** | Delete recording metadata and disk media blob |
| `POST` | `/api/recordings/:id/key-moments` | **Yes** | Pin timestamped key moment (`{ time, label }`) |
| `DELETE` | `/api/recordings/:id/key-moments` | **Yes** | Remove pinned key moment (`{ time }`) |
| `POST` | `/api/recordings/:id/transcribe` | **Yes** | Generate speech-to-text transcript (enforces monthly minute quota) |
| `POST` | `/api/recordings/:id/summary` | **Yes** | Generate executive summary, `keyPoints`, and `actionItems` |
| `POST` | `/api/recordings/:id/share` | **Yes** | Create read-only share link (`{ expiresInHours? }`) |
| `GET` | `/api/recordings/:id/shares` | **Yes** | List active share links for recording |
| `DELETE` | `/api/recordings/:id/share/:token` | **Yes** | Revoke share token |

### Folders, Public Share, Feedback, and Pricing

| Method | Path | Auth | Description |
| :---: | :--- | :---: | :--- |
| `GET` | `/api/folders` | **Yes** | List user's folders with recording counts |
| `POST` | `/api/folders` | **Yes** | Create folder (`{ name, color }`) |
| `PATCH` | `/api/folders/:id` | **Yes** | Rename or recolor folder |
| `DELETE` | `/api/folders/:id` | **Yes** | Delete folder (sets child recordings' `folder_id = NULL`) |
| `GET` | `/api/share/:token` | No | Public read-only view of shared note metadata, summary, and transcript |
| `GET` | `/api/share/:token/media` | No | Public `200`/`206` media stream for valid non-expired share token |
| `POST` | `/api/feedback` | Optional | Submit `{ category, message, pageUrl? }` bug report or feedback |
| `GET` | `/api/pricing` | No | Retrieve pricing tiers and feature comparison matrix |

<p align="right"><a href="#api-top">↑ Back to top</a></p>

## Error Responses and Plan Quotas

All JSON errors follow a uniform envelope without stack traces:

```json
{
  "success": false,
  "message": "Free plan limit reached (50 recordings). Upgrade your plan to upload more.",
  "code": "PLAN_LIMIT_EXCEEDED"
}
```

| Status | Common Code(s) | Meaning |
| :---: | :--- | :--- |
| `400` | `VALIDATION_ERROR`, `MALFORMED_AUTH_HEADER`, `INVALID_UPLOAD` | Invalid payload schema, malformed header, or spoofed media signature |
| `401` | `MISSING_AUTH_HEADER`, `TOKEN_REVOKED`, `INVALID_CREDENTIALS` | Authentication required, expired, or logged out |
| `402` | `PLAN_LIMIT_EXCEEDED` | Account reached tier limit (`recordings`, `storageBytes`, or `monthlyMinutes`) |
| `403` | `FORBIDDEN` | Resource belongs to a different user |
| `404` | `NOT_FOUND`, `SHARE_NOT_FOUND`, `SHARE_EXPIRED` | Missing resource or expired/revoked share link |
| `416` | `INVALID_RANGE` | Out-of-bounds HTTP `Range` request |
| `429` | `RATE_LIMIT_EXCEEDED` | Rate limit window exhausted (`Retry-After` header included) |

<p align="right"><a href="#api-top">↑ Back to top</a></p>
