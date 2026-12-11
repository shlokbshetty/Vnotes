/**
 * Public Shared Recording Page
 * Read-only view for shared recording links (/share/:token).
 */

import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiService } from '../services/api';
import { PublicSharedRecording } from '../types';
import { formatDate, formatDuration } from '../utils/formatters';

function parseTimestampToSeconds(timeLabel: string): number {
  const parts = timeLabel.split(':').map((n) => Number(n));
  if (parts.length === 2 && parts.every(Number.isFinite)) return parts[0] * 60 + parts[1];
  if (parts.length === 3 && parts.every(Number.isFinite)) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return 0;
}

export default function PublicSharePage() {
  const { token = '' } = useParams<{ token: string }>();
  const [data, setData] = useState<PublicSharedRecording | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mediaRef = useRef<HTMLAudioElement | HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!token) {
      return;
    }
    let cancelled = false;
    apiService
      .getPublicShare(token)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'This shared link is unavailable.');
          setData(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleSeekTo = (timeLabel: string) => {
    const media = mediaRef.current;
    if (!media) return;
    media.currentTime = parseTimestampToSeconds(timeLabel);
    void media.play().catch(() => {});
  };

  return (
    <div className="min-h-screen w-full overflow-y-auto bg-[var(--surface-page)] text-[var(--ink-primary)] antialiased">
      <header className="border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)]">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <Link to="/" className="font-display text-lg font-bold text-[var(--ink-primary)]">
            VNotes
          </Link>
          <Link
            to="/register"
            className="rounded-lg bg-[var(--accent-surface)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-on-surface)] hover:opacity-90"
          >
            Create your own voice notes
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-10">
        {loading ? (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-10 text-center">
            <p className="font-mono text-xs text-[var(--ink-muted)]">Loading shared note...</p>
          </div>
        ) : error || !data ? (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-10 text-center">
            <h1 className="font-display text-2xl font-bold">Shared note unavailable</h1>
            <p className="mt-2 text-sm text-[var(--ink-secondary)]">
              {error || 'This link may have expired or been revoked by its owner.'}
            </p>
            <Link
              to="/"
              className="mt-6 inline-block rounded-lg bg-[var(--accent-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-on-surface)]"
            >
              Go to VNotes
            </Link>
          </div>
        ) : (
          <article className="space-y-6">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--accent-ink)]">
                    Shared Voice Note
                  </span>
                  <h1 className="mt-1 font-display text-2xl font-bold text-[var(--ink-primary)]">
                    {data.originalName}
                  </h1>
                  <p className="mt-1 font-mono text-xs text-[var(--ink-muted)]">
                    {formatDate(data.createdAt)} &middot; {formatDuration(data.duration)}
                  </p>
                </div>
                {data.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {data.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-[var(--border-hairline)] px-2.5 py-0.5 text-xs text-[var(--ink-secondary)]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-5">
                {data.isVideo ? (
                  <video
                    ref={(el) => {
                      mediaRef.current = el;
                    }}
                    src={apiService.getPublicShareMediaUrl(token)}
                    controls
                    className="w-full max-h-80 rounded-lg bg-black"
                  />
                ) : (
                  <audio
                    ref={(el) => {
                      mediaRef.current = el;
                    }}
                    src={apiService.getPublicShareMediaUrl(token)}
                    controls
                    className="w-full"
                  />
                )}
              </div>
            </div>

            {data.summary && (
              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
                <h2 className="font-display text-lg font-bold">AI Summary</h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {data.summary}
                </p>

                {(data.keyPoints.length > 0 || data.actionItems.length > 0) && (
                  <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                    {data.keyPoints.length > 0 && (
                      <div>
                        <h3 className="font-mono text-xs uppercase tracking-wider text-[var(--accent-ink)]">
                          Key Points
                        </h3>
                        <ul className="mt-2 space-y-1.5 text-sm text-[var(--ink-secondary)]">
                          {data.keyPoints.map((pt, i) => (
                            <li key={i}>&bull; {pt}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {data.actionItems.length > 0 && (
                      <div>
                        <h3 className="font-mono text-xs uppercase tracking-wider text-success">
                          Action Items
                        </h3>
                        <ul className="mt-2 space-y-1.5 text-sm text-[var(--ink-secondary)]">
                          {data.actionItems.map((item, i) => (
                            <li key={i}>&#9744; {item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}

            {data.keyMoments.length > 0 && (
              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
                <h2 className="font-display text-lg font-bold">Key Moments</h2>
                <ul className="mt-3 space-y-2">
                  {data.keyMoments.map((moment) => (
                    <li key={`${moment.time}-${moment.label}`}>
                      <button
                        type="button"
                        onClick={() => handleSeekTo(moment.time)}
                        className="flex items-center gap-3 text-left text-sm hover:text-[var(--accent-ink)]"
                      >
                        <span className="font-mono text-xs text-[var(--accent-ink)]">
                          {moment.time}
                        </span>
                        <span>{moment.label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {data.notes && (
              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
                <h2 className="font-display text-lg font-bold">Notes</h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {data.notes}
                </p>
              </section>
            )}

            {data.transcription && (
              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
                <h2 className="font-display text-lg font-bold">Transcript</h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {data.transcription}
                </p>
              </section>
            )}
          </article>
        )}
      </main>
    </div>
  );
}
