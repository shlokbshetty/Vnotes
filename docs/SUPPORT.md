<a id="support-top"></a>

# Support & Troubleshooting Guide

Need help running, configuring, or debugging **VNotes**? Use the support channels, issue labels, and troubleshooting FAQ below.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/divider-dark.svg">
    <img alt="" src="assets/divider-light.svg" width="100%">
  </picture>
</p>

## Support Channels

| Channel | Best For | Link / Contact |
| --- | --- | --- |
| **Documentation Index** | Architecture diagrams, REST API specs, and local setup | [Docs Hub](README.md), [API Reference](API.md), [Development Guide](DEVELOPMENT.md) |
| **GitHub Issues** | Reproducible bugs and enhancement proposals | [Bug Report](../.github/ISSUE_TEMPLATE/bug_report.md), [Feature Request](../.github/ISSUE_TEMPLATE/feature_request.md) |
| **Security Reports** | Private vulnerability disclosure | [Security Policy](../SECURITY.md) (`security@vnotes.dev`) |

## Issue Tracker Labels

| Label | Scope |
| --- | --- |
| `bug` | Confirmed defect in the React SPA, Express API, SQLite store, or media pipeline |
| `enhancement` | New capability or UX refinement |
| `auth / oauth` | Email/password auth, Google OAuth 2.0, `HttpOnly` cookies, or JWT revocation |
| `transcription / ai` | ElevenLabs Scribe v2 integration or summary/key-point synthesis |
| `storage / uploads` | Multer uploads, magic-byte inspection, SQLite schema, or range streaming |
| `documentation` | Markdown docs, diagrams, or docs validation CI |

## Frequently Asked Questions

### `npm run dev` fails during `predev` or startup with a Google OAuth or `JWT_SECRET` error?

- **OAuth mismatch**: Copy the exact same Google client ID into `GOOGLE_OAUTH_CLIENT_ID` (`backend/.env`) and `VITE_GOOGLE_OAUTH_CLIENT_ID` (`frontend/.env`).
- **Missing/weak JWT secret**: In production mode, `backend/src/config/env.ts` requires `JWT_SECRET` to be at least 32 non-placeholder characters:

  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

### Can I run VNotes without an ElevenLabs API key?

Yes. When `ELEVENLABS_API_KEY` is blank or set to a placeholder, `transcriptionService.ts` returns a deterministic placeholder transcript so recording, playback, waveform scrubbing, key moments, summaries, folders, and exports work offline.

### How do I verify SQLite and uploads health?

Call `GET /ready` on the backend (`http://localhost:3001/ready`). It verifies SQLite read/write connectivity and `UPLOADS_DIR` writability before returning `200 OK`.

### Why am I receiving `429 Too Many Requests` during local auth testing?

Authentication routes enforce `passwordAuthLimiter` (`15 req / 15m`) and `oauthLimiter` (`5 req / 5m`) in `backend/src/middlewares/rateLimiter.ts`. Wait until the `retryAfter` window clears or adjust `RATE_LIMIT_*` variables in `backend/.env` for local testing.

<p align="right"><a href="#support-top">↑ Back to top</a></p>
