interface CapabilitySpec {
  label: string;
  detail: string;
}

const CAPABILITY_SPECS: readonly CapabilitySpec[] = [
  {
    label: 'Supported Formats',
    detail: 'WAV, MP3, M4A, AAC, FLAC, MP4, WebM, MOV, MKV, and AVI files.',
  },
  {
    label: 'Search',
    detail: 'Full-text filtering across recording titles, transcriptions, and generated summaries.',
  },
  {
    label: 'Key Moments',
    detail: 'Pin and jump directly to exact playback timestamps on the 120-bar waveform.',
  },
  {
    label: 'Authentication',
    detail: 'Google OAuth 2.0 sign-in with signed JWT sessions and instant server revocation.',
  },
  {
    label: 'Reading Modes',
    detail: 'Warm light paper and low-glare dark surfaces tuned for long editing sessions.',
  },
  {
    label: 'Privacy Controls',
    detail: 'Strict per-user ownership checks with single-click permanent deletion.',
  },
];

export default function CapabilitiesSection() {
  return (
    <section
      id="capabilities"
      aria-labelledby="capabilities-heading"
      className="border-b border-[var(--border-hairline)] bg-[var(--surface-page)]"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-6 py-16 lg:grid-cols-12 lg:px-8 lg:py-20">
        <div className="lg:col-span-5">
          <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-[var(--accent-ink)]">
            Capabilities
          </p>
          <h2
            id="capabilities-heading"
            className="mt-3 font-display text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl"
          >
            Built for daily audio work without interface clutter.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
            Every control inside VNotes serves recording, listening, reading, or organizing.
            Predictable keyboard navigation and high-contrast surfaces keep attention on your notes.
          </p>
        </div>

        <div className="lg:col-span-7">
          <dl className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]">
            {CAPABILITY_SPECS.map((spec) => (
              <div
                key={spec.label}
                className="grid grid-cols-1 gap-2 px-6 py-4 sm:grid-cols-3 sm:items-baseline sm:gap-6"
              >
                <dt className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
                  {spec.label}
                </dt>
                <dd className="text-sm leading-relaxed text-[var(--ink-secondary)] sm:col-span-2">
                  {spec.detail}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
