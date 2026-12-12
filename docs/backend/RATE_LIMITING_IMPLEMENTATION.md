<a id="rate-limiting-top"></a>

# Rate Limiting Architecture

Reference for VNotes' tiered `express-rate-limit` protections wired cleanly to Zod-validated environment configuration (`backend/src/middlewares/rateLimiter.ts`).

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/divider-dark.svg">
    <img alt="" src="../assets/divider-light.svg" width="100%">
  </picture>
</p>

## Active Rate Limiters

| Limiter | Default Window / Max | Applied Routes | Env Config Keys |
| --- | --- | --- | --- |
| **`apiLimiter`** | `60s` / `120` req | Global `/api/*` protection | `RATE_LIMIT_GLOBAL_WINDOW`, `RATE_LIMIT_GLOBAL_MAX` |
| **`oauthLimiter`** | `5m` / `5` req | `POST /auth/oauth` | `RATE_LIMIT_OAUTH_WINDOW`, `RATE_LIMIT_OAUTH_MAX` |
| **`passwordAuthLimiter`** | `15m` / `15` req | Register, login, forgot/reset password | Built-in fixed window |
| **`logoutLimiter`** | `1h` / `10` req | `POST /auth/logout` | `RATE_LIMIT_LOGOUT_WINDOW`, `RATE_LIMIT_LOGOUT_MAX` |
| **`uploadLimiter`** | `15m` / `20` req | `POST /api/recordings/upload` | `RATE_LIMIT_UPLOAD_WINDOW`, `RATE_LIMIT_UPLOAD_MAX` |
| **`aiLimiter`** | `15m` / `15` req | `/transcribe` & `/summary` routes | `RATE_LIMIT_AI_WINDOW`, `RATE_LIMIT_AI_MAX` |

## Response Contract (`429 Too Many Requests`)

All limiters set standard `RateLimit-*` headers (`standardHeaders: true`) and return:

```json
{
  "success": false,
  "message": "Too many API requests, please slow down and try again shortly",
  "code": "RATE_LIMIT_EXCEEDED",
  "retryAfter": 60,
  "timestamp": "2026-12-11T10:30:00.000Z"
}
```

> [!NOTE]
> `health` checks (`GET /health`) and `NODE_ENV=test` test suites are skipped unless rate-limit unit suites mount the middleware directly (`rateLimiter.test.ts`).

<p align="right"><a href="#rate-limiting-top">↑ Back to top</a></p>
