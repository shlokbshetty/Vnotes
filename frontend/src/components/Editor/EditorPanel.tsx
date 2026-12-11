import React, { useEffect, useMemo, useRef, useState } from 'react';
import RichEditor from './RichEditor';
import ShareExportModal from '../ShareExportModal';
import { Folder, KeyMoment, Recording as ApiRecording, RecordingPatch } from '../../types';
import { apiService } from '../../services/api';
import { formatDuration, generateWaveformHeights } from '../../utils/formatters';
import './EditorPanel.css';

export interface Recording {
  id: string;
  title: string;
  content: string;
  date: string;
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  isRecording: boolean;
  tags?: string[];
}

interface EditorPanelProps {
  recording: Recording;
  onUpdate: (recording: Partial<Recording> & RecordingPatch) => void;
  onPlayPause: (isPlaying: boolean) => void;
  onSeek: (time: number) => void;
  fullRecording?: ApiRecording;
  folders?: Folder[];
  saveStatus?: 'idle' | 'saving' | 'saved' | 'error';
  isTranscribing?: boolean;
  isSummarizing?: boolean;
  onTranscribe?: () => void;
  onGenerateSummary?: () => void;
  onAddKeyMoment?: (time: string, label: string) => Promise<void> | void;
  onRemoveKeyMoment?: (time: string) => Promise<void> | void;
  onDelete?: () => Promise<void> | void;
  onDurationChange?: (durationSeconds: number) => void;
}

function renderHighlightedText(text: string, query: string): React.ReactNode {
  const trimmed = query.trim();
  if (!trimmed) return text;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, idx) =>
    part.toLowerCase() === trimmed.toLowerCase() ? (
      <mark key={idx} className="rounded bg-primary/25 px-0.5 text-[var(--ink-primary)]">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

function parseTimestampToSeconds(timeLabel: string): number {
  const parts = timeLabel.split(':').map((n) => Number(n));
  if (parts.length === 2 && parts.every(Number.isFinite)) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 3 && parts.every(Number.isFinite)) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return 0;
}

