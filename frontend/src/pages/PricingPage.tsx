import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PricingCard from '../components/PricingCard';
import AppPageShell from '../components/AppPageShell';
import { apiService } from '../services/api';
import type { PricingResponse } from '../types';

const PricingPage = () => {
  const [data, setData] = useState<PricingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPricing = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiService.getPricing();
      setData(response);
    } catch {
      setError('Could not load pricing data. Please try again.');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiService
      .getPricing()
      .then((response) => {
        if (!cancelled) {
          setData(response);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Could not load pricing data. Please try again.');
          setData(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <AppPageShell>
        <div className="flex-1 flex h-screen items-center justify-center bg-background">
          <p className="font-mono text-xs tracking-wider text-neutral-400">Loading pricing...</p>
        </div>
      </AppPageShell>
    );
  }

  if (error || !data) {
    return (
      <AppPageShell>
        <div className="flex-1 flex h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
          <p className="text-neutral-300">
            {error ?? 'Could not load pricing data. Please try again.'}
          </p>
          <button
            type="button"
            onClick={loadPricing}
            className="rounded bg-primary-container text-on-primary-container px-4 py-2 font-mono text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      </AppPageShell>
    );
  }

  return (
    <AppPageShell>
      <div className="flex-1 flex flex-col min-w-0 relative bg-[var(--surface-page)] text-[var(--ink-primary)] overflow-hidden">
        {/* Header */}
        <header className="flex justify-between items-center w-full px-6 lg:px-8 h-16 bg-[var(--surface-page)] border-b border-[var(--border-hairline)] shrink-0">
          <div className="flex items-center gap-8">
            <span className="md:hidden text-headline-md font-headline-md font-bold text-[var(--ink-primary)]">
              VNotes
            </span>
            <nav className="hidden lg:flex items-center gap-6" aria-label="Pricing navigation">
              <Link
                to="/"
                className="text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
              >
                Home
              </Link>
              <Link
                to="/library"
                className="text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
              >
                Library
              </Link>
              <Link
                to="/help"
                className="text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
              >
                Help
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="rounded-lg bg-[var(--accent-surface)] px-4 py-2 text-xs font-semibold text-[var(--accent-on-surface)] transition-opacity hover:opacity-90"
            >
              Get started
            </Link>
          </div>
        </header>

        {/* Content Area */}
        <main className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="max-w-6xl mx-auto px-6 lg:px-8 py-14">
            {/* Title Section */}
            <div className="text-center mb-14">
              <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-[var(--accent-ink)] mb-3">
                Plans &amp; Limits
              </p>
              <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-[var(--ink-primary)] mb-4">
                Clear pricing for solo notes and engineering teams
              </h1>
              <p className="text-base text-[var(--ink-secondary)] max-w-2xl mx-auto">
                Start with generous monthly transcription at zero cost, or upgrade for unlimited
                workspace history and team exports.
              </p>
            </div>

            {/* Pricing Cards */}
            <div
              className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16"
              data-testid="pricing-cards-grid"
            >
              {data.tiers.map((tier) => (
                <PricingCard key={tier.id} {...tier} />
              ))}
              {/* Static Enterprise Tier to complete 3 columns */}
              <PricingCard
                id="enterprise"
                name="Enterprise"
                price={NaN}
                description="Custom model training, SSO, and dedicated API access."
                features={[
                  'Custom Model Training',
                  'SSO & Advanced Security',
                  'Dedicated API Access',
                ]}
                cta="Contact Sales"
                isPopular={false}
              />
            </div>

            {/* Comparison Table */}
            <div
              className="bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-xl overflow-hidden mt-10"
              data-testid="pricing-comparison"
            >
              <div className="px-6 py-5 border-b border-[var(--border-hairline)]">
                <h2 className="m-0 text-lg font-display font-semibold text-[var(--ink-primary)]">
                  Feature Comparison
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[var(--surface-subtle)]">
                      <th className="p-5 font-mono text-xs uppercase tracking-wider text-[var(--ink-muted)] border-b border-[var(--border-hairline)]">
                        Feature
                      </th>
                      <th className="p-5 font-mono text-xs uppercase tracking-wider text-[var(--ink-primary)] border-b border-[var(--border-hairline)]">
                        Free
                      </th>
                      <th className="p-5 font-mono text-xs uppercase tracking-wider text-[var(--accent-ink)] border-b border-[var(--border-hairline)]">
                        Pro
                      </th>
                      <th className="p-5 font-mono text-xs uppercase tracking-wider text-[var(--ink-primary)] border-b border-[var(--border-hairline)]">
                        Enterprise
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {data.comparison.features.map((feature, index) => (
                      <tr key={feature}>
                        <td className="p-5 text-sm text-[var(--ink-secondary)]">{feature}</td>
                        <td className="p-5 text-sm text-[var(--ink-secondary)]">
                          {data.comparison.tiers.free?.[index] ?? '—'}
                        </td>
                        <td className="p-5 text-sm font-semibold text-[var(--ink-primary)]">
                          {data.comparison.tiers.pro?.[index] ?? '—'}
                        </td>
                        <td className="p-5 text-sm text-[var(--ink-secondary)]">
                          {data.comparison.tiers.enterprise?.[index] ?? 'Custom'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Restrained Team Inquiry Callout */}
            <div className="mt-12 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-8 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="m-0 text-lg font-display font-semibold text-[var(--ink-primary)]">
                  Need dedicated retention or custom SSO policies?
                </h2>
                <p className="mt-2 text-sm text-[var(--ink-secondary)] max-w-xl">
                  Workspaces can be provisioned with dedicated ElevenLabs keys, custom retention
                  schedules, and organization-level access controls.
                </p>
              </div>
              <Link
                to="/help"
                className="shrink-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:opacity-85"
              >
                Read documentation
              </Link>
            </div>
          </div>
        </main>
      </div>
    </AppPageShell>
  );
};

export default PricingPage;
