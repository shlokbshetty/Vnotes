import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/authContextStore';
import ThemeToggle from '../ThemeToggle';

export default function LandingNav() {
  const { isAuthenticated } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header
      className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--surface-page)]/95 backdrop-blur-sm"
      role="banner"
    >
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 lg:px-8">
        {/* Brand */}
        <Link
          to="/"
          className="flex items-center gap-2.5 text-[var(--ink-primary)] transition-opacity hover:opacity-85"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-6 w-6 text-[var(--accent-ink)]"
            fill="currentColor"
          >
            <rect x="2" y="10" width="2.5" height="4" rx="1.25" />
            <rect x="6.5" y="6" width="2.5" height="12" rx="1.25" />
            <rect x="11" y="3" width="2.5" height="18" rx="1.25" />
            <rect x="15.5" y="7" width="2.5" height="10" rx="1.25" />
            <rect x="20" y="9" width="2.5" height="6" rx="1.25" />
          </svg>
          <span className="font-display text-lg font-bold tracking-tight">VNotes</span>
        </Link>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-8 md:flex" aria-label="Primary">
          <a
            href="#workflow"
            className="text-sm font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
          >
            Workflow
          </a>
          <a
            href="#capabilities"
            className="text-sm font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
          >
            Capabilities
          </a>
          <Link
            to="/pricing"
            className="text-sm font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
          >
            Pricing
          </Link>
          <Link
            to="/about"
            className="text-sm font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
          >
            About
          </Link>
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-3">
          <ThemeToggle />

          <div className="hidden items-center gap-3 sm:flex">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="rounded-lg bg-[var(--accent-surface)] px-4 py-2 text-sm font-semibold text-[var(--accent-on-surface)] transition-opacity hover:opacity-90"
              >
                Open workspace
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3 py-2 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                >
                  Sign in
                </Link>
                <Link
                  to="/login"
                  className="rounded-lg bg-[var(--accent-surface)] px-4 py-2 text-sm font-semibold text-[var(--accent-on-surface)] transition-opacity hover:opacity-90"
                >
                  Start recording
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--ink-primary)] md:hidden"
            aria-expanded={mobileMenuOpen}
            aria-controls="landing-mobile-nav"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            <svg
              aria-hidden="true"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              {mobileMenuOpen ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <div
          id="landing-mobile-nav"
          className="border-t border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-6 py-4 md:hidden"
        >
          <nav className="flex flex-col gap-3" aria-label="Mobile primary">
            <a
              href="#workflow"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Workflow
            </a>
            <a
              href="#capabilities"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Capabilities
            </a>
            <Link
              to="/pricing"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Pricing
            </Link>
            <Link
              to="/about"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              About
            </Link>
            <div className="mt-2 flex flex-col gap-2 border-t border-[var(--border-hairline)] pt-3">
              {isAuthenticated ? (
                <Link
                  to="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg bg-[var(--accent-surface)] px-4 py-2 text-center text-sm font-semibold text-[var(--accent-on-surface)]"
                >
                  Open workspace
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-center text-sm font-medium text-[var(--ink-primary)]"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg bg-[var(--accent-surface)] px-4 py-2 text-center text-sm font-semibold text-[var(--accent-on-surface)]"
                  >
                    Start recording
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