const EditorPanel: React.FC<EditorPanelProps> = ({
  recording,
  onUpdate,
  onPlayPause,
  onSeek,
  fullRecording,
  folders = [],
  saveStatus = 'idle',
  isTranscribing = false,
  isSummarizing = false,
  onTranscribe,
  onGenerateSummary,
  onAddKeyMoment,
  onRemoveKeyMoment,
  onDelete,
  onDurationChange,
}) => {
  const [activeTab, setActiveTab] = useState<'editor' | 'transcript' | 'insights'>('editor');
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [volume, setVolume] = useState(80);
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [editingTitle, setEditingTitle] = useState(false);
  const [localTitle, setLocalTitle] = useState(recording.title);
  const [noteSearch, setNoteSearch] = useState('');
  const [newTagInput, setNewTagInput] = useState('');
  const [momentLabelInput, setMomentLabelInput] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [mediaObjectUrl, setMediaObjectUrl] = useState<string | null>(null);
  const [mediaLoadError, setMediaLoadError] = useState<string | null>(null);

  const mediaRef = useRef<HTMLAudioElement | HTMLVideoElement | null>(null);

  const waveformHeights = useMemo(() => {
    return generateWaveformHeights(recording.id, 120);
  }, [recording.id]);

  // Load authenticated media stream as an Object URL whenever recording changes
  useEffect(() => {
    if (!recording.id || typeof apiService?.fetchAuthenticatedMediaBlobUrl !== 'function') {
      return;
    }

    const controller = new AbortController();
    let createdUrl: string | null = null;

    apiService
      .fetchAuthenticatedMediaBlobUrl(recording.id, controller.signal)
      .then((objectUrl) => {
        if (controller.signal.aborted) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        createdUrl = objectUrl;
        setMediaObjectUrl(objectUrl);
        setMediaLoadError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setMediaObjectUrl(null);
        setMediaLoadError(err instanceof Error ? err.message : null);
      });

    return () => {
      controller.abort();
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [recording.id]);

  // Keep HTMLAudio/HTMLVideo playback synchronized with props & controls
  useEffect(() => {
    const media = mediaRef.current;
    if (!media) return;
    media.playbackRate = playbackSpeed;
    media.volume = Math.max(0, Math.min(1, volume / 100));
  }, [playbackSpeed, volume, mediaObjectUrl]);

  useEffect(() => {
    const media = mediaRef.current;
    if (!media || !mediaObjectUrl) return;
    if (Math.abs(media.currentTime - recording.currentTime) > 1.2) {
      media.currentTime = Math.max(0, recording.currentTime);
    }
  }, [recording.currentTime, mediaObjectUrl]);

  useEffect(() => {
    const media = mediaRef.current;
    if (!media || !mediaObjectUrl) return;
    if (recording.isPlaying) {
      const playPromise = media.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          onPlayPause(false);
        });
      }
    } else {
      media.pause();
    }
  }, [recording.isPlaying, mediaObjectUrl, onPlayPause]);

  // Keyboard playback shortcuts (Space = play/pause, Left/Right = skip 10s)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!recording.id) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.code === 'Space') {
        event.preventDefault();
        onPlayPause(!recording.isPlaying);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        onSeek(Math.max(0, recording.currentTime - 10));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        onSeek(Math.min(recording.duration, recording.currentTime + 10));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    recording.id,
    recording.isPlaying,
    recording.currentTime,
    recording.duration,
    onPlayPause,
    onSeek,
  ]);

  const handleTitleSubmit = () => {
    setEditingTitle(false);
    if (localTitle.trim() && localTitle.trim() !== recording.title) {
      onUpdate({ title: localTitle.trim(), originalName: localTitle.trim() });
    }
  };

  const handleContentChange = (newContent: string) => {
    onUpdate({ content: newContent, notes: newContent });
  };

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (recording.duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percent = Math.max(0, Math.min(1, clickX / rect.width));
    onSeek(percent * recording.duration);
  };

  const tags = fullRecording?.tags ?? recording.tags ?? [];
  const isFavorite = fullRecording?.isFavorite ?? false;
  const isArchived = fullRecording?.isArchived ?? false;
  const transcriptText = fullRecording?.transcription ?? '';
  const summaryText = fullRecording?.summary ?? '';
  const keyPoints = fullRecording?.keyPoints ?? [];
  const actionItems = fullRecording?.actionItems ?? [];
  const keyMoments: KeyMoment[] = fullRecording?.keyMoments ?? [];
  const isVideo = Boolean(fullRecording?.isVideo);

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTagInput.trim().replace(/^#/, '');
    if (!trimmed) return;
    if (!tags.includes(trimmed)) {
      onUpdate({ tags: [...tags, trimmed] });
    }
    setNewTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    onUpdate({ tags: tags.filter((t) => t !== tagToRemove) });
  };

  const handleCreateMoment = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = momentLabelInput.trim();
    if (!label || !onAddKeyMoment) return;
    const timestamp = formatDuration(recording.currentTime || 0);
    await onAddKeyMoment(timestamp, label);
    setMomentLabelInput('');
  };

  const playheadPercent =
    recording.duration > 0 ? Math.min(100, (recording.currentTime / recording.duration) * 100) : 0;

  const editorBody = fullRecording?.notes ?? recording.content;
  const displayTranscript = transcriptText || recording.content;

  return (
    <div className="flex-1 flex flex-col h-full bg-background text-on-surface overflow-hidden">
      {/* Top Header App Bar */}
      <header className="flex justify-between items-center w-full px-6 md:px-8 h-16 bg-surface border-b border-[var(--border-hairline)] shrink-0 select-none gap-3">
        <div className="flex items-center gap-4 md:gap-6 flex-1 min-w-0">
          {/* Smart Search Bar */}
          <div className="relative w-48 lg:w-60 group hidden sm:block">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-base">
              search
            </span>
            <input
              value={noteSearch}
              onChange={(e) => setNoteSearch(e.target.value)}
              className="w-full bg-surface-container-low border border-[var(--border-hairline)] focus:ring-1 focus:ring-primary rounded-lg pl-9 pr-3 text-body-md placeholder:text-on-surface-variant/40 h-9 transition-all text-on-surface outline-none"
              placeholder="Search in note..."
              type="search"
              aria-label="Search in note"
            />
          </div>

          {/* Tab Navigation links */}
          <nav className="flex items-center gap-5 md:ml-4" aria-label="Editor views">
            <button
              type="button"
              onClick={() => setActiveTab('editor')}
              className={`pb-4 pt-4 border-b-2 font-body-md transition-all ${
                activeTab === 'editor'
                  ? 'text-primary border-primary font-bold'
                  : 'text-on-surface-variant border-transparent hover:text-on-surface'
              }`}
            >
              Editor
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('transcript')}
              className={`pb-4 pt-4 border-b-2 font-body-md transition-all ${
                activeTab === 'transcript'
                  ? 'text-primary border-primary font-bold'
                  : 'text-on-surface-variant border-transparent hover:text-on-surface'
              }`}
            >
              Transcript
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('insights')}
              className={`pb-4 pt-4 border-b-2 font-body-md transition-all ${
                activeTab === 'insights'
                  ? 'text-primary border-primary font-bold'
                  : 'text-on-surface-variant border-transparent hover:text-on-surface'
              }`}
            >
              Insights
            </button>
          </nav>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2 md:gap-3 shrink-0">
          {saveStatus !== 'idle' && (
            <span
              role="status"
              className={`hidden md:inline-flex items-center gap-1 font-mono text-[11px] px-2 py-1 rounded ${
                saveStatus === 'error'
                  ? 'text-error'
                  : saveStatus === 'saving'
                    ? 'text-on-surface-variant'
                    : 'text-success'
              }`}
            >
              {saveStatus === 'saving'
                ? 'Saving...'
                : saveStatus === 'error'
                  ? 'Save failed'
                  : 'Saved'}
            </span>
          )}

          {recording.id && (
            <>
              <button
                type="button"
                onClick={() => onUpdate({ isFavorite: !isFavorite })}
                aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                aria-pressed={isFavorite}
                title={isFavorite ? 'Remove favorite' : 'Favorite'}
                className={`p-2 rounded-full transition-colors ${
                  isFavorite
                    ? 'text-amber-400 bg-amber-400/10'
                    : 'text-on-surface-variant hover:bg-surface-container-highest'
                }`}
              >
                <span
                  className="material-symbols-outlined text-xl"
                  style={{ fontVariationSettings: isFavorite ? "'FILL' 1" : undefined }}
                >
                  grade
                </span>
              </button>
              <button
                type="button"
                onClick={() => onUpdate({ isArchived: !isArchived })}
                aria-label={isArchived ? 'Unarchive recording' : 'Archive recording'}
                aria-pressed={isArchived}
                title={isArchived ? 'Unarchive' : 'Archive'}
                className={`p-2 rounded-full transition-colors ${
                  isArchived
                    ? 'text-primary bg-primary/10'
                    : 'text-on-surface-variant hover:bg-surface-container-highest'
                }`}
              >
                <span className="material-symbols-outlined text-xl">archive</span>
              </button>
            </>
          )}

          {recording.id &&
            onDelete &&
            (confirmingDelete ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingDelete(false);
                    void onDelete();
                  }}
                  className="px-2.5 py-1 rounded bg-error text-white text-xs font-semibold"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                aria-label="Delete recording"
                title="Delete recording"
                className="p-2 text-on-surface-variant hover:text-error hover:bg-error/10 rounded-full transition-colors"
              >
                <span className="material-symbols-outlined text-xl">delete</span>
              </button>
            ))}

          <div className="h-6 w-[1px] bg-[var(--border-hairline)] mx-1" />
          <button
            type="button"
            onClick={() => setIsShareModalOpen(true)}
            className="hidden sm:inline-flex px-3.5 py-1.5 border border-outline-variant text-primary rounded-lg text-label-mono font-bold hover:bg-surface-container-highest transition-all"
          >
            Export
          </button>
          <button
            type="button"
            onClick={() => setIsShareModalOpen(true)}
            className="px-4 py-1.5 bg-primary text-on-primary rounded-lg text-label-mono font-bold hover:opacity-95 transition-all"
          >
            Share
          </button>
        </div>
      </header>

      {/* Main Workspace Frame */}
      <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col min-w-0">
        {/* Waveform Header Section */}
        <div className="sticky top-0 z-20 bg-background/95 backdrop-blur-xl border-b border-[var(--border-hairline)] p-6 md:p-8 pb-5 select-none">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between mb-5 gap-4">
            <div className="flex-1 min-w-0">
              {editingTitle ? (
                <input
                  type="text"
                  value={localTitle}
                  onChange={(e) => setLocalTitle(e.target.value)}
                  onBlur={handleTitleSubmit}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleTitleSubmit();
                    if (e.key === 'Escape') {
                      setLocalTitle(recording.title);
                      setEditingTitle(false);
                    }
                  }}
                  className="bg-surface-container-low border-b border-primary text-headline-lg font-headline-lg text-on-surface outline-none w-full py-1 rounded"
                  autoFocus
                />
              ) : (
                <h1
                  onClick={() => {
                    setLocalTitle(recording.title);
                    setEditingTitle(true);
                  }}
                  className="text-headline-lg font-headline-lg text-on-surface mb-2 truncate cursor-pointer hover:text-primary transition-colors flex items-center gap-2 group"
                >
                  {recording.title}
                  <span className="material-symbols-outlined text-sm text-on-surface-variant opacity-0 group-hover:opacity-100 transition-opacity">
                    edit
                  </span>
                </h1>
              )}

              <div className="flex flex-wrap items-center gap-4 text-on-surface-variant">
                <span className="flex items-center gap-1.5 text-label-mono">
                  <span className="material-symbols-outlined text-sm">calendar_today</span>{' '}
                  {recording.date || 'Today'}
                </span>
                <span className="flex items-center gap-1.5 text-label-mono">
                  <span className="material-symbols-outlined text-sm">schedule</span>{' '}
                  {formatDuration(recording.currentTime)} / {formatDuration(recording.duration)}
                </span>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${transcriptText ? 'bg-tertiary' : 'bg-amber-400'}`}
                  />
                  <span
                    className={`text-[10px] font-label-mono uppercase tracking-widest ${
                      transcriptText ? 'text-tertiary' : 'text-amber-400'
                    }`}
                  >
                    {transcriptText ? 'Transcript Ready' : 'Not Transcribed'}
                  </span>
                </div>
              </div>
            </div>

            {/* Folder & AI Quick Actions */}
            {recording.id && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {folders.length > 0 && (
                  <select
                    aria-label="Assign folder"
                    value={fullRecording?.folderId ?? ''}
                    onChange={(e) => onUpdate({ folderId: e.target.value || null })}
                    className="rounded-lg border border-[var(--border-hairline)] bg-surface-container-high px-3 py-1.5 text-xs text-on-surface outline-none"
                  >
                    <option value="">No folder</option>
                    {folders.map((folder) => (
                      <option key={folder.id} value={folder.id}>
                        {folder.name}
                      </option>
                    ))}
                  </select>
                )}

                {onTranscribe && (
                  <button
                    type="button"
                    onClick={onTranscribe}
                    disabled={isTranscribing}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-surface-container-high px-3 py-1.5 text-xs font-semibold text-on-surface hover:border-primary/50 transition-colors disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-sm">subtitles</span>
                    {isTranscribing
                      ? 'Transcribing...'
                      : transcriptText
                        ? 'Re-transcribe'
                        : 'Transcribe'}
                  </button>
                )}

                {onGenerateSummary && (
                  <button
                    type="button"
                    onClick={onGenerateSummary}
                    disabled={isSummarizing}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary/15 border border-primary/30 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/25 transition-colors disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-sm">auto_awesome</span>
                    {isSummarizing ? 'Summarizing...' : 'AI Summary'}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Tags Strip */}
          {recording.id && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-full bg-primary/10 border border-primary/20 px-2.5 py-0.5 text-[11px] font-medium text-primary"
                >
                  #{tag}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    aria-label={`Remove tag ${tag}`}
                    className="hover:text-error"
                  >
                    &times;
                  </button>
                </span>
              ))}
              <form onSubmit={handleAddTag} className="inline-flex items-center">
                <input
                  type="text"
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  placeholder="+ Add tag"
                  aria-label="Add tag"
                  className="w-24 bg-transparent border-b border-transparent focus:border-primary text-xs text-on-surface-variant placeholder:text-on-surface-variant/50 focus:w-32 focus:outline-none transition-all py-0.5"
                />
              </form>
            </div>
          )}

          {/* Hidden/Inline HTML5 Media Player synchronized with controls */}
          {mediaObjectUrl &&
            (isVideo ? (
              <video
                ref={(el) => {
                  mediaRef.current = el;
                }}
                src={mediaObjectUrl}
                controls
                className="mb-4 max-h-56 w-full rounded-lg bg-black"
                onTimeUpdate={(e) => onSeek(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => {
                  const dur = e.currentTarget.duration;
                  if (Number.isFinite(dur) && dur > 0 && onDurationChange) {
                    onDurationChange(dur);
                  }
                }}
                onEnded={() => onPlayPause(false)}
              />
            ) : (
              <audio
                ref={(el) => {
                  mediaRef.current = el;
                }}
                src={mediaObjectUrl}
                preload="metadata"
                className="hidden"
                onTimeUpdate={(e) => onSeek(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => {
                  const dur = e.currentTarget.duration;
                  if (Number.isFinite(dur) && dur > 0 && onDurationChange) {
                    onDurationChange(dur);
                  }
                }}
                onEnded={() => onPlayPause(false)}
              />
            ))}

          {/* High-Fidelity Waveform Visual */}
          <div
            data-testid="waveform-player"
            className="h-20 flex items-end gap-[2px] w-full px-2 cursor-pointer relative"
            onClick={handleWaveformClick}
          >
            <div
              className="absolute left-0 top-0 bottom-0 pointer-events-none border-r border-primary/40"
              style={{ width: `${playheadPercent}%` }}
            />
            {waveformHeights.map((height, i) => {
              const barPercent = (i / 120) * 100;
              const isPlayed = barPercent <= playheadPercent;
              const isCurrent = Math.abs(barPercent - playheadPercent) < 0.8;

              return (
                <div
                  key={i}
                  className={`waveform-bar flex-1 ${
                    isPlayed ? 'bg-primary' : 'bg-outline-variant opacity-40'
                  } ${isCurrent ? 'animate-pulse' : ''}`}
                  style={{
                    height: `${height}%`,
                    boxShadow: isCurrent ? '0 0 8px rgba(183, 196, 255, 0.4)' : undefined,
                  }}
                />
              );
            })}
          </div>

          {/* Media Playback Controls row */}
          <div className="flex flex-wrap items-center justify-between gap-4 mt-4">
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => onSeek(Math.max(0, recording.currentTime - 10))}
                className="text-on-surface-variant hover:text-primary transition-all flex items-center"
              >
                <span className="material-symbols-outlined text-2xl">replay_10</span>
              </button>
              <button
                type="button"
                onClick={() => onPlayPause(!recording.isPlaying)}
                className="w-11 h-11 flex items-center justify-center bg-primary text-on-primary rounded-full hover:scale-105 active:scale-95 transition-all shadow-lg shadow-primary/20"
              >
                <span
                  className="material-symbols-outlined text-2xl font-bold"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  {recording.isPlaying ? 'pause' : 'play_arrow'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onSeek(Math.min(recording.duration, recording.currentTime + 10))}
                className="text-on-surface-variant hover:text-primary transition-all flex items-center"
              >
                <span className="material-symbols-outlined text-2xl">forward_10</span>
              </button>
            </div>

            {mediaLoadError && (
              <span className="text-xs text-on-surface-variant/70 font-mono">
                Audio stream unavailable locally
              </span>
            )}

            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => setPlaybackSpeed((prev) => (prev >= 2.0 ? 0.5 : prev + 0.25))}
                className="text-label-mono text-on-surface-variant hover:text-primary transition-all uppercase tracking-wider font-bold"
              >
                Speed: {playbackSpeed.toFixed(2)}x
              </button>

              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-on-surface-variant text-base">
                  volume_down
                </span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  aria-label="Volume"
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="w-24 h-1 bg-white/10 rounded-full appearance-none outline-none accent-primary cursor-pointer"
                />
                <span className="material-symbols-outlined text-on-surface-variant text-base">
                  volume_up
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Tab specific content layout */}
        <div className="p-6 md:p-8 max-w-4xl mx-auto w-full flex-1 flex flex-col">
          {activeTab === 'editor' && (
            <div className="flex-1 flex flex-col">
              <div className="flex items-center gap-2 mb-6 bg-surface-container-low/50 self-start px-4 py-2 rounded-full border border-[var(--border-hairline)] text-on-surface-variant">
                <span className="material-symbols-outlined text-sm">edit</span>
                <span className="text-label-mono text-[10px] uppercase font-bold tracking-widest">
                  Smart Editor
                </span>
                <div className="h-3 w-[1px] bg-[var(--border-hairline)] mx-2" />
                <span className="text-label-mono text-[10px] uppercase font-bold tracking-widest">
                  Auto-saved Notes
                </span>
              </div>
              <article className="prose prose-invert prose-p:text-body-lg prose-headings:font-headline-md flex-1 flex flex-col">
                <RichEditor
                  key={recording.id || 'empty'}
                  content={editorBody}
                  onContentChange={handleContentChange}
                  placeholder="Start typing your notes here..."
                />
              </article>
            </div>
          )}

          {activeTab === 'transcript' && (
            <div className="space-y-6 pb-12 select-text">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-headline-sm font-headline-sm font-bold text-on-surface">
                  Audio Transcript
                </h2>
                {onTranscribe && recording.id && (
                  <button
                    type="button"
                    onClick={onTranscribe}
                    disabled={isTranscribing}
                    className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:opacity-90 disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-sm">subtitles</span>
                    {isTranscribing
                      ? 'Transcribing...'
                      : transcriptText
                        ? 'Regenerate Transcript'
                        : 'Transcribe Audio'}
                  </button>
                )}
              </div>

              {displayTranscript ? (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-surface-container-low p-6">
                  <p className="whitespace-pre-wrap text-body-lg text-on-surface leading-relaxed">
                    {renderHighlightedText(displayTranscript, noteSearch)}
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[var(--border-hairline)] p-8 text-center">
                  <span className="material-symbols-outlined mb-2 text-3xl text-on-surface-variant opacity-60">
                    graphic_eq
                  </span>
                  <p className="text-sm font-medium text-on-surface">
                    No transcript generated yet.
                  </p>
                  <p className="mt-1 text-xs text-on-surface-variant">
                    Click &ldquo;Transcribe Audio&rdquo; to convert this recording into searchable
                    text.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'insights' && (
            <div className="space-y-6 pb-12">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span
                    className="material-symbols-outlined text-primary text-2xl"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    auto_awesome
                  </span>
                  <h2 className="text-headline-md font-headline-md font-bold text-on-surface">
                    AI Executive Summary
                  </h2>
                </div>
                {onGenerateSummary && recording.id && (
                  <button
                    type="button"
                    onClick={onGenerateSummary}
                    disabled={isSummarizing}
                    className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:opacity-90 disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-sm">auto_awesome</span>
                    {isSummarizing
                      ? 'Generating...'
                      : summaryText
                        ? 'Regenerate Summary'
                        : 'Generate AI Summary'}
                  </button>
                )}
              </div>

              {summaryText ? (
                <div className="space-y-5">
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-surface-container-low p-6">
                    <p className="text-body-lg text-on-surface leading-relaxed whitespace-pre-wrap">
                      {renderHighlightedText(summaryText, noteSearch)}
                    </p>
                  </div>

                  {(keyPoints.length > 0 || actionItems.length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {keyPoints.length > 0 && (
                        <div className="rounded-xl border border-[var(--border-hairline)] bg-surface-container-low p-6">
                          <h3 className="text-sm font-bold uppercase tracking-wider text-primary mb-3 font-label-mono">
                            Key Points
                          </h3>
                          <ul className="space-y-2 text-sm text-on-surface">
                            {keyPoints.map((point, index) => (
                              <li key={index} className="flex items-start gap-2">
                                <span className="text-primary font-mono">&bull;</span>
                                <span>{point}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {actionItems.length > 0 && (
                        <div className="rounded-xl border border-[var(--border-hairline)] bg-surface-container-low p-6">
                          <h3 className="text-sm font-bold uppercase tracking-wider text-tertiary mb-3 font-label-mono">
                            Action Items
                          </h3>
                          <ul className="space-y-2 text-sm text-on-surface">
                            {actionItems.map((item, index) => (
                              <li key={index} className="flex items-start gap-2">
                                <span className="material-symbols-outlined text-base text-tertiary">
                                  check_circle
                                </span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[var(--border-hairline)] p-8 text-center">
                  <p className="text-sm font-medium text-on-surface">
                    No AI summary generated for this recording yet.
                  </p>
                  <p className="mt-1 text-xs text-on-surface-variant">
                    Transcribe the audio first, then generate a structured summary and action items.
                  </p>
                </div>
              )}

              {/* Interactive Key Moments */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-surface-container-low p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <h3 className="text-headline-sm font-headline-sm font-bold text-on-surface">
                    Key Moments
                  </h3>
                  {onAddKeyMoment && recording.id && (
                    <form onSubmit={handleCreateMoment} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={momentLabelInput}
                        onChange={(e) => setMomentLabelInput(e.target.value)}
                        placeholder={`Pin moment at ${formatDuration(recording.currentTime)}`}
                        aria-label="Key moment label"
                        className="rounded-lg border border-[var(--border-hairline)] bg-surface px-3 py-1.5 text-xs text-on-surface outline-none focus:border-primary"
                      />
                      <button
                        type="submit"
                        disabled={!momentLabelInput.trim()}
                        className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary disabled:opacity-50"
                      >
                        Add Moment
                      </button>
                    </form>
                  )}
                </div>

                {keyMoments.length > 0 ? (
                  <ul className="space-y-2">
                    {keyMoments.map((moment) => (
                      <li
                        key={`${moment.time}-${moment.label}`}
                        className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-hairline)] bg-surface px-3 py-2 text-sm"
                      >
                        <button
                          type="button"
                          onClick={() => onSeek(parseTimestampToSeconds(moment.time))}
                          className="flex items-center gap-3 text-left hover:text-primary transition-colors"
                        >
                          <span className="font-mono text-xs text-primary">{moment.time}</span>
                          <span className="text-on-surface">{moment.label}</span>
                        </button>
                        {onRemoveKeyMoment && (
                          <button
                            type="button"
                            onClick={() => onRemoveKeyMoment(moment.time)}
                            aria-label={`Remove moment ${moment.label}`}
                            className="p-1 text-on-surface-variant hover:text-error"
                          >
                            <span className="material-symbols-outlined text-base">close</span>
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-on-surface-variant">
                    No pinned timestamps yet. Add a moment while listening to jump back quickly.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Share & Export Modal */}
      <ShareExportModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        recordingTitle={recording.title}
        recordingId={recording.id || undefined}
        exportRecording={{
          id: recording.id || 'recording',
          title: recording.title,
          date: recording.date,
          duration: recording.duration,
          notes: editorBody,
          transcript: transcriptText,
          summary: summaryText,
          keyPoints,
          actionItems,
          keyMoments,
          tags,
        }}
      />
    </div>
  );
};

export default EditorPanel;
