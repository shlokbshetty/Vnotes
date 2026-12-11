import { useEffect, useRef, useState } from 'react';
import { ShareLink } from '../types';
import { apiService } from '../services/api';
import { downloadExportedRecording, ExportableRecording } from '../utils/exportUtils';
import { useToast } from '../contexts/toastContextStore';

interface ShareExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  recordingTitle?: string;
  recordingId?: string;
  exportRecording?: ExportableRecording;
}

type ExportFormat = 'md' | 'txt' | 'json' | 'csv' | 'pdf';

export default function ShareExportModal({
  isOpen,
  onClose,
  recordingTitle = 'Active Recording',
  recordingId,
  exportRecording,
}: ShareExportModalProps) {
  const { showToast } = useToast();
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('md');
  const [includeTimestamps, setIncludeTimestamps] = useState(true);
  const [includeSpeakerLabels, setIncludeSpeakerLabels] = useState(true);
  const [shareLinks, setShareLinks] = useState<ShareLink[]>([]);
  const [loadedForId, setLoadedForId] = useState<string | null>(null);
  const [creatingLink, setCreatingLink] = useState(false);
  const [expiresInHours, setExpiresInHours] = useState<string>('168');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadingLinks = isOpen && Boolean(recordingId) && loadedForId !== recordingId;

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !recordingId) return;
    let cancelled = false;
    apiService
      .listShareLinks(recordingId)
      .then((links) => {
        if (!cancelled) setShareLinks(Array.isArray(links) ? links : []);
      })
      .catch(() => {
        if (!cancelled) setShareLinks([]);
      })
      .finally(() => {
        if (!cancelled) setLoadedForId(recordingId);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, recordingId]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (!isOpen) return null;

  const scheduleNoticeClear = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      setStatusMessage(null);
    }, 3500);
  };

  const copyShareUrl = async (pathOrUrl: string) => {
    const fullUrl = pathOrUrl.startsWith('http')
      ? pathOrUrl
      : `${window.location.origin}${pathOrUrl}`;
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(fullUrl).catch(() => {});
    }
    setStatusMessage('Shareable link copied to clipboard.');
    showToast({ type: 'success', title: 'Link copied', description: fullUrl });
    scheduleNoticeClear();
  };

  const handleCreateOrCopyLink = async () => {
    if (!recordingId) {
      await copyShareUrl(window.location.href);
      return;
    }

    setCreatingLink(true);
    try {
      const hours = expiresInHours ? Number(expiresInHours) : undefined;
      const created = await apiService.createShareLink(recordingId, hours);
      setShareLinks((prev) => [created, ...prev]);
      await copyShareUrl(created.sharePath);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create share link.';
      setStatusMessage(message);
      showToast({ type: 'error', title: 'Share failed', description: message });
    } finally {
      setCreatingLink(false);
    }
  };

  const handleRevokeLink = async (token: string) => {
    if (!recordingId) return;
    try {
      await apiService.revokeShareLink(recordingId, token);
      setShareLinks((prev) => prev.filter((link) => link.token !== token));
      showToast({ type: 'info', title: 'Share link revoked' });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Revoke failed',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const handleDownload = () => {
    const payload: ExportableRecording = exportRecording ?? {
      id: recordingId || 'recording',
      title: recordingTitle,
    };
    downloadExportedRecording(payload, selectedFormat, {
      includeTimestamps,
      includeSpeakerLabels,
    });
    showToast({
      type: 'success',
      title: `Exported as ${selectedFormat.toUpperCase()}`,
      description: payload.title,
    });
    onClose();
  };

  const formatOptions: Array<{
    id: ExportFormat;
    label: string;
    subtitle: string;
    icon: string;
  }> = [
    { id: 'md', label: 'Markdown', subtitle: 'Clean .md document', icon: 'description' },
    { id: 'txt', label: 'Plain Text', subtitle: 'Universal .txt notes', icon: 'notes' },
    { id: 'json', label: 'Developer JSON', subtitle: 'Structured metadata', icon: 'code' },
    { id: 'csv', label: 'Spreadsheet CSV', subtitle: 'Tabular summary', icon: 'table_chart' },
    { id: 'pdf', label: 'Print / PDF', subtitle: 'Browser print layout', icon: 'picture_as_pdf' },
  ];

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
      id="modal-backdrop"
      onClick={(e) => {
        if ((e.target as HTMLElement).id === 'modal-backdrop') {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-export-title"
        className="bg-[var(--surface-elevated)] border border-[var(--border-hairline)] w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl shadow-2xl flex flex-col text-[var(--ink-primary)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-hairline)] bg-[var(--surface-page)]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                ios_share
              </span>
            </div>
            <div>
              <h2
                id="share-export-title"
                className="m-0 text-headline-sm font-headline-sm text-[var(--ink-primary)] font-bold"
              >
                Share &amp; Export
              </h2>
              <p className="text-xs text-[var(--ink-muted)] truncate max-w-xs">{recordingTitle}</p>
            </div>
          </div>
          <button
            type="button"
            className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
            onClick={onClose}
            aria-label="Close modal"
          >
            <span aria-hidden="true" className="material-symbols-outlined">
              close
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Left Section: Public Read-Only Share Links */}
          <div className="p-6 border-b md:border-b-0 md:border-r border-[var(--border-hairline)] bg-[var(--surface-subtle)] flex flex-col justify-between">
            <div>
              <span className="text-label-mono font-label-mono text-[var(--accent-ink)] mb-3 block font-bold tracking-widest uppercase">
                Shareable Read-Only Link
              </span>
              <p className="text-xs text-[var(--ink-secondary)] mb-4">
                Generate a private read-only URL to share audio, transcript, and AI insights.
              </p>

              <div className="mb-3">
                <label
                  htmlFor="share-expiration"
                  className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1"
                >
                  Link expiration
                </label>
                <select
                  id="share-expiration"
                  value={expiresInHours}
                  onChange={(e) => setExpiresInHours(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3 py-2 text-xs text-[var(--ink-primary)] outline-none"
                >
                  <option value="24">24 hours</option>
                  <option value="168">7 days</option>
                  <option value="720">30 days</option>
                  <option value="">Never expires</option>
                </select>
              </div>

              {statusMessage && (
                <p role="status" className="text-xs text-success mb-3">
                  {statusMessage}
                </p>
              )}

              {loadingLinks ? (
                <p className="text-xs text-[var(--ink-muted)]">Loading active links...</p>
              ) : shareLinks.length > 0 ? (
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {shareLinks.map((link) => (
                    <div
                      key={link.token}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3 py-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => copyShareUrl(link.sharePath)}
                        className="truncate text-left font-mono text-[var(--accent-ink)] hover:underline"
                        title="Copy share URL"
                      >
                        {link.sharePath}
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => copyShareUrl(link.sharePath)}
                          className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                          aria-label={`Copy ${link.sharePath}`}
                        >
                          <span className="material-symbols-outlined text-sm">content_copy</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRevokeLink(link.token)}
                          className="p-1 text-[var(--ink-muted)] hover:text-error"
                          aria-label={`Revoke ${link.sharePath}`}
                        >
                          <span className="material-symbols-outlined text-sm">delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--ink-muted)]">
                  No active share links for this note yet.
                </p>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={handleCreateOrCopyLink}
                disabled={creatingLink}
                className="w-full py-2.5 bg-[var(--surface-page)] border border-[var(--border-hairline)] hover:border-primary/50 text-[var(--ink-primary)] text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-base">
                  link
                </span>
                {creatingLink
                  ? 'Creating link...'
                  : recordingId
                    ? 'Create & copy share link'
                    : 'Get shareable link'}
              </button>
            </div>
          </div>

          {/* Right Section: Export */}
          <div className="p-6 flex flex-col justify-between bg-[var(--surface-elevated)]">
            <div>
              <span className="text-label-mono font-label-mono text-[var(--accent-ink)] mb-4 block font-bold tracking-widest uppercase">
                Export Document
              </span>

              <div className="grid grid-cols-1 gap-2 mb-5">
                {formatOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selectedFormat === option.id}
                    onClick={() => setSelectedFormat(option.id)}
                    className={`flex items-center justify-between p-2.5 rounded-lg border text-left transition-all ${
                      selectedFormat === option.id
                        ? 'bg-primary/10 border-primary text-[var(--ink-primary)]'
                        : 'bg-[var(--surface-page)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:border-primary/40'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="material-symbols-outlined text-[var(--accent-ink)] text-lg"
                      >
                        {option.icon}
                      </span>
                      <div>
                        <p className="text-xs font-bold text-[var(--ink-primary)]">
                          {option.label}
                        </p>
                        <p className="text-[11px] text-[var(--ink-muted)]">{option.subtitle}</p>
                      </div>
                    </div>
                    {selectedFormat === option.id && (
                      <span
                        aria-hidden="true"
                        className="material-symbols-outlined text-[var(--accent-ink)] text-base"
                      >
                        check_circle
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--ink-secondary)]">
                    Include Timestamps
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={includeTimestamps}
                    aria-label="Include Timestamps"
                    onClick={() => setIncludeTimestamps((prev) => !prev)}
                    className={`w-10 h-5 rounded-full relative transition-colors ${
                      includeTimestamps ? 'bg-primary' : 'bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <span
                      className={`w-3.5 h-3.5 bg-white rounded-full absolute top-[3px] transition-all ${
                        includeTimestamps ? 'right-[3px]' : 'left-[3px]'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--ink-secondary)]">
                    Include Speaker Labels
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={includeSpeakerLabels}
                    aria-label="Include Speaker Labels"
                    onClick={() => setIncludeSpeakerLabels((prev) => !prev)}
                    className={`w-10 h-5 rounded-full relative transition-colors ${
                      includeSpeakerLabels ? 'bg-primary' : 'bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <span
                      className={`w-3.5 h-3.5 bg-white rounded-full absolute top-[3px] transition-all ${
                        includeSpeakerLabels ? 'right-[3px]' : 'left-[3px]'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[var(--border-hairline)] flex items-center justify-between">
              <button
                type="button"
                onClick={onClose}
                className="text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="px-4 py-2 bg-[var(--accent-surface)] text-[var(--accent-on-surface)] font-semibold text-xs rounded-lg shadow-sm hover:opacity-90 transition-opacity flex items-center gap-2"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-base">
                  download
                </span>
                {selectedFormat === 'pdf'
                  ? 'Print / Save PDF'
                  : `Download (${selectedFormat.toUpperCase()})`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
