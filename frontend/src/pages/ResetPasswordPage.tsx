/**
 * Reset Password Page
 * Complete password reset with a valid token from email or reset link.
 */

import { FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiService } from '../services/api';
import { useToast } from '../contexts/toastContextStore';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [token, setToken] = useState(() => searchParams.get('token') ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      await apiService.resetPassword(token.trim(), password);
      showToast({
        type: 'success',
        title: 'Password updated',
        description: 'You can now sign in with your new password.',
      });
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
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
          <h1 className="font-display text-3xl font-bold tracking-tight">Choose a new password</h1>
          <p className="mt-2 text-sm text-[var(--ink-secondary)]">
            Paste your reset token if it was not filled automatically.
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

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="reset-token"
                className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Reset token
              </label>
              <input
                id="reset-token"
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste reset token"
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3.5 py-2.5 font-mono text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-surface)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reset-password"
                className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                New password (min. 8 characters)
              </label>
              <input
                id="reset-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-surface)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reset-confirm-password"
                className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Confirm new password
              </label>
              <input
                id="reset-confirm-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-surface)] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded-lg bg-[var(--accent-surface)] px-5 py-3 text-sm font-semibold text-[var(--accent-on-surface)] transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {isLoading ? 'Updating password...' : 'Update password'}
            </button>
          </form>
        </div>
      </main>

      <div />
    </div>
  );
}
