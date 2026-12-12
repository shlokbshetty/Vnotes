<a id="google-auth-checklist-top"></a>

# Google OAuth Deployment Checklist

Pre-flight verification list for shipping Google OAuth 2.0 authentication in production.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/divider-dark.svg">
    <img alt="" src="assets/divider-light.svg" width="100%">
  </picture>
</p>

## Backend Controls

- [ ] **Environment Validation (`backend/src/config/env.ts`)**: Production boot validates `JWT_SECRET` (>= 32 chars, non-placeholder) and exact HTTPS `CORS_ORIGIN`.
- [ ] **OAuth Exchange (`backend/src/services/oauthService.ts`)**: Exchanges authorization code, verifies Google ID token signature/audience/issuer, and retries transient failures with exponential backoff.
- [ ] **Session Issuance (`backend/src/services/authService.ts`)**: Signs HS256 JWT (`iss: 'vnotes-backend'`, unique `jti`) and delivers it via `HttpOnly; Secure; SameSite=Lax` cookie (`vnotes_session`).
- [ ] **Persistent Revocation (`backend/src/services/sessionStore.ts`)**: `POST /auth/logout` writes the `jti` into SQLite `revoked_sessions` and clears the cookie.
- [ ] **Rate Limiting (`backend/src/middlewares/rateLimiter.ts`)**: `oauthLimiter` (`5 req / 5m`) protects `POST /auth/oauth` and `logoutLimiter` (`10 req / 1h`) protects `POST /auth/logout`.
- [ ] **Tenant Ownership (`backend/src/controllers/recordingController.ts`)**: Recordings, folders, exports, and authenticated `/api/recordings/:id/media` streams verify `recording.user_id === req.user.userId`.

## Frontend Controls

- [ ] **Environment Parity**: `VITE_GOOGLE_OAUTH_CLIENT_ID` matches `GOOGLE_OAUTH_CLIENT_ID` exactly.
- [ ] **CSRF State Guard (`OAuthCallbackPage.tsx`)**: Generates cryptographic OAuth `state` parameter on login initiation and rejects mismatched callbacks.
- [ ] **Credentials Forwarding (`frontend/src/services/api.ts`)**: Sends `credentials: 'include'` so browser cookie sessions work without persisting secrets in insecure scripts.

## Google Cloud Console Checklist

- [ ] OAuth Consent Screen switched from **Testing** to **In production** (or test users explicitly listed).
- [ ] HTTPS Authorized Redirect URI (`https://your-domain/auth/callback`) matches `GOOGLE_OAUTH_CALLBACK_URI`.
- [ ] `npm run ci` and `npm run test:playwright` pass against the target build.

<p align="right"><a href="#google-auth-checklist-top">↑ Back to top</a></p>
