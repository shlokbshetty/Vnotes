<a id="error-handling-top"></a>

# Backend Error Handling & Resilience

Reference for structured error formatting, input validation, structured logging (`pino`), and timeout/retry wrappers in the VNotes backend.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/divider-dark.svg">
    <img alt="" src="../assets/divider-light.svg" width="100%">
  </picture>
</p>

## Standardized Error Envelope

Every API error serialized by `backend/src/utils/errorHandler.ts` uses a consistent JSON structure that omits stack traces and database internals:

```json
{
  "success": false,
  "message": "User-facing description",
  "code": "VALIDATION_ERROR",
  "timestamp": "2026-12-11T10:30:00.000Z"
}
```

## Key Resilience Components

| Module | Path | Role |
| --- | --- | --- |
| **App Errors & Categorizers** | `backend/src/utils/errorHandler.ts` | `AppError`, `categorizeOAuthError()`, `categorizeDatabaseError()`, normalized error middleware |
| **Schema Validation** | `backend/src/middlewares/validate.ts` | Zod validation across `req.params`, `req.query`, and `req.body` |
| **Retry & Timeout** | `backend/src/utils/retry.ts` | `withRetry()` exponential backoff (`retries`, `baseDelayMs`, `maxDelayMs`) + `withTimeout()` for Google/ElevenLabs calls |
| **Structured Logger** | `backend/src/utils/logger.ts` | `pino` + request ID correlation + automatic redaction of `authorization`, `cookie`, and secret fields |

## HTTP Status Mapping

| Status | Triggered When |
| --- | --- |
| `400` | Invalid JSON body, Zod validation error, invalid byte range or malformed input |
| `401` | Missing/expired/revoked session token or invalid login credentials |
| `402` | Plan quota exceeded (`PLAN_LIMIT_EXCEEDED`) |
| `403` | Ownership check fails (`recording.user_id !== req.user.userId`) |
| `404` | Missing recording, folder, or expired/revoked share token |
| `415` | Disallowed upload MIME type or failed audio/video magic-byte signature |
| `416` | Out-of-bounds `Range` media request |
| `429` | Rate limit threshold exceeded |

<p align="right"><a href="#error-handling-top">↑ Back to top</a></p>
