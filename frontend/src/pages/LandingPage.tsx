import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/authContextStore';
import LandingNav from '../components/landing/LandingNav';
import LandingHero from '../components/landing/LandingHero';
import WorkflowSection from '../components/landing/WorkflowSection';
import CapabilitiesSection from '../components/landing/CapabilitiesSection';
import LandingFooter from '../components/landing/LandingFooter';

export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="h-full w-full overflow-y-auto scroll-smooth bg-[var(--surface-page)] text-[var(--ink-primary)] antialiased">
      <LandingNav />

      <main id="main-content" role="main">
        <LandingHero isAuthenticated={isAuthenticated} />
        <WorkflowSection />
        <CapabilitiesSection />

        {/* Bottom CTA Band */}
        <section
          aria-labelledby="landing-cta-heading"
          className="bg-[var(--surface-page)]"
        >
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 py-16 sm:flex-row sm:items-center lg:px-8">
            <div>
              <h2
                id="landing-cta-heading"
                className="font-display text-2xl font-bold tracking-tight text-[var(--ink-primary)]"
              >
                Ready to capture your next session?
              </h2>
              <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                Sign in with Google to start recording and organizing audio notes immediately.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to={isAuthenticated ? '/library' : '/login'}
                className="rounded-lg bg-[var(--accent-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-on-surface)] transition-opacity hover:opacity-90"
              >
                {isAuthenticated ? 'Go to library' : 'Start with Google'}
              </Link>
              <Link
                to="/pricing"
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
              >
                Compare plans
              </Link>
            </div>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}
