<a id="integration-tests-top"></a>

# Backend Integration & End-to-End Test Summary

Overview of Supertest API integration suites (`backend/tests/`) and Playwright full-stack browser specs (`frontend/e2e/`).

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/divider-dark.svg">
    <img alt="" src="../assets/divider-light.svg" width="100%">
  </picture>
</p>

## API Integration Suites (`Vitest + Supertest`)

| Suite File | Flows Verified |
| --- | --- |
| `authAndUser.integration.test.ts` | Email signup/login, cookie sessions, password reset, profile export, account deletion |
| `oauthIntegration.test.ts` & `oauthService.test.ts` | OAuth callback exchange, multi-user isolation, JWT claim round-trip |
| `recordings.integration.test.ts` | Authenticated CRUD, `PATCH` metadata updates, folder scoping, owner-only access (`403`) |
| `workspaceFeatures.integration.test.ts` | Folders, tags, key moments, revocable public share links (`/api/share/:token`), feedback submission, plan quotas |
| `securityAndStreaming.test.ts` | Upload magic-byte checks, `200`/`206` HTTP Range media streaming, invalid byte range `416` |
| `corsSecurityHeaders.test.ts` & `healthAndSecurity.test.ts` | Strict CORS allowlists, `helmet` CSP headers, `/health` & `/ready` probes |
| `rateLimiter.test.ts` & `rateLimitingEnvironment.test.ts` | Per-endpoint rate limit windows, `RateLimit-*` headers, `429` JSON contracts |
| `e2e.workflow.test.ts` | Multi-step backend API workflow (`npm run test:e2e`) |

## Browser End-to-End Specs (`Playwright Chromium`)

Executed via `npm run test:playwright`, exercising live SPA navigation, auth/login, workspace recording/upload, editing, filtering/export, theme switching, responsive viewports, and 404 recovery against a running backend and SQLite database.

<p align="right"><a href="#integration-tests-top">↑ Back to top</a></p>
