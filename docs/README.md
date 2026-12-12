<a id="docs-top"></a>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.svg" />
    <img
      alt="VNotes Documentation Hub"
      src="assets/header-light.svg"
      width="100%"
    />
  </picture>
</p>

<p align="center">
  <a href="../README.md">Repository Home</a> &middot;
  <a href="#getting-started">Getting Started</a> &middot;
  <a href="#guides">Guides</a> &middot;
  <a href="#architecture">Architecture</a> &middot;
  <a href="#reference">Reference</a> &middot;
  <a href="#contributing">Contributing</a>
</p>

<br />

# VNotes Documentation Hub

Welcome to the VNotes documentation portal. Every guide below is verified against the current **v2.0.0** codebase (React 19, Vite 8, Express 5, Node 22 `node:sqlite`, Playwright, and Docker).

---

## Getting Started

| Document | What it covers | Who it's for |
| :--- | :--- | :--- |
| **[Development Guide](DEVELOPMENT.md)** | Local setup, env files, npm scripts, linting, and preflight checks | Contributors & local developers |
| **[API Auth Setup](GOOGLE_AUTH_SETUP.md)** | Google Cloud OAuth 2.0 consent screen and client credentials setup | Operators & developers |
| **[ElevenLabs Setup](SETUP_ELEVENLABS.md)** | Scribe v2 speech-to-text API key setup and automatic local fallback | Operators & AI developers |
| **[Support & FAQ](SUPPORT.md)** | Troubleshooting common runtime errors, rate limits, and issue channels | All users |

<p align="right"><a href="#docs-top">↑ Back to top</a></p>

## Guides

| Document | What it covers | Who it's for |
| :--- | :--- | :--- |
| **[Production Deployment](DEPLOYMENT.md)** | Docker Compose, Render Blueprint, Nginx proxy, TLS, and health probes | DevOps & self-hosters |
| **[OAuth Launch Checklist](GOOGLE_AUTH_DEPLOYMENT_CHECKLIST.md)** | Pre-launch security, HTTPS callback, and CORS verification steps | Release engineers |
| **[Testing Overview](backend/TESTING.md)** | Vitest unit, Supertest integration, property-based, and Playwright E2E testing | QA & contributors |
| **[Product Vision](VISION.md)** | Product principles, privacy goals, and design philosophy | Contributors & evaluators |

<p align="right"><a href="#docs-top">↑ Back to top</a></p>

## Architecture

| Document | What it covers | Who it's for |
| :--- | :--- | :--- |
| **[System Architecture](ARCHITECTURE.md)** | Four-tier design, auth & media sequence diagrams, streaming math, and core functions | Architects & contributors |
| **[Design System](design/DESIGN.md)** | Light/dark semantic tokens, UI primitives (`Button`–`EmptyState`), responsive grid | Frontend developers |
| **[Frontend Hooks & Theme](frontend/HOOK_VERIFICATION.md)** | `useRecording`, `useRecordings`, `useAnalytics`, and `ThemeContext` contracts | Frontend developers |
| **[UI Architecture Notes](frontend/TASK_2_COMPLETION_SUMMARY.md)** | Responsive shell, accessibility invariants, and WCAG AA token verification | Frontend developers |

<p align="right"><a href="#docs-top">↑ Back to top</a></p>

## Reference

| Document | What it covers | Who it's for |
| :--- | :--- | :--- |
| **[REST API Reference](API.md)** | All `/auth/*`, `/api/*`, `/health`, `/ready` routes, schemas, status codes, and quotas | API consumers & frontend devs |
| **[Auth & Session Internals](backend/API_AUTH_DOCUMENTATION.md)** | Email `scrypt` hashing, Google JWKS validation, `HttpOnly` cookies, and JTI revocation | Security reviewers |
| **[Error Handling](backend/ERROR_HANDLING_IMPLEMENTATION.md)** | Centralized error envelopes, Zod validation errors, and safe logging rules | Backend developers |
| **[Rate Limiting](backend/RATE_LIMITING_IMPLEMENTATION.md)** | Tiered IP rate limiters (`oauth`, `passwordAuth`, `upload`, `ai`, `api`, `logout`) | Security & DevOps |
| **[Unit Tests Report](backend/UNIT_TESTS_SUMMARY.md)** | Backend unit and `fast-check` property-based test coverage | Maintainers |
| **[Integration Tests Report](backend/INTEGRATION_TESTS_SUMMARY.md)** | Live HTTP workflow, SQLite isolation, and streaming test coverage | Maintainers |
| **[Security Checklist](backend/IMPLEMENTATION_CHECKLIST.md)** | Implemented OWASP controls, magic-byte validation, and header enforcement | Security reviewers |

<p align="right"><a href="#docs-top">↑ Back to top</a></p>

## Contributing

| Document | What it covers | Who it's for |
| :--- | :--- | :--- |
| **[Contributing Guide](../CONTRIBUTING.md)** | Branch workflow, Conventional Commits, Husky hooks, and PR checklist | Contributors |
| **[Code of Conduct](../CODE_OF_CONDUCT.md)** | Community standards and respectful collaboration expectations | All community members |
| **[Security Policy](../SECURITY.md)** | Coordinated vulnerability disclosure and response timeline | Security researchers |
| **[Changelog](../CHANGELOG.md)** | Chronological release notes (`v2.0.0`) | Evaluators & operators |
| **[Roadmap](../ROADMAP.md)** | Completed implementation phases (Phase 0–5) | Contributors & evaluators |
| **[Repository Audit](../AUDIT.md)** | Baseline security, dependency, and architecture findings (Phase 0) | Maintainers & auditors |

<p align="right"><a href="#docs-top">↑ Back to top</a></p>
