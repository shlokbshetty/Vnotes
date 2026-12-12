<a id="security-top"></a>

# Security Policy

> [!IMPORTANT]
> **Please do not disclose security vulnerabilities in public GitHub issues, pull requests, or discussions.** Responsible disclosure protects self-hosted VNotes operators while a fix is prepared.

## Supported Versions

Security patches and dependency updates are provided for the latest release line on `main`:

| Version | Status | Notes |
| --- | --- | --- |
| `2.0.x` | Supported | Active SQLite + Cookie/JWT release (`Node >= 22.5.0`) |
| `1.x.x` | End of life | Upgrade to `2.0.x` before public exposure |

## Reporting a Vulnerability

If you discover a security issue in VNotes, report it privately using one of these channels:

1. **GitHub Private Vulnerability Reporting** *(Preferred)* — Open a draft advisory in the repository **Security → Advisories** tab.
2. **Email** — Send encrypted or detailed reports to **`security@vnotes.dev`**.

Include as much detail as possible so maintainers can reproduce and patch the issue quickly:

- Affected component, endpoint, or file path
- Minimal reproduction steps or proof-of-concept request
- Potential impact (for example auth bypass, file disclosure, XSS, or DoS)
- Suggested remediation or patch, if you have one

### Response Targets

| Milestone | Target |
| --- | --- |
| Initial acknowledgement | Within **48 hours** |
| Triage & severity confirmation | Within **5 business days** |
| Fix & coordinated disclosure | Target **14–30 days** depending on severity |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/divider-dark.svg">
    <img alt="" src="docs/assets/divider-light.svg" width="100%">
  </picture>
</p>

## Built-In Security Controls (`v2.0.0`)

VNotes enforces defense-in-depth across HTTP headers, authentication, uploads, and storage:

- **Transport & Headers**: `helmet` sets strict Content-Security-Policy (CSP), `Referrer-Policy`, `Permissions-Policy`, and HSTS headers; CORS is locked down to `CORS_ORIGIN`.
- **Fail-Fast Secrets**: Zod startup validation refuses production boot if `JWT_SECRET` is missing, shorter than 32 characters, or set to a placeholder.
- **Passwords & Sessions**: Passwords use salted `crypto.scrypt` hashing (`8+` characters minimum). Sessions are signed with HS256 JWTs (`iss: 'vnotes-backend'`) delivered in `HttpOnly`, `SameSite=Lax` cookies (`Secure` in production) plus persistent `revoked_sessions` logout revocation in SQLite.
- **Upload & Media Isolation**: Uploaded audio/video files are inspected via magic-byte headers (in addition to MIME checks), stored outside public static routes, and streamed solely through authenticated `GET /api/recordings/:id/media` (`200`/`206` Range) or valid tokenized `/api/share/:token/media` routes.
- **Validation & Rate Limiting**: All route params, queries, and JSON payloads (`1mb` body limit) are validated with Zod. Endpoint groups are protected by tiered limiters (`apiLimiter`, `oauthLimiter`, `passwordAuthLimiter`, `logoutLimiter`, `uploadLimiter`, `aiLimiter`).
- **Automated Scanning**: GitHub Actions runs **CodeQL** static analysis (`javascript-typescript`), **Dependabot** weekly PRs, and CI test suites on every PR to `main`.

## Deployment Hardening Checklist

> [!CAUTION]
> Always rotate `JWT_SECRET`, Google OAuth client secrets, ElevenLabs API keys, and SMTP passwords immediately if any secret may have leaked into shell history or CI logs.

1. Set `NODE_ENV=production` and generate a cryptographically random `JWT_SECRET` (`openssl rand -hex 32`).
2. Restrict `CORS_ORIGIN` and `FRONTEND_URL` to your exact HTTPS origins.
3. Run behind a TLS-terminating reverse proxy (`TRUST_PROXY=1` when behind 1 proxy hop).
4. Scan git history with [`gitleaks`](https://github.com/gitleaks/gitleaks) before publishing a fork or mirror.

<p align="right"><a href="#security-top">↑ Back to top</a></p>
