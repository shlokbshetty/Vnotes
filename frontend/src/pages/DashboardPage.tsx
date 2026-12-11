/**
 * User Dashboard Page
 * Shows greeting, onboarding checklist, quick capture links, usage quota meters, and recent recordings.
 */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AppPageShell from '../components/AppPageShell';
import OnboardingChecklist from '../components/OnboardingChecklist';
import { useAuth } from '../contexts/authContextStore';
import { apiService } from '../services/api';
import { Folder, Recording, UsageStats } from '../types';
import { formatCompactSize, formatDate, formatDuration } from '../utils/formatters';

function formatLimitNumber(value: number | null, suffix = ''): string {
  if (value === null) return 'Unlimited';
  return `${value}${suffix}`;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [usage, setUsage] = useState<UsageStats | null>(null);
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      apiService.getUserUsage().catch(() => null),
      apiService.getRecordings({ sort: 'newest' }).catch(() => []),
      apiService.getFolders().catch(() => []),
    ])
      .then(([usageData, recsData, foldersData]) => {
        if (cancelled) return;
        setUsage(usageData);
        setRecordings(Array.isArray(recsData) ? recsData : []);
        setFolders(Array.isArray(foldersData) ? foldersData : []);
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const plan = usage?.plan ?? user?.plan ?? 'free';
  const recCount = usage?.usage.recordingCount ?? recordings.length;
  const storageBytes = usage?.usage.storageBytes ?? 0;
  const monthlyMinutes = usage?.usage.monthlyTranscriptionMinutes ?? 0;
  const nearQuota =
    (usage?.percentUsed.recordings ?? 0) >= 80 ||
    (usage?.percentUsed.storage ?? 0) >= 80 ||
    (usage?.percentUsed.transcriptionMinutes ?? 0) >= 80;

  return (
    <AppPageShell>
      <main className="flex-1 overflow-y-auto bg-[var(--surface-page)] px-6 py-8 text-[var(--ink-primary)] md:px-10">
        <div className="mx-auto max-w-5xl space-y-8">
          {/* Header & Quick Actions */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-[var(--accent-ink)]">
                Workspace Overview
              </p>
              <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
                Welcome back{user?.name ? `, ${user.name}` : ''}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/record"
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-on-surface)] hover:opacity-90"
              >
                <span className="material-symbols-outlined text-base">mic</span>
                New Recording
              </Link>
              <Link
                to="/library"
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-primary/50"
              >
                <span className="material-symbols-outlined text-base">description</span>
                Open Library
              </Link>
              <Link
                to="/settings"
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-primary/50"
              >
                <span className="material-symbols-outlined text-base">settings</span>
                Settings
              </Link>
            </div>
          </div>

          {/* Onboarding */}
          <OnboardingChecklist recordings={recordings} foldersCount={folders.length} />

          {/* Plan & Usage Section */}
          <section
            aria-label="Plan and usage"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold">Plan &amp; Monthly Usage</h2>
                <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                  Current tier:{' '}
                  <span className="font-mono font-semibold uppercase text-[var(--accent-ink)]">
                    {plan}
                  </span>
                </p>
              </div>
              {plan === 'free' && (
                <Link
                  to="/pricing"
                  className="rounded-lg border border-primary/40 bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20"
                >
                  Upgrade to Pro
                </Link>
              )}
            </div>

            {nearQuota && (
              <div
                role="status"
                className="mt-4 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-[var(--ink-primary)]"
              >
                You are approaching your {plan} plan usage limits.{' '}
                <Link to="/pricing" className="font-semibold text-[var(--accent-ink)] underline">
                  View upgrade options
                </Link>
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
              {/* Recordings Quota */}
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--ink-secondary)]">Saved Recordings</span>
                  <span className="font-mono font-semibold">
                    {recCount} / {formatLimitNumber(usage?.limits.maxRecordings ?? null)}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${usage?.percentUsed.recordings ?? 0}%` }}
                  />
                </div>
              </div>

              {/* Storage Quota */}
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--ink-secondary)]">Media Storage</span>
                  <span className="font-mono font-semibold">
                    {formatCompactSize(storageBytes)} /{' '}
                    {usage?.limits.maxStorageBytes
                      ? formatCompactSize(usage.limits.maxStorageBytes)
                      : 'Unlimited'}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${usage?.percentUsed.storage ?? 0}%` }}
                  />
                </div>
              </div>

              {/* Monthly Minutes Quota */}
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--ink-secondary)]">Monthly Transcription</span>
                  <span className="font-mono font-semibold">
                    {monthlyMinutes}m /{' '}
                    {formatLimitNumber(usage?.limits.maxMonthlyMinutes ?? null, 'm')}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${usage?.percentUsed.transcriptionMinutes ?? 0}%` }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Recent Recordings */}
          <section
            aria-label="Recent recordings"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Recent Recordings</h2>
              <Link
                to="/library"
                className="text-xs font-semibold text-[var(--accent-ink)] hover:underline"
              >
                View all &rarr;
              </Link>
            </div>

            {!loaded ? (
              <p className="mt-4 font-mono text-xs text-[var(--ink-muted)]">
                Loading recent activity...
              </p>
            ) : recordings.length === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed border-[var(--border-hairline)] p-6 text-center">
                <p className="text-sm font-medium text-[var(--ink-primary)]">No recordings yet</p>
                <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                  Capture your first note to see transcripts, key moments, and AI summaries here.
                </p>
                <Link
                  to="/record"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-surface)] px-4 py-2 text-xs font-semibold text-[var(--accent-on-surface)]"
                >
                  Start recording
                </Link>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-[var(--border-hairline)]">
                {recordings.slice(0, 5).map((rec) => (
                  <Link
                    key={rec.id}
                    to={`/library?recording=${encodeURIComponent(rec.id)}`}
                    className="flex items-center justify-between gap-4 py-3 transition-colors hover:bg-[var(--surface-subtle)] px-2 rounded-lg"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                        {rec.originalName}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                        {formatDate(rec.createdAt)} &middot;{' '}
                        {rec.summary
                          ? 'AI summarized'
                          : rec.transcription
                            ? 'Transcribed'
                            : 'Captured'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-xs text-[var(--ink-muted)]">
                        {formatDuration(rec.duration)}
                      </span>
                      <span className="material-symbols-outlined text-base text-[var(--ink-muted)]">
                        chevron_right
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </AppPageShell>
  );
}
