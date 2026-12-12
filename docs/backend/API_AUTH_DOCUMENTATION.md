<a id="api-auth-top"></a>

# Backend Authentication Reference

Complete reference for VNotes' dual authentication model (**Email/Password** and **Google OAuth 2.0**) and session management backed by SQLite (`node:sqlite`).

<details open>
<summary><b>📑 Table of Contents</b></summary>

- [Overview](#overview)
- [Endpoints Summary](#endpoints-summary)
- [Session & Cookie Model](#session--cookie-model)
- [Error Responses & Rate Limits](#error-responses--rate-limits)

</details>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/divider-dark.svg">
    <img alt="" src="../assets/divider-light.svg" width="100%">
  </picture>
</p>

## Overview

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../diagrams/auth-session-flow-dark.svg">
    <img alt="VNotes Authentication and Session Flow" src="../diagrams/auth-session-flow-light.svg" width="100%">
  </picture>
</p>

- **Email & Password**: Salted `crypto.scrypt` password hashing (`8+` characters), registration, login, forgot/reset tokens, and authenticated password updates.
- **Google OAuth 2.0 / OIDC**: Authorization code exchange with PKCE/state CSRF validation and JWKS signature verification via `google-auth-library`.
- **Sessions**: Signed HS256 JWT (`iss: 'vnotes-backend'`, unique `jti`, configurable `JWT_EXPIRATION` defaulting to `24h`) issued in `HttpOnly; SameSite=Lax` cookie `vnotes_session` (`Secure` in production) and also accepted via `Authorization: Bearer <token>`.

<p align="right"><a href="#api-auth-top">↑ Back to top</a></p>

## Endpoints Summary

| Endpoint | Limiter | Purpose |
| --- | --- | --- |
| `POST /auth/register` | `passwordAuthLimiter` (`15 / 15m`) | Create account (`email`, `password`, optional `name`) |
| `POST /auth/login` | `passwordAuthLimiter` (`15 / 15m`) | Verify password hash and start session |
| `POST /auth/oauth` | `oauthLimiter` (`5 / 5m`) | Exchange Google OAuth code and issue session |
| `POST /auth/forgot-password` | `passwordAuthLimiter` (`15 / 15m`) | Generate expiring single-use reset token |
| `POST /auth/reset-password` | `passwordAuthLimiter` (`15 / 15m`) | Apply password reset token |
| `POST /auth/change-password` | `authMiddleware` | Change password while authenticated |
| `POST /auth/logout` | `logoutLimiter` (`10 / 1h`) | Record `jti` in SQLite `revoked_sessions` & clear cookie |

See [API Reference](../API.md) for request/response JSON schemas and `curl` examples.

<p align="right"><a href="#api-auth-top">↑ Back to top</a></p>

## Session & Cookie Model

```text
Cookie:  vnotes_session=<jwt>; HttpOnly; SameSite=Lax; Path=/ (Secure when NODE_ENV=production)
Header:  Authorization: Bearer <jwt>   (supported for API/CLI & integration test clients)
Logout:  Stores token jti + exp in SQLite table revoked_sessions -> immediate 401 on reuse
```

<p align="right"><a href="#api-auth-top">↑ Back to top</a></p>

## Error Responses & Rate Limits

| Status | Meaning |
| --- | --- |
| `400` | Zod schema validation failure or invalid/expired OAuth/reset code |
| `401` | Missing/invalid credentials, expired JWT, or revoked `jti` session |
| `409` | Email already registered (`POST /auth/register`) |
| `429` | IP rate limit exceeded (returns `code: "RATE_LIMIT_EXCEEDED"` and `retryAfter` seconds) |

<p align="right"><a href="#api-auth-top">↑ Back to top</a></p>
