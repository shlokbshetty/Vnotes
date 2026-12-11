/**
 * RecordingListItem — list row with metadata, tags, favorite marker, and status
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
  isFavorite?: boolean;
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
  type,
  createdAt,
  isPinned = false,
  isFavorite = false,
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

        <div className="flex items-center gap-1.5 shrink-0">
          {isFavorite && (
            <span
              aria-label="Favorite"
              className="material-symbols-outlined text-sm text-amber-400"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              grade
            </span>
          )}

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
            <span
              data-testid="completed-badge"
              className="shrink-0 font-mono text-[11px] font-medium text-[var(--ink-muted)] tabular-nums"
            >
              {type?.startsWith('video/') ? 'VIDEO' : 'AUDIO'}
            </span>
          )}
        </div>
      </div>

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5" data-testid="recording-tags">
          {tags.map((tag) => (
            <span
              key={tag.label}
              className={`rounded-full px-2 py-0.5 text-[11px] font-medium leading-none ${TAG_COLORS[tag.color]}`}
            >
              {tag.label}
            </span>
          ))}
        </div>
      )}

      <div
        data-testid="recording-metadata"
        className="flex items-center justify-between font-mono text-[11px] text-[var(--ink-muted)]"
      >
        <span>{formatDate(createdAt)}</span>
        <span className="tabular-nums">
          {formatDuration(safeDuration)} &middot; {formatCompactSize(safeSize)}
        </span>
      </div>
    </button>
  );
}

export default memo(RecordingListItem);
