/**
 * RecordingsListPanel — searchable, filterable, sortable list with capture & upload controls
 */

import { useMemo, useState } from 'react';
import RecordingListItem, {
  RecordingListItemProps,
  RecordingStatus,
  RecordingTag,
} from './RecordingListItem';
import { Recording } from '../types';
import { Button, EmptyState, SkeletonList } from './ui';

const TAG_PALETTE: Array<RecordingTag['color']> = ['blue', 'green', 'amber', 'violet', 'red'];

function mapRecording(
  rec: Recording,
  userId: string
): Omit<RecordingListItemProps, 'isActive' | 'onSelect'> {
  const status: RecordingStatus =
    (rec as Recording & { status?: RecordingStatus }).status ?? 'completed';

  const rawTags = rec.tags ?? [];
  const tags: RecordingTag[] = rawTags.map((tag, idx) =>
    typeof tag === 'string'
      ? { label: tag, color: TAG_PALETTE[idx % TAG_PALETTE.length] }
      : (tag as RecordingTag)
  );

  return {
    id: rec.id,
    filename: rec.filename,
    originalName: rec.originalName,
    duration: rec.duration,
    size: rec.size,
    type: rec.type,
    userId,
    createdAt: rec.createdAt,
    isPinned: (rec as Recording & { isPinned?: boolean }).isPinned ?? false,
    isFavorite: rec.isFavorite ?? false,
    tags,
    status,
  };
}

interface RecordingsListPanelProps {
  recordings: Recording[];
  userId?: string;
  activeId?: string;
  onSelect: (id: string) => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onStartRecording?: () => void;
  onStopRecording?: () => void;
  isRecordingActive?: boolean;
  onUploadClick?: () => void;
  onDropFile?: (file: File) => void;
  titleLabel?: string;
}

