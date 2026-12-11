import { useState } from 'react';
import { Link } from 'react-router-dom';

interface TranscriptSegment {
  id: string;
  timestamp: string;
  speaker: string;
  excerpt: string;
  keyMoment: string;
  actionItem: string;
  playheadBar: number;
}

const PREVIEW_SEGMENTS: readonly TranscriptSegment[] = [
  {
    id: 'seg-1',
    timestamp: '00:14',
    speaker: 'Architecture Lead',
    excerpt:
      'Keep metadata indexing decoupled from file streaming so listing notes stays constant-time as libraries grow.',
    keyMoment: 'Metadata cache design',
    actionItem: 'Benchmark O(1) lookup path before staging deploy.',
    playheadBar: 9,
  },
  {
    id: 'seg-2',
    timestamp: '01:42',
    speaker: 'Systems Engineer',
    excerpt:
      'Audio uploads validate MIME headers up front and assign per-owner permissions before saving to disk.',
    keyMoment: 'Upload ownership boundary',
    actionItem: 'Add integration test covering cross-user 403 responses.',
    playheadBar: 20,
  },
  {
    id: 'seg-3',
    timestamp: '03:05',
    speaker: 'Product Design',
    excerpt:
      'Clicking a timestamped quote should jump directly to that bar on the waveform without reloading the transcript.',
    keyMoment: 'Direct waveform seeking',
    actionItem: 'Bind keyboard focus indicators to active transcript blocks.',
    playheadBar: 31,
  },
];

const WAVEFORM_BARS: readonly number[] = Array.from({ length: 36 }, (_, index) => {
  const amplitude = Math.sin(index * 0.45) * 24 + Math.cos(index * 0.2) * 16;
  return Math.round(28 + Math.abs(amplitude));
});

interface LandingHeroProps {
  isAuthenticated?: boolean;
}

export default function LandingHero({ isAuthenticated = false }: LandingHeroProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeSegment = PREVIEW_SEGMENTS[activeIndex];

  return (
    <section
      aria-labelledby="landing-hero-heading"
      className="border-b border-[var(--border-hairline)] bg-[var(--surface-page)]"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-12 px-6 py-16 lg:grid-cols-12 lg:items-center lg:gap-10 lg:px-8 lg:py-24">
        {/* Editorial Copy */}
        <div className="lg:col-span-6">
          <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-[var(--accent-ink)]">
            Audio Notebook
          </p>
          <h1
            id="landing-hero-heading"
            className="mt-4 font-display text-4xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-5xl sm:leading-[1.1]"
          >
            Turn spoken thoughts into structured, searchable notes.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--ink-secondary)] sm:text-lg">
            Record directly in your browser or upload existing audio and video files. VNotes
            captures crisp transcripts, links key moments to exact timestamps, and keeps every
            recording organized in one quiet workspace.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              to={isAuthenticated ? '/library' : '/login'}
              className="rounded-lg bg-[var(--accent-surface)] px-5 py-3 text-sm font-semibold text-[var(--accent-on-surface)] transition-opacity hover:opacity-90"
            >
              {isAuthenticated ? 'Open workspace' : 'Get started free'}
            </Link>
            <Link
              to="/pricing"
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-5 py-3 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
            >
              View pricing
            </Link>
          </div>

          <dl className="mt-10 grid grid-cols-1 gap-4 border-t border-[var(--border-hairline)] pt-6 text-xs sm:grid-cols-3">
            <div>
              <dt className="font-mono uppercase tracking-wider text-[var(--ink-muted)]">
                Formats
              </dt>
              <dd className="mt-1 font-medium text-[var(--ink-primary)]">WAV, MP3, M4A, WebM</dd>
            </div>
            <div>
              <dt className="font-mono uppercase tracking-wider text-[var(--ink-muted)]">
                Navigation
              </dt>
              <dd className="mt-1 font-medium text-[var(--ink-primary)]">
                Timestamped key moments
              </dd>
            </div>
            <div>
              <dt className="font-mono uppercase tracking-wider text-[var(--ink-muted)]">Access</dt>
              <dd className="mt-1 font-medium text-[var(--ink-primary)]">Google OAuth sessions</dd>
            </div>
          </dl>
        </div>

        {/* Interactive Studio Notebook Preview */}
        <div className="lg:col-span-6">
          <div
            data-testid="hero-interactive-preview"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 shadow-sm"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                  Recording Preview
                </p>
                <p className="mt-1 text-sm font-semibold text-[var(--ink-primary)]">
                  Product Architecture Review.wav
                </p>
              </div>
              <span className="rounded border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 py-1 font-mono text-xs text-[var(--ink-secondary)]">
                04:18
              </span>
            </div>

            {/* Deterministic SVG Waveform */}
            <div className="mt-5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 py-4">
              <div
                className="flex h-16 items-end justify-between gap-1"
                role="img"
                aria-label={`Audio waveform positioned at ${activeSegment.timestamp}`}
              >
                {WAVEFORM_BARS.map((height, barIndex) => {
                  const isBeforePlayhead = barIndex <= activeSegment.playheadBar;
                  return (
                    <span
                      key={barIndex}
                      className="flex-1 rounded-sm transition-colors duration-150"
                      style={{
                        height: `${height}%`,
                        backgroundColor: isBeforePlayhead
                          ? 'var(--accent-ink)'
                          : 'var(--border-hairline)',
                      }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Clickable Timestamped Transcript */}
            <div className="mt-5 space-y-2" role="group" aria-label="Sample transcript timestamps">
              {PREVIEW_SEGMENTS.map((segment, index) => {
                const isSelected = index === activeIndex;
                return (
                  <button
                    key={segment.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setActiveIndex(index)}
                    className={`w-full rounded-lg border px-3.5 py-3 text-left transition-colors ${
                      isSelected
                        ? 'border-[var(--accent-ink)] bg-[var(--surface-subtle)]'
                        : 'border-transparent hover:border-[var(--border-hairline)] hover:bg-[var(--surface-subtle)]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--ink-primary)]">
                        {segment.speaker}
                      </span>
                      <span className="font-mono text-[11px] font-medium text-[var(--accent-ink)]">
                        {segment.timestamp}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {segment.excerpt}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Linked Key Moment & Action Item */}
            <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-2">
              <div className="rounded-lg bg-[var(--surface-subtle)] p-3">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  Key Moment ({activeSegment.timestamp})
                </p>
                <p className="mt-1 text-xs font-semibold text-[var(--ink-primary)]">
                  {activeSegment.keyMoment}
                </p>
              </div>
              <div className="rounded-lg bg-[var(--surface-subtle)] p-3">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  Extracted Action Item
                </p>
                <p className="mt-1 text-xs font-medium text-[var(--ink-secondary)]">
                  {activeSegment.actionItem}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
