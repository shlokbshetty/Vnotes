<a id="google-auth-top"></a>

# Google OAuth 2.0 Setup

Configure optional **Sign in with Google** alongside VNotes' built-in email/password authentication.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/divider-dark.svg">
    <img alt="" src="assets/divider-light.svg" width="100%">
  </picture>
</p>

## Step 1: Create Google Cloud OAuth Credentials

1. Open [Google Cloud Console](https://console.cloud.google.com) and select or create a project.
2. Configure the **OAuth consent screen** (`External` or `Internal`) with scopes `openid`, `email`, and `profile`.
3. Open **Credentials → Create Credentials → OAuth client ID** and choose **Web application**.
4. Add Authorized JavaScript origins and Redirect URIs:

| Environment | Authorized JavaScript Origin | Authorized Redirect URI |
| --- | --- | --- |
| **Development** | `http://localhost:3000` | `http://localhost:3000/auth/callback` |
| **Production** | `https://app.example.com` | `https://app.example.com/auth/callback` |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="diagrams/auth-session-flow-dark.svg">
    <img alt="VNotes Authentication and Session Flow" src="diagrams/auth-session-flow-light.svg" width="100%">
  </picture>
</p>

## Step 2: Configure Environment Files

In `backend/.env`:

```env
GOOGLE_OAUTH_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_OAUTH_CLIENT_SECRET=your-client-secret
GOOGLE_OAUTH_CALLBACK_URI=http://localhost:3000/auth/callback
JWT_SECRET=replace-with-64-char-hex-string
CORS_ORIGIN=http://localhost:3000
```

In `frontend/.env`:

```env
VITE_GOOGLE_OAUTH_CLIENT_ID=your-client-id.apps.googleusercontent.com
VITE_API_URL=http://localhost:3001/api
```

> [!IMPORTANT]
> `GOOGLE_OAUTH_CLIENT_ID` (backend) and `VITE_GOOGLE_OAUTH_CLIENT_ID` (frontend) **must match**, and `GOOGLE_OAUTH_CALLBACK_URI` must match Google Cloud Console character-for-character (including trailing slash rules).

## Step 3: Verify End-to-End

1. Start VNotes with `npm run dev` and open `http://localhost:3000/login`.
2. Select **Continue with Google** and approve the consent prompt.
3. Confirm the callback redirects to `/dashboard` and sets the `HttpOnly` `vnotes_session` cookie.
4. Click **Sign out** and confirm `POST /auth/logout` revokes the token in SQLite (`revoked_sessions`).

See [Google OAuth Deployment Checklist](GOOGLE_AUTH_DEPLOYMENT_CHECKLIST.md) before launching to production.

<p align="right"><a href="#google-auth-top">↑ Back to top</a></p>