export default function RecordingsListPanel({
  recordings,
  userId = '',
  activeId,
  onSelect,
  loading = false,
  error = null,
  onRetry,
  onStartRecording,
  onStopRecording,
  isRecordingActive = false,
  onUploadClick,
  onDropFile,
  titleLabel = 'Recent',
}: RecordingsListPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'all' | 'audio' | 'video'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'transcribed' | 'pending'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'duration' | 'title'>('newest');
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = recordings.filter((rec) => {
      if (q) {
        const hay =
          `${rec.originalName} ${rec.filename} ${rec.transcription || ''} ${rec.summary || ''} ${(rec.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (typeFilter === 'audio' && rec.isVideo) return false;
      if (typeFilter === 'video' && !rec.isVideo) return false;
      if (statusFilter === 'transcribed' && !rec.transcription) return false;
      if (statusFilter === 'pending' && Boolean(rec.transcription)) return false;
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case 'duration':
          return (b.duration || 0) - (a.duration || 0);
        case 'title':
          return (a.originalName || '').localeCompare(b.originalName || '');
        case 'newest':
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });
    return sorted;
  }, [recordings, searchQuery, typeFilter, statusFilter, sortBy]);

  if (loading) {
    return (
      <div className="flex h-full flex-col bg-[var(--surface-elevated)]">
        <span className="sr-only">Loading recordings…</span>
        <SkeletonList count={5} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center bg-[var(--surface-elevated)]">
        <p className="text-sm text-[var(--ink-secondary)]">{error}</p>
        {onRetry && (
          <Button variant="primary" size="sm" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`flex h-full flex-col bg-[var(--surface-elevated)] text-[var(--ink-primary)] border-r border-[var(--border-hairline)] select-none relative ${
        isDraggingOver ? 'ring-2 ring-inset ring-primary' : ''
      }`}
      onDragOver={(e) => {
        if (!onDropFile) return;
        e.preventDefault();
        setIsDraggingOver(true);
      }}
      onDragLeave={() => setIsDraggingOver(false)}
      onDrop={(e) => {
        if (!onDropFile) return;
        e.preventDefault();
        setIsDraggingOver(false);
        const file = e.dataTransfer.files?.[0];
        if (file) onDropFile(file);
      }}
    >
      {/* Capture + Search Area */}
      <div className="p-4 border-b border-[var(--border-hairline)] space-y-3">
        {(onStartRecording || onUploadClick) && (
          <div className="flex items-center gap-2">
            {onStartRecording && (
              <button
                type="button"
                onClick={isRecordingActive ? onStopRecording : onStartRecording}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                  isRecordingActive
                    ? 'bg-error text-white animate-pulse'
                    : 'bg-primary text-on-primary hover:opacity-90'
                }`}
              >
                <span className="material-symbols-outlined text-base">
                  {isRecordingActive ? 'stop' : 'mic'}
                </span>
                {isRecordingActive ? 'Stop & Save' : 'Record'}
              </button>
            )}
            {onUploadClick && (
              <button
                type="button"
                onClick={onUploadClick}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-surface-container-low px-3 py-2 text-xs font-semibold text-on-surface hover:border-primary/50 transition-colors"
              >
                <span className="material-symbols-outlined text-base">upload_file</span>
                Upload
              </button>
            )}
          </div>
        )}

        <div className="relative group">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] text-base">
            search
          </span>
          <input
            type="search"
            placeholder="Search notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[var(--surface-page)] border border-[var(--border-hairline)] focus:ring-1 focus:ring-primary rounded-lg pl-9 pr-3 text-body-md placeholder:text-[var(--ink-muted)] h-9 transition-all text-[var(--ink-primary)] outline-none"
            aria-label="Search recordings"
          />
        </div>
      </div>

      {/* Header section (Recent / filter list) */}
      <div className="flex items-center justify-between px-5 pt-4 pb-2 shrink-0">
        <h2 className="text-[10px] font-label-mono text-[var(--ink-muted)] uppercase tracking-wider font-bold">
          {titleLabel} ({filtered.length})
        </h2>
        <button
          type="button"
          onClick={() => setShowFilters((prev) => !prev)}
          aria-expanded={showFilters}
          aria-label="Filter and sort recordings"
          className={`p-1 rounded transition-colors ${
            showFilters || typeFilter !== 'all' || statusFilter !== 'all' || sortBy !== 'newest'
              ? 'text-[var(--accent-ink)] bg-[var(--status-info-bg)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
        >
          <span className="material-symbols-outlined text-base">filter_list</span>
        </button>
      </div>

      {showFilters && (
        <div className="mx-4 mb-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="filter-type" className="text-[var(--ink-secondary)]">
              Media
            </label>
            <select
              id="filter-type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | 'audio' | 'video')}
              className="rounded border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2 py-1 text-[var(--ink-primary)]"
            >
              <option value="all">All types</option>
              <option value="audio">Audio only</option>
              <option value="video">Video only</option>
            </select>
          </div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="filter-status" className="text-[var(--ink-secondary)]">
              Status
            </label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'transcribed' | 'pending')}
              className="rounded border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2 py-1 text-[var(--ink-primary)]"
            >
              <option value="all">All notes</option>
              <option value="transcribed">Transcribed</option>
              <option value="pending">Pending transcript</option>
            </select>
          </div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="filter-sort" className="text-[var(--ink-secondary)]">
              Sort by
            </label>
            <select
              id="filter-sort"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'newest' | 'oldest' | 'duration' | 'title')
              }
              className="rounded border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2 py-1 text-[var(--ink-primary)]"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="duration">Longest first</option>
              <option value="title">Title A–Z</option>
            </select>
          </div>
        </div>
      )}

      {/* List items block */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 pt-1" role="listbox">
        {filtered.length === 0 ? (
          <EmptyState
            icon="mic_none"
            title="No recordings found"
            description="Try adjusting your search or capture a new voice note."
            className="my-4"
          />
        ) : (
          filtered.map((rec) => (
            <RecordingListItem
              key={rec.id}
              {...mapRecording(rec, userId)}
              isActive={activeId === rec.id}
              onSelect={onSelect}
            />
          ))
        )}
      </div>

      {isDraggingOver && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-primary/15 backdrop-blur-xs">
          <p className="rounded-lg bg-surface px-4 py-2 text-xs font-semibold text-primary shadow">
            Drop audio or video file to upload
          </p>
        </div>
      )}
    </div>
  );
}
