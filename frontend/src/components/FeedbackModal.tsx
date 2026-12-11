/**
 * Feedback & Bug Report Modal
 * Allows users to submit categorized feedback or bug reports persisted to the backend.
 */

import { FormEvent, useEffect, useState } from 'react';
import { apiService } from '../services/api';
import { useToast } from '../contexts/toastContextStore';
import { trackEvent } from '../hooks/useAnalytics';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function FeedbackModal({ isOpen, onClose }: FeedbackModalProps) {
  const { showToast } = useToast();
  const [category, setCategory] = useState<'bug' | 'feature' | 'general'>('general');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 5) {
      setError('Please enter at least 5 characters.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await apiService.submitFeedback({
        category,
        message: trimmed,
        pageUrl: typeof window !== 'undefined' ? window.location.pathname : undefined,
      });
      trackEvent('feedback_submitted', { category });
      showToast({
        type: 'success',
        title: 'Thank you for your feedback!',
        description: 'Your message has been logged for our team.',
      });
      setMessage('');
      setCategory('general');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send feedback right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
      id="feedback-backdrop"
      onClick={(e) => {
        if ((e.target as HTMLElement).id === 'feedback-backdrop') {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-modal-title"
        className="w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 text-[var(--ink-primary)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[var(--accent-ink)]">feedback</span>
            <h2 id="feedback-modal-title" className="font-display text-lg font-bold">
              Send Feedback
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close feedback dialog"
            className="rounded p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <p className="mb-4 text-xs text-[var(--ink-secondary)]">
          Found a bug or have an idea for VNotes? Share it directly with us.
        </p>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-error/40 bg-error/10 px-3 py-2 text-xs text-error"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="feedback-category"
              className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Category
            </label>
            <select
              id="feedback-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as 'bug' | 'feature' | 'general')}
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3 py-2 text-sm text-[var(--ink-primary)] outline-none focus:border-primary"
            >
              <option value="general">General feedback</option>
              <option value="bug">Bug report</option>
              <option value="feature">Feature request</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="feedback-message"
              className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Message
            </label>
            <textarea
              id="feedback-message"
              rows={4}
              required
              minLength={5}
              maxLength={2000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe what happened or what you'd like to see..."
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] outline-none focus:border-primary"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[var(--accent-surface)] px-4 py-2 text-xs font-semibold text-[var(--accent-on-surface)] hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? 'Sending...' : 'Submit Feedback'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
