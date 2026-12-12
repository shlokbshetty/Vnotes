<a id="deployment-top"></a>

# Deployment Guide

Deploy **VNotes v2.0.0** locally with Docker Compose, build multi-stage production containers, or launch directly with the included `render.yaml` Blueprint.

<details open>
<summary><b>📑 Table of Contents</b></summary>

- [Container Architecture](#container-architecture)
- [Docker Compose (Recommended)](#docker-compose-recommended)
- [Render Blueprint (`render.yaml`)](#render-blueprint-renderyaml)
- [Production Security & Reverse Proxy Checklist](#production-security--reverse-proxy-checklist)
- [Health & Readiness Verification](#health--readiness-verification)

</details>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/divider-dark.svg">
    <img alt="" src="assets/divider-light.svg" width="100%">
  </picture>
</p>

## Container Architecture

| Service | Base Image | Responsibility | Health Probe |
| --- | --- | --- | --- |
| **`backend`** | Node 22 LTS Alpine (`node` non-root user) | Compiled Express 5 API, `node:sqlite` DB, and media streaming | `GET /ready` |
| **`frontend`** | Nginx Alpine (multi-stage Vite build) | Serves static SPA and proxies `/api` requests to backend | `GET /` |

```text
Persistent Volumes:
- vnotes_data    -> /app/data/vnotes.sqlite
- vnotes_uploads -> /app/uploads
```

<p align="right"><a href="#deployment-top">↑ Back to top</a></p>

## Docker Compose (Recommended)

> [!CAUTION]
> Always set a strong random `JWT_SECRET` (at least 32 characters) before exposing Docker Compose outside `localhost`.

```bash
export JWT_SECRET="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
docker compose up --build -d
```

Open `http://localhost:3000` in your browser. Useful operational commands:

```bash
docker compose config          # Validate Compose syntax
docker compose logs -f         # Tail backend and frontend logs
docker compose ps              # Inspect healthcheck status
docker compose down            # Stop containers while preserving volumes
```

<p align="right"><a href="#deployment-top">↑ Back to top</a></p>

## Render Blueprint (`render.yaml`)

`render.yaml` at the repository root defines a reproducible two-service topology:

| Service | Type | Root Dir | Key Environment Settings |
| --- | --- | --- | --- |
| `vnotes-backend` | Web (`node`) | `backend` | Mounts persistent `/var/data` disk for `DATABASE_PATH` & `UPLOADS_DIR`, auto-generates `JWT_SECRET`, probes `/ready` |
| `vnotes-frontend` | Static | `frontend` | Serves `dist/` with SPA fallback rewrite `/* -> /index.html` and `VITE_API_URL` |

<p align="right"><a href="#deployment-top">↑ Back to top</a></p>

## Production Security & Reverse Proxy Checklist

> [!IMPORTANT]
> Production startup fails immediately via Zod validation (`backend/src/config/env.ts`) if `JWT_SECRET` is absent, shorter than 32 characters, or still using a placeholder string.

1. Set `NODE_ENV=production` and keep `CORS_ORIGIN` scoped to exact `https://` origins (wildcards `*` are rejected).
2. Terminate TLS at Nginx, Cloudflare, or your platform load balancer so `HttpOnly; Secure; SameSite=Lax` cookies travel exclusively over HTTPS.
3. Configure reverse-proxy timeouts (`proxy_read_timeout`) generous enough for long ElevenLabs speech-to-text uploads (default Axios timeout: `120s`).
4. Back up both the SQLite file (`DATABASE_PATH`) and `UPLOADS_DIR` on the same schedule so metadata and binary media remain consistent.
5. Follow [Security Policy](../SECURITY.md) for automated scanning (`CodeQL`, `Dependabot`, and `gitleaks` history audits).

<p align="right"><a href="#deployment-top">↑ Back to top</a></p>

## Health & Readiness Verification

| Endpoint | Purpose | Expected `200 OK` Payload |
| --- | --- | --- |
| `GET /health` | Process liveness check | `{ "status": "ok", "timestamp": "..." }` |
| `GET /ready` | Verifies SQLite read/write and `UPLOADS_DIR` writability | `{ "status": "ready", "version": "...", "checks": { ... } }` |

<p align="right"><a href="#deployment-top">↑ Back to top</a></p>
