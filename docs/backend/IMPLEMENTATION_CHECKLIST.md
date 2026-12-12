<a id="impl-checklist-top"></a>

# Backend Production Implementation Checklist

Verified backend security, validation, and operational architecture for **VNotes v2.0.0**.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/divider-dark.svg">
    <img alt="" src="../assets/divider-light.svg" width="100%">
  </picture>
</p>

- **Security Headers & CORS**: `helmet` CSP, HSTS, `Referrer-Policy`, `Permissions-Policy`, and strict `CORS_ORIGIN` allowlist (wildcards rejected).
- **Secrets Validation**: Zod environment validation (`backend/src/config/env.ts`) blocks production boot if `JWT_SECRET` is weak or placeholder.
- **Persistence (`node:sqlite`)**: WAL-mode SQLite schema (`users`, `revoked_sessions`, `password_resets`, `folders`, `recordings`, `share_links`, `feedback`) with foreign-key enforcement.
- **Upload & Media Hardening**: Sanitized storage filenames, magic-byte inspection (`fileUtils.ts`), `1mb` JSON body limit, and authenticated `200`/`206` Range media streaming (zero public `/uploads` mount).
- **Tiered Rate Limiting**: Dedicated limiters (`apiLimiter`, `oauthLimiter`, `passwordAuthLimiter`, `logoutLimiter`, `uploadLimiter`, `aiLimiter`) backed by env variables.
- **Resilience & Observability**: `pino` structured logging with header redaction, `withRetry`/`withTimeout` external API wrappers, and `/health` + `/ready` probes.
- **Automation & Testing**: Husky pre-commit hooks, GitHub Actions CI, CodeQL, Dependabot, unit/PBT/Supertest suites, and Playwright Chromium verification.

<p align="right"><a href="#impl-checklist-top">↑ Back to top</a></p>
