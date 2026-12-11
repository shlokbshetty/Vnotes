/**
 * 404 Not Found Page
 * Friendly recovery route for unknown paths.
 */

import { Link } from 'react-router-dom';
import { Badge, Card } from '../components/ui';
import LandingNav from '../components/landing/LandingNav';
import LandingFooter from '../components/landing/LandingFooter';
import { useAuth } from '../contexts/authContextStore';

export default function NotFoundPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="flex min-h-screen w-full flex-col overflow-y-auto bg-[var(--surface-page)] text-[var(--ink-primary)] antialiased">
      <LandingNav />
      <main
        id="main-content"
        className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-6 py-16 text-center"
      >
        <Card variant="elevated" padding="lg" className="w-full">
          <Badge variant="primary" size="md">
            404 Not Found
          </Badge>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
            This page couldn&apos;t be found
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-[var(--ink-secondary)]">
            The link may have moved, expired, or never existed. Jump back to your workspace or home
            page below.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="rounded-lg bg-[var(--accent-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-on-surface)] transition-opacity hover:opacity-90"
            >
              Go home
            </Link>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
              >
                Open dashboard
              </Link>
            ) : (
              <Link
                to="/login"
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
              >
                Sign in
              </Link>
            )}
          </div>
        </Card>
      </main>
      <LandingFooter />
    </div>
  );
}
