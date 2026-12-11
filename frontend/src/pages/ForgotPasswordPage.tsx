/**
 * Forgot Password Page
 * Request a password reset link by email.
 */

import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiService } from '../services/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [devToken, setDevToken] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setDevToken(null);
    setIsLoading(true);

    try {
      const response = await apiService.forgotPassword(email.trim());
      setMessage(response.message);
      if (response.devResetToken) {
        setDevToken(response.devResetToken);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset instructions.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col justify-between bg-[var(--surface-page)] px-6 py-8 text-[var(--ink-primary)] antialiased">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link
          to="/login"
          className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
        >
          <span aria-hidden="true">&larr;</span>
          <span>Back to sign in</span>
        </Link>
      </div>

      <main className="mx-auto w-full max-w-md py-8">
        <div className="mb-7 text-center">
          <h1 className="font-display text-3xl font-bold tracking-tight">Reset your password</h1>
          <p className="mt-2 text-sm text-[var(--ink-secondary)]">
            Enter your account email and we&apos;ll send you a reset link.
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-7 shadow-sm">
          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-error/40 bg-error/10 px-4 py-3 text-sm text-error"
            >
              {error}
            </div>
          )}

          {message && (
            <div
              role="status"
              className="mb-5 rounded-lg border border-success/40 bg-success/10 px-4 py-3 text-sm text-[var(--ink-primary)]"
            >
              <p>{message}</p>
              {devToken && (
                <p className="mt-2 text-xs">
                  Development reset link:{' '}
                  <Link
                    to={`/reset-password?token=${encodeURIComponent(devToken)}`}
                    className="font-semibold text-[var(--accent-ink)] underline"
                  >
                    Continue to Reset Password
                  </Link>
                </p>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="forgot-email"
                className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Email address
              </label>
              <input
                id="forgot-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-surface)] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded-lg bg-[var(--accent-surface)] px-5 py-3 text-sm font-semibold text-[var(--accent-on-surface)] transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {isLoading ? 'Sending...' : 'Send reset instructions'}
            </button>
          </form>
        </div>
      </main>

      <div />
    </div>
  );
}
