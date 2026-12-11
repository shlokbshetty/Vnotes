/**
 * Onboarding Checklist
 * Guides first-time users through recording/uploading, AI transcription/summary, and organizing/sharing.
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/authContextStore';
import { useToast } from '../contexts/toastContextStore';
import { apiService } from '../services/api';
import { Recording } from '../types';

interface OnboardingChecklistProps {
  recordings: Recording[];
  foldersCount: number;
}

export default function OnboardingChecklist({
  recordings,
  foldersCount,
}: OnboardingChecklistProps) {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);

  if (!user || user.onboarding_completed) {
    return null;
  }

  const hasRecording = recordings.length > 0;
  const hasAiProcessed = recordings.some((r) => Boolean(r.transcription || r.summary));
  const hasOrganized =
    foldersCount > 0 || recordings.some((r) => Boolean(r.folderId || r.isFavorite));

  const steps = [
    {
      title: 'Capture or upload your first voice note',
      description: 'Record straight from your microphone or drop an audio/video file.',
      done: hasRecording,
      actionLabel: 'Start recording',
      to: '/record',
    },
    {
      title: 'Transcribe or summarize with AI',
      description: 'Open a recording in the editor and click Transcribe or AI Summary.',
      done: hasAiProcessed,
      actionLabel: 'Open library',
      to: '/library',
    },
    {
      title: 'Organize in a folder or favorite a note',
      description: 'Group related sessions in folders or share a read-only link.',
      done: hasOrganized,
      actionLabel: 'Organize notes',
      to: '/library',
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;

  const handleDismiss = async () => {
    setSaving(true);
    try {
      await apiService.updateUserProfile({ onboarding_completed: true });
      updateUser?.({ onboarding_completed: true });
      showToast({ type: 'success', title: 'Getting started checklist dismissed' });
    } catch {
      updateUser?.({ onboarding_completed: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-label="Getting started checklist"
      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--accent-ink)]">
            Onboarding &middot; {completedCount}/{steps.length} complete
          </span>
          <h2 className="mt-1 font-display text-lg font-bold text-[var(--ink-primary)]">
            Get started with VNotes
          </h2>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          disabled={saving}
          className="rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Mark complete'}
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        {steps.map((step) => (
          <div
            key={step.title}
            className={`flex flex-col justify-between rounded-lg border p-4 ${
              step.done
                ? 'border-success/40 bg-success/5'
                : 'border-[var(--border-hairline)] bg-[var(--surface-page)]'
            }`}
          >
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`material-symbols-outlined text-lg ${
                    step.done ? 'text-success' : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {step.done ? 'check_circle' : 'radio_button_unchecked'}
                </span>
                <h3 className="text-sm font-semibold text-[var(--ink-primary)]">{step.title}</h3>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {step.description}
              </p>
            </div>
            {!step.done && (
              <Link
                to={step.to}
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-ink)] hover:underline"
              >
                {step.actionLabel} &rarr;
              </Link>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
