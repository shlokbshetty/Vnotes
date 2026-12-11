/**
 * Feedback & Bug Report Modal
 * Allows users to submit categorized feedback or bug reports persisted to the backend.
 */

import { FormEvent, useState } from 'react';
import { apiService } from '../services/api';
import { useToast } from '../contexts/toastContextStore';
import { trackEvent } from '../hooks/useAnalytics';
import { Button, Modal } from './ui';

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
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Send Feedback"
      subtitle="Found a bug or have an idea for VNotes? Share it directly with us."
      size="sm"
      closeLabel="Close feedback dialog"
    >
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-error/40 bg-[var(--status-error-bg)] px-3 py-2 text-xs text-[var(--status-error-fg)]"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="feedback-category"
            className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
          >
            Category
          </label>
          <select
            id="feedback-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as 'bug' | 'feature' | 'general')}
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3 py-2 text-sm text-[var(--ink-primary)] outline-none focus:border-[var(--accent-surface)]"
          >
            <option value="general">General feedback</option>
            <option value="bug">Bug report</option>
            <option value="feature">Feature request</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="feedback-message"
            className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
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
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[var(--accent-surface)]"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" loading={submitting}>
            {submitting ? 'Sending...' : 'Submit Feedback'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
