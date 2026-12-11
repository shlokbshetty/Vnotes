import React, { useEffect, useRef, useState } from 'react';

interface ShareExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  recordingTitle?: string;
}

export default function ShareExportModal({
  isOpen,
  onClose,
  recordingTitle = 'Active Recording',
}: ShareExportModalProps) {
  const [selectedFormat, setSelectedFormat] = useState<'pdf' | 'txt' | 'json'>('pdf');
  const [includeSpeakerLabels, setIncludeSpeakerLabels] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
      setInviteSuccess(false);
      setStatusMessage(null);
    }, 3000);
  };

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviteSuccess(true);
    setInviteEmail('');
    scheduleNoticeClear();
  };

  const handleCopyLink = async () => {
    const shareUrl = window.location.href;
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    setStatusMessage('Shareable link copied to clipboard.');
    scheduleNoticeClear();
  };

  const handleDownload = () => {
    setStatusMessage(
      `Prepared ${recordingTitle}.${selectedFormat} (Speaker labels: ${
        includeSpeakerLabels ? 'ON' : 'OFF'
      })`
    );
    onClose();
  };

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
        className="bg-surface-container-low border border-white/10 w-full max-w-2xl rounded-xl overflow-hidden shadow-2xl flex flex-col text-on-surface"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-surface">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                ios_share
              </span>
            </div>
            <h2
              id="share-export-title"
              className="m-0 text-headline-sm font-headline-sm text-on-surface font-bold"
            >
              Share &amp; Export
            </h2>
          </div>
          <button
            type="button"
            className="text-on-surface-variant hover:text-on-surface transition-colors"
            onClick={onClose}
            aria-label="Close modal"
          >
            <span aria-hidden="true" className="material-symbols-outlined">
              close
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Left Section: Collaboration */}
          <div className="p-6 border-r border-white/10 bg-surface-container-lowest flex flex-col justify-between">
            <div>
              <label
                htmlFor="share-invite-email"
                className="text-label-mono font-label-mono text-primary mb-4 block font-bold tracking-widest"
              >
                COLLABORATE
              </label>

              <form onSubmit={handleInvite} className="relative mb-6">
                <input
                  id="share-invite-email"
                  className="w-full bg-surface-container border-b border-outline-variant focus:border-primary transition-all px-3 py-2 text-body-md outline-none rounded-t-lg text-on-surface placeholder:text-outline/50"
                  placeholder="Invite by email..."
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
                <button
                  type="submit"
                  className="absolute right-2 top-1.5 px-3 py-1 bg-primary text-on-primary text-label-mono font-label-mono rounded-lg hover:opacity-90 transition-opacity"
                >
                  Invite
                </button>
              </form>

              {inviteSuccess && (
                <p role="status" className="text-xs text-tertiary mb-3">
                  Invitation sent successfully.
                </p>
              )}

              {statusMessage && (
                <p role="status" className="text-xs text-primary mb-3">
                  {statusMessage}
                </p>
              )}

              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between group">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full overflow-hidden bg-surface-variant border border-white/10 flex items-center justify-center">
                      <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                        person
                      </span>
                    </div>
                    <div>
                      <p className="text-body-md font-bold text-on-surface">Alex Rivera</p>
                      <p className="text-[10px] text-on-surface-variant font-label-mono uppercase tracking-widest">
                        Owner
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between group">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full overflow-hidden bg-surface-variant border border-white/10 flex items-center justify-center text-primary font-bold text-xs">
                      SC
                    </div>
                    <div>
                      <p className="text-body-md text-on-surface">Sarah Chen</p>
                      <p className="text-[10px] text-on-surface-variant font-label-mono uppercase">
                        Can edit
                      </p>
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-on-surface-variant text-sm cursor-pointer hover:text-on-surface"
                  >
                    expand_more
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-white/10 mt-6">
              <button
                type="button"
                onClick={handleCopyLink}
                className="w-full flex items-center justify-between p-3 rounded-lg border border-outline-variant hover:border-primary transition-all text-on-surface group bg-surface-container-high/50"
              >
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="material-symbols-outlined text-primary">
                    link
                  </span>
                  <div className="text-left">
                    <p className="text-label-mono font-label-mono text-primary leading-none font-bold">
                      Get shareable link
                    </p>
                    <p className="text-[11px] text-on-surface-variant mt-1">
                      Anyone with the link can view
                    </p>
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-on-surface-variant group-hover:translate-x-1 transition-transform"
                >
                  chevron_right
                </span>
              </button>
            </div>
          </div>

          {/* Right Section: Export Formats */}
          <div className="p-6 flex flex-col bg-surface-container-low justify-between">
            <div>
              <span className="text-label-mono font-label-mono text-primary mb-4 block font-bold tracking-widest">
                EXPORT DOCUMENT
              </span>
              <div className="grid grid-cols-1 gap-3">
                <button
                  type="button"
                  aria-pressed={selectedFormat === 'pdf'}
                  onClick={() => setSelectedFormat('pdf')}
                  className={`flex items-center gap-4 p-4 rounded-xl border transition-all group relative overflow-hidden text-left ${
                    selectedFormat === 'pdf'
                      ? 'bg-surface-container-high border-primary/40'
                      : 'bg-surface-container border-white/5 hover:border-primary/20'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-secondary text-3xl"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    picture_as_pdf
                  </span>
                  <div>
                    <h3 className="m-0 font-headline-sm text-body-lg text-on-surface font-semibold">
                      PDF Document
                    </h3>
                    <p className="text-on-surface-variant text-xs">
                      Formatted with waveform visual
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  aria-pressed={selectedFormat === 'txt'}
                  onClick={() => setSelectedFormat('txt')}
                  className={`flex items-center gap-4 p-4 rounded-xl border transition-all group relative overflow-hidden text-left ${
                    selectedFormat === 'txt'
                      ? 'bg-surface-container-high border-primary/40'
                      : 'bg-surface-container border-white/5 hover:border-primary/20'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-tertiary text-3xl"
                  >
                    description
                  </span>
                  <div>
                    <h3 className="m-0 font-headline-sm text-body-lg text-on-surface font-semibold">
                      Plain Text
                    </h3>
                    <p className="text-on-surface-variant text-xs">Clean transcript only (.txt)</p>
                  </div>
                </button>

                <button
                  type="button"
                  aria-pressed={selectedFormat === 'json'}
                  onClick={() => setSelectedFormat('json')}
                  className={`flex items-center gap-4 p-4 rounded-xl border transition-all group relative overflow-hidden text-left ${
                    selectedFormat === 'json'
                      ? 'bg-surface-container-high border-primary/40'
                      : 'bg-surface-container border-white/5 hover:border-primary/20'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-primary text-3xl"
                  >
                    data_object
                  </span>
                  <div>
                    <h3 className="m-0 font-headline-sm text-body-lg text-on-surface font-semibold">
                      Developer JSON
                    </h3>
                    <p className="text-on-surface-variant text-xs">
                      Metadata &amp; raw audio markers
                    </p>
                  </div>
                </button>
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-white/5">
              <button
                type="button"
                role="switch"
                aria-checked={includeSpeakerLabels}
                onClick={() => setIncludeSpeakerLabels((prev) => !prev)}
                className="flex items-center gap-3 cursor-pointer select-none"
              >
                <span
                  aria-hidden="true"
                  className={`w-10 h-5 rounded-full p-1 transition-colors relative flex items-center ${
                    includeSpeakerLabels ? 'bg-primary' : 'bg-surface-container-highest'
                  }`}
                >
                  <span
                    className={`w-3 h-3 bg-white rounded-full transition-transform ${
                      includeSpeakerLabels ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
                <span className="text-body-md text-on-surface-variant">Include Speaker Labels</span>
              </button>
            </div>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="px-6 py-4 bg-surface-container-highest flex items-center justify-between border-t border-white/10">
          <p className="text-[11px] text-on-surface-variant font-label-mono uppercase tracking-wider">
            Ready to Download ({selectedFormat.toUpperCase()})
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 text-label-mono font-label-mono border border-outline-variant rounded-lg hover:bg-surface-variant transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="px-6 py-2 bg-primary text-on-primary font-headline-sm text-body-md rounded-lg shadow-lg hover:shadow-primary/20 transition-all active:scale-95 font-bold"
            >
              Download
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
