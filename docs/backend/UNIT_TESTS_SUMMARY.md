<a id="unit-tests-top"></a>

# Backend Unit & Property-Based Test Summary

Catalog of unit and `fast-check` property-based suites verifying VNotes' core services, utilities, and security invariants.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/divider-dark.svg">
    <img alt="" src="../assets/divider-light.svg" width="100%">
  </picture>
</p>

## Unit Suites

| Suite File | Modules Covered | Key Assertions |
| --- | --- | --- |
| `env.unit.test.ts` | `config/env.ts` | Zod defaults, numeric coercions, production `JWT_SECRET` enforcement |
| `jwt.service.unit.test.ts` & `services.unit.test.ts` | `authService.ts` | HS256 token signing/verification, `iss`/`jti` claims, expiration handling |
| `oauth.service.unit.test.ts` | `oauthService.ts` | Google token exchange & ID token validation with mocked Google clients |
| `session.store.unit.test.ts` | `sessionStore.ts` | SQLite revocation persistence, expiry pruning, idempotency |
| `recordingService.unit.test.ts` | `recordingService.ts` | CRUD, search filtering/sorting, key moments, folder assignment |
| `aiServices.unit.test.ts` | `transcriptionService.ts`, `summaryService.ts` | Offline fallback, ElevenLabs retry/timeout handling, key-point extraction |
| `fileUtils.unit.test.ts`, `retry.unit.test.ts`, `validate.unit.test.ts`, `errorHandler.unit.test.ts` | Shared utilities & middleware | Magic-byte inspection, exponential backoff, Zod validators, safe errors |

## Property-Based Test Suites (`fast-check`)

| Suite File | Universal Invariants Verified |
| --- | --- |
| `authMiddleware.pbt.test.ts` | Malformed `Bearer` headers and tampered JWTs never pass auth |
| `property6-sessionRevocation.pbt.test.ts` | Revoked `jti` tokens are consistently rejected after logout |
| `recordingOwnership.pbt.test.ts` | Cross-user recording reads/mutations fail regardless of generated user/recording IDs |
| `securityCheckpoint.pbt.test.ts` | Sanitized error responses never leak internal stack traces or secrets |

Run the entire backend Vitest suite cleanly via `npm run test:backend`.

<p align="right"><a href="#unit-tests-top">↑ Back to top</a></p>
