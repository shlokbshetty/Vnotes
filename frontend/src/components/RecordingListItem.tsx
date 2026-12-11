/**
 * RecordingListItem — list row with metadata, tags, and transcription status
 */

import { memo, useCallback } from 'react';
import { formatCompactSize, formatDate, formatDuration } from '../utils/formatters';

export type RecordingStatus = 'transcribing' | 'completed';

export interface RecordingTag {
  label: string;
  color: 'blue' | 'green' | 'red' | 'amber' | 'violet';
}

export interface RecordingListItemProps {
  id: string;
  filename: string;
  originalName: string;
  duration: number;
  size: number;
  type: string;
  userId: string;
  createdAt: string;
  isPinned?: boolean;
  tags?: RecordingTag[];
  status?: RecordingStatus;
  isActive?: boolean;
  onSelect?: (id: string) => void;
}

const TAG_COLORS: Record<RecordingTag['color'], string> = {
  blue: 'bg-blue-400/10 text-blue-600 dark:text-blue-300',
  green: 'bg-success-accent/10 text-emerald-700 dark:text-success-accent',
  red: 'bg-secondary-accent/10 text-rose-700 dark:text-secondary-accent',
  amber: 'bg-amber-400/10 text-amber-700 dark:text-amber-300',
  violet: 'bg-violet-400/10 text-violet-700 dark:text-violet-300',
};

function RecordingListItem({
  id,
  originalName,
  duration,
  size,
  createdAt,
  isPinned = false,
  tags = [],
  status = 'completed',
  isActive = false,
  onSelect,
}: RecordingListItemProps) {
  const isTranscribing = status === 'transcribing';
  const safeDuration = Number.isFinite(duration) ? Math.max(0, duration) : 0;
  const safeSize = Number.isFinite(size) ? Math.max(0, size) : 0;

  const handleClick = useCallback(() => {
    onSelect?.(id);
  }, [onSelect, id]);

  return (
    <button
      type="button"
      role="option"
      aria-selected={isActive}
      aria-busy={isTranscribing}
      data-testid={`recording-list-item-${id}`}
      onClick={handleClick}
      className={`
        mb-3 flex w-full flex-col gap-2 rounded-xl border p-4 text-left transition-colors duration-150
        ${
          isActive
            ? 'border-primary/50 bg-[var(--surface-subtle)] dark:bg-surface-container shadow-sm'
            : 'border-black/10 bg-[var(--surface-elevated)] hover:border-black/20 dark:border-white/10 dark:bg-surface-container-low dark:hover:border-white/20 dark:hover:bg-surface-container/40'
        }
        ${isTranscribing ? 'opacity-50' : 'opacity-100'}
      `}
    >
      <div className="flex w-full items-start justify-between gap-3">
        <h3 className="m-0 flex-1 font-headline-sm text-sm font-semibold leading-snug text-[var(--ink-primary)] line-clamp-2">
          {isPinned && (
            <span
              aria-hidden="true"
              className="material-symbols-outlined mr-1.5 align-middle text-sm text-[var(--accent-ink)] select-none"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              push_pin
            </span>
          )}
          {originalName}
        </h3>

        {isTranscribing ? (
          <span
            data-testid="transcribing-badge"
            className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] tracking-wider text-[var(--accent-ink)] select-none"
          >
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 animate-spin rounded-full border border-current border-t-transparent"
            />
            LIVE
          </span>
        ) : (
          <>
            <span data-testid="completed-badge" className="sr-only">
              Completed
            </span>
            {isActive && (
              <div className="flex shrink-0 items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[var(--accent-ink)]"
                />
                <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[var(--accent-ink)]">
                  Active
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Metadata pills */}
      <div
        data-testid="recording-metadata"
        className="flex flex-wrap gap-2 font-mono text-[11px] text-[var(--ink-muted)]"
      >
        <span className="shrink-0 rounded border border-black/10 bg-black/[0.03] px-2 py-0.5 dark:border-white/10 dark:bg-white/[0.04]">
          {formatDate(createdAt)}
        </span>
        <span className="shrink-0 rounded border border-black/10 bg-black/[0.03] px-2 py-0.5 dark:border-white/10 dark:bg-white/[0.04]">
          {formatDuration(safeDuration)}
        </span>
        <span className="shrink-0 rounded border border-black/10 bg-black/[0.03] px-2 py-0.5 dark:border-white/10 dark:bg-white/[0.04]">
          {formatCompactSize(safeSize)}
        </span>
      </div>

      {/* Tags */}
      {tags.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1.5" data-testid="recording-tags">
          {tags.map((tag) => (
            <span
              key={`${id}-${tag.label}`}
              className={`rounded px-1.5 py-0.5 font-mono text-[10px] tracking-wider ${
                TAG_COLORS[tag.color] || 'bg-primary/10 text-primary'
              }`}
            >
              #{tag.label}
            </span>
          ))}
        </div>
      )}
    </button>
  );
}

export default memo(RecordingListItem);
