export default function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-full w-full items-center justify-center bg-[var(--surface-page)] text-[var(--ink-muted)]"
    >
      <div className="flex items-center gap-3 font-mono text-xs uppercase tracking-wider">
        <span
          aria-hidden="true"
          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-[var(--accent-ink)] border-t-transparent"
        />
        <span>Loading view...</span>
      </div>
    </div>
  );
}
