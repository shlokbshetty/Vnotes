export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton-shimmer rounded-md ${className}`.trim()} />;
}

export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading content"
      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 space-y-3"
    >
      <Skeleton className="h-4 w-2/5" />
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton key={idx} className={`h-3 ${idx === lines - 1 ? 'w-3/5' : 'w-full'}`} />
      ))}
    </div>
  );
}

export function SkeletonList({ count = 4 }: { count?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading list" className="space-y-3 p-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-4 space-y-2.5"
        >
          <Skeleton className="h-4 w-3/4" />
          <div className="flex justify-between">
            <Skeleton className="h-3 w-1/4" />
            <Skeleton className="h-3 w-1/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default Skeleton;
