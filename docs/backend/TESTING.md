<a id="backend-testing-top"></a>

# Backend Testing Guide

Overview of the Vitest unit, property-based, Supertest integration, and HTTP end-to-end test suites under `backend/tests/`.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/divider-dark.svg">
    <img alt="" src="../assets/divider-light.svg" width="100%">
  </picture>
</p>

## Commands

| Command | Scope |
| --- | --- |
| `npm run test:backend` | Run all Vitest unit, integration, security, and `fast-check` PBT suites |
| `npm run test:e2e` | Execute backend workflow E2E (`backend/tests/e2e.workflow.test.ts`) |
| `npm --prefix backend run lint` | Run ESLint with `--max-warnings 0` |
| `npm --prefix backend run typecheck` | Type-check `backend/src` with `tsc --noEmit` |

## Test Categories (`backend/tests/`)

| Category | Representative Test Files |
| --- | --- |
| **Auth, OAuth & Security** | `authAndUser.integration.test.ts`, `authMiddleware.test.ts`, `authRoutes.test.ts`, `jwt.service.unit.test.ts`, `oauth.service.unit.test.ts`, `session.store.unit.test.ts`, `corsSecurityHeaders.test.ts`, `healthAndSecurity.test.ts` |
| **Recordings, Streaming & AI** | `recordings.integration.test.ts`, `workspaceFeatures.integration.test.ts`, `recordingService.unit.test.ts`, `aiServices.unit.test.ts`, `securityAndStreaming.test.ts` |
| **Validation, Config & Resilience** | `env.unit.test.ts`, `validate.unit.test.ts`, `retry.unit.test.ts`, `errorHandler.unit.test.ts`, `fileUtils.unit.test.ts`, `rateLimiter.test.ts` |
| **Property-Based (`fast-check`)** | `authMiddleware.pbt.test.ts`, `property6-sessionRevocation.pbt.test.ts`, `recordingOwnership.pbt.test.ts`, `securityCheckpoint.pbt.test.ts` |

External network dependencies (Google OAuth JWKS / ElevenLabs HTTP requests) are mocked in automated CI runs so tests remain fast, offline-safe, and deterministic. See [Unit Tests Summary](UNIT_TESTS_SUMMARY.md) and [Integration Tests Summary](INTEGRATION_TESTS_SUMMARY.md) for more detail.

<p align="right"><a href="#backend-testing-top">↑ Back to top</a></p>
