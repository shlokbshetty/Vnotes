/**
 * Registration Page
 * Create a new VNotes workspace account with email and password.
 */

import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiService } from '../services/api';
import { useAuth } from '../contexts/authContextStore';
import { trackEvent } from '../hooks/useAnalytics';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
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
      const response = await apiService.register({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      login(response.sessionToken, response.user);
      trackEvent('auth_register_email');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col justify-between overflow-y-auto bg-[var(--surface-page)] px-6 py-8 text-[var(--ink-primary)] antialiased">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
        >
          <span aria-hidden="true">&larr;</span>
          <span>Back to home</span>
        </Link>
        <Link
          to="/login"
          className="font-mono text-xs uppercase tracking-wider text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
        >
          Sign in
        </Link>
      </div>

      <main className="mx-auto w-full max-w-md py-8">
        <div className="mb-7 text-center">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
            Create your account
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-secondary)]">
            Start capturing, transcribing, and organizing your voice notes.
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-7 shadow-sm">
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

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="register-name"
                className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Full name
              </label>
              <input
                id="register-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-surface)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="register-email"
                className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Email address
              </label>
              <input
                id="register-email"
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
              <label
                htmlFor="register-password"
                className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Password (min. 8 characters)
              </label>
              <input
                id="register-password"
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
                htmlFor="register-confirm-password"
                className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Confirm password
              </label>
              <input
                id="register-confirm-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-surface)] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="flex w-full items-center justify-center rounded-lg bg-[var(--accent-surface)] px-5 py-3 text-sm font-semibold text-[var(--accent-on-surface)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[var(--ink-secondary)]">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[var(--accent-ink)] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl items-center justify-between border-t border-[var(--border-hairline)] pt-4 font-mono text-[11px] text-[var(--ink-muted)]">
        <span>VNotes Account</span>
        <Link to="/privacy" className="hover:text-[var(--ink-primary)]">
          Privacy Policy
        </Link>
      </footer>
    </div>
  );
}
