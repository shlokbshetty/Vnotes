/**
 * About VNotes Page
 */

import { Link } from 'react-router-dom';
import LandingNav from '../components/landing/LandingNav';
import LandingFooter from '../components/landing/LandingFooter';

export default function AboutPage() {
  return (
    <div className="min-h-screen w-full overflow-y-auto bg-[var(--surface-page)] text-[var(--ink-primary)] antialiased">
      <LandingNav />
      <main id="main-content" className="mx-auto max-w-4xl px-6 py-14 space-y-10">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-[var(--accent-ink)]">
            About VNotes
          </span>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight">
            Built for spoken thoughts that deserve clarity.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[var(--ink-secondary)]">
            VNotes transforms meetings, voice memos, lectures, and interviews into structured notes.
            Capture audio from your browser or upload recordings, run speech-to-text transcription,
            pin key moments to the waveform, and share readable summaries in seconds.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
            <h2 className="font-display text-lg font-bold">Private by Default</h2>
            <p className="mt-2 text-sm text-[var(--ink-secondary)]">
              Media files stay protected behind authenticated streams with zero third-party ad
              tracking and full account data export or deletion.
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
            <h2 className="font-display text-lg font-bold">Actionable Insights</h2>
            <p className="mt-2 text-sm text-[var(--ink-secondary)]">
              Automatically distill long conversations into executive summaries, bullet key points,
              and owner-ready action items.
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
            <h2 className="font-display text-lg font-bold">Fast Search &amp; Organization</h2>
            <p className="mt-2 text-sm text-[var(--ink-secondary)]">
              Filter by audio or video, group with folders and tags, star favorites, and jump right
              back to pinned moments on playback.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-4">
          <Link
            to="/register"
            className="rounded-lg bg-[var(--accent-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-on-surface)]"
          >
            Get started free
          </Link>
          <Link
            to="/pricing"
            className="rounded-lg border border-[var(--border-hairline)] px-5 py-2.5 text-sm font-semibold text-[var(--ink-primary)]"
          >
            Compare plans
          </Link>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
