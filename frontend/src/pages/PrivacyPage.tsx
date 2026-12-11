/**
 * Privacy Policy Page
 */

import LandingNav from '../components/landing/LandingNav';
import LandingFooter from '../components/landing/LandingFooter';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen w-full overflow-y-auto bg-[var(--surface-page)] text-[var(--ink-primary)] antialiased">
      <LandingNav />
      <main id="main-content" className="mx-auto max-w-3xl px-6 py-14 space-y-6">
        <header>
          <span className="font-mono text-xs uppercase tracking-wider text-[var(--accent-ink)]">
            Legal
          </span>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight">Privacy Policy</h1>
          <p className="mt-2 font-mono text-xs text-[var(--ink-muted)]">
            Effective Date: December 2026
          </p>
        </header>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            1. Information We Collect
          </h2>
          <p>
            When you create a VNotes account, we store your name, email address, hashed password (or
            Google OAuth subject ID), workspace preferences, folders, and the audio/video files,
            transcripts, summaries, and notes you choose to upload or create.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            2. Cookies &amp; Authentication
          </h2>
          <p>
            We use a strict <code className="font-mono">HttpOnly</code> session cookie (
            <code className="font-mono">vnotes_session</code>) solely for authenticating requests to
            your workspace. We do not use advertising cookies or cross-site tracking pixels.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            3. Privacy-Friendly Analytics
          </h2>
          <p>
            Optional anonymous usage analytics automatically honor your browser&apos;s Do Not Track
            (<code className="font-mono">DNT</code>) header and can be disabled anytime in Settings.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            4. Your Data Rights (Export &amp; Deletion)
          </h2>
          <p>
            You own your recordings and transcripts. From the Settings page, you can export a
            complete JSON archive of your account data or permanently delete your account and all
            associated media files at any time.
          </p>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
