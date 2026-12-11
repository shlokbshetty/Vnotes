/**
 * Login Page - Editorial Design
 * Email + password sign-in alongside Google OAuth 2.0 authentication.
 */

import { FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiService } from '../services/api';
import { useAuth } from '../contexts/authContextStore';
import { trackEvent } from '../hooks/useAnalytics';

const SESSION_EXPIRED_MESSAGE_KEY = 'vnotes_session_expired_message';

const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isEmailLoading, setIsEmailLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionNotice] = useState<string | null>(() =>
    localStorage.getItem(SESSION_EXPIRED_MESSAGE_KEY)
  );

  useEffect(() => {
    if (localStorage.getItem(SESSION_EXPIRED_MESSAGE_KEY)) {
      localStorage.removeItem(SESSION_EXPIRED_MESSAGE_KEY);
    }
  }, []);

  const nextPath =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/dashboard';

  const handleEmailSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsEmailLoading(true);

    try {
      const response = await apiService.loginWithEmail({ email: email.trim(), password });
      login(response.sessionToken, response.user);
      trackEvent('auth_login_email');
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setIsEmailLoading(false);
    }
  };

  const handleGoogleSignIn = () => {
    setError(null);
    setIsLoading(true);

    try {
      const clientId = import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_ID;

      if (!clientId) {
        setError('Google sign-in failed. Please try again.');
        setIsLoading(false);
        return;
      }

      const state = crypto.randomUUID();
      sessionStorage.setItem('oauth_state', state);

      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: window.location.origin + '/auth/callback',
        response_type: 'code',
        scope: 'openid email profile',
        state,
      });

      window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    } catch {
      setError('Google sign-in failed. Please try again.');
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col justify-between overflow-y-auto bg-[var(--surface-page)] px-6 py-8 text-[var(--ink-primary)] antialiased">
      {/* Top link */}
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
        >
          <span aria-hidden="true">&larr;</span>
          <span>Back to home</span>
        </Link>
        <Link
          to="/pricing"
          className="font-mono text-xs uppercase tracking-wider text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
        >
          Pricing
        </Link>
      </div>

      {/* Main Authentication Card */}
      <main className="mx-auto w-full max-w-md py-8">
        <div className="mb-7 text-center">
          <div className="mb-3 flex items-center justify-center gap-2.5">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-7 w-7 text-[var(--accent-ink)]"
              fill="currentColor"
            >
              <rect x="2" y="10" width="2.5" height="4" rx="1.25" />
              <rect x="6.5" y="6" width="2.5" height="12" rx="1.25" />
              <rect x="11" y="3" width="2.5" height="18" rx="1.25" />
              <rect x="15.5" y="7" width="2.5" height="10" rx="1.25" />
              <rect x="20" y="9" width="2.5" height="6" rx="1.25" />
            </svg>
            <h1 className="m-0 font-display text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
              VNotes
            </h1>
          </div>
          <p className="text-sm font-medium text-[var(--ink-secondary)]">
            Precision intelligence for your voice.
          </p>
          <p className="mt-1.5 font-mono text-xs uppercase tracking-wider text-[var(--ink-muted)]">
            Sign in to access your recordings
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-7 shadow-sm">
          {sessionNotice && !error && (
            <div
              role="status"
              className="mb-5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 py-3 text-sm text-[var(--ink-secondary)]"
            >
              {sessionNotice}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-center gap-3 rounded-lg border border-error/40 bg-error/10 px-4 py-3 text-sm text-error"
            >
              <span className="material-symbols-outlined shrink-0 text-base" aria-hidden="true">
                error
              </span>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleEmailSignIn} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-surface)] focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-[var(--ink-secondary)]"
                >
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-[var(--accent-ink)] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-surface)] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isEmailLoading || isLoading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent-surface)] px-5 py-3 text-sm font-semibold text-[var(--accent-on-surface)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isEmailLoading ? 'Signing in with email...' : 'Sign in'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[var(--border-hairline)]" />
            <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
              or
            </span>
            <div className="h-px flex-1 bg-[var(--border-hairline)]" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isLoading || isEmailLoading}
            className="flex w-full items-center justify-center gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-5 py-3 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                  />
                </svg>
                <span>Sign in with Google</span>
              </>
            )}
          </button>

          <p className="mt-4 text-center text-xs leading-relaxed text-[var(--ink-muted)]">
            New to VNotes? This button handles both sign-up and sign-in.
          </p>

          <p className="mt-4 text-center text-xs text-[var(--ink-secondary)]">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="font-semibold text-[var(--accent-ink)] hover:underline">
              Create one with email
            </Link>
          </p>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="mx-auto flex w-full max-w-5xl items-center justify-between border-t border-[var(--border-hairline)] pt-4 font-mono text-[11px] text-[var(--ink-muted)]">
        <span>VNotes Authentication</span>
        <span>OAuth 2.0 / Session Auth</span>
      </footer>
    </div>
  );
};

export default LoginPage;
