/**
 * Terms of Service Page
 */

import LandingNav from '../components/landing/LandingNav';
import LandingFooter from '../components/landing/LandingFooter';

export default function TermsPage() {
  return (
    <div className="min-h-screen w-full overflow-y-auto bg-[var(--surface-page)] text-[var(--ink-primary)] antialiased">
      <LandingNav />
      <main id="main-content" className="mx-auto max-w-3xl px-6 py-14 space-y-6">
        <header>
          <span className="font-mono text-xs uppercase tracking-wider text-[var(--accent-ink)]">
            Legal
          </span>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight">Terms of Service</h1>
          <p className="mt-2 font-mono text-xs text-[var(--ink-muted)]">
            Effective Date: December 2026
          </p>
        </header>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            1. Acceptable Use
          </h2>
          <p>
            You may use VNotes to record, upload, transcribe, and summarize audio and video content
            that you have the legal right and necessary participant consent to record and process.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            2. Ownership of Content
          </h2>
          <p>
            You retain all ownership rights to your audio recordings, transcripts, notes, and AI
            summaries. Creating a shareable link grants read-only access to holders of that URL
            until expiration or revocation.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            3. Plans, Quotas &amp; Termination
          </h2>
          <p>
            Each plan tier provides defined recording, storage, and monthly transcription quotas.
            You may export your data or terminate your account at any time directly from Settings.
          </p>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
