interface WorkflowStep {
  step: string;
  title: string;
  badge: string;
  summary: string;
}

const WORKFLOW_STEPS: readonly WorkflowStep[] = [
  {
    step: '01',
    title: 'Capture cleanly',
    badge: 'Direct Mic / Upload',
    summary:
      'Start a microphone session with live duration tracking or drop in existing meeting recordings up to 500 MB.',
  },
  {
    step: '02',
    title: 'Transcribe with precision',
    badge: 'ElevenLabs Scribe',
    summary:
      'Convert spoken audio into readable text with automatic fallback resilience and interactive waveform scrubbing.',
  },
  {
    step: '03',
    title: 'Distill what matters',
    badge: 'Summaries & Key Moments',
    summary:
      'Pin timestamped key moments during playback, extract concise summaries and action items, and search across every note.',
  },
];

export default function WorkflowSection() {
  return (
    <section
      id="workflow"
      aria-labelledby="workflow-heading"
      className="border-b border-[var(--border-hairline)] bg-[var(--surface-page)]"
    >
      <div className="mx-auto max-w-6xl px-6 py-16 lg:px-8 lg:py-20">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-[var(--accent-ink)]">
            Workflow
          </p>
          <h2
            id="workflow-heading"
            className="mt-3 font-display text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl"
          >
            Three steps from raw audio to working notes.
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] md:grid-cols-3 md:divide-x md:divide-y-0">
          {WORKFLOW_STEPS.map((item) => (
            <article key={item.step} className="p-6 lg:p-8">
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-sm font-semibold text-[var(--accent-ink)]">
                  {item.step}
                </span>
                <span className="rounded border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                  {item.badge}
                </span>
              </div>
              <h3 className="mt-5 font-display text-lg font-semibold text-[var(--ink-primary)]">
                {item.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                {item.summary}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
