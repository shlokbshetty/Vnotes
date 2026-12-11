import { Link } from 'react-router-dom';

export default function LandingFooter() {
  return (
    <footer
      role="contentinfo"
      className="border-t border-[var(--border-hairline)] bg-[var(--surface-page)]"
    >
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-6 py-10 sm:flex-row sm:items-center lg:px-8">
        <div>
          <p className="font-display text-base font-bold text-[var(--ink-primary)]">VNotes</p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Voice recording, transcription, and structured note workflows.
          </p>
        </div>

        <nav
          className="flex flex-wrap items-center gap-6 text-xs font-medium text-[var(--ink-secondary)]"
          aria-label="Footer"
        >
          <Link to="/about" className="hover:text-[var(--ink-primary)]">
            About
          </Link>
          <Link to="/pricing" className="hover:text-[var(--ink-primary)]">
            Pricing
          </Link>
          <Link to="/login" className="hover:text-[var(--ink-primary)]">
            Sign in
          </Link>
          <Link to="/privacy" className="hover:text-[var(--ink-primary)]">
            Privacy
          </Link>
          <Link to="/terms" className="hover:text-[var(--ink-primary)]">
            Terms
          </Link>
          <Link to="/help" className="hover:text-[var(--ink-primary)]">
            Help
          </Link>
        </nav>

        <p className="font-mono text-xs text-[var(--ink-muted)]">&copy; 2026 VNotes</p>
      </div>
    </footer>
  );
}
