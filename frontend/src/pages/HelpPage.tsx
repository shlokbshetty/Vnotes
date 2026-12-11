/**
 * Help Page - Editorial Design
 * Usage guide, frequently asked questions, and in-app feedback trigger.
 */

import { useState } from 'react';
import AppPageShell from '../components/AppPageShell';
import FeedbackModal from '../components/FeedbackModal';

interface FAQItem {
  id: number;
  question: string;
  answer: string;
}

const FAQ_ITEMS: readonly FAQItem[] = [
  {
    id: 1,
    question: 'Where are my files stored?',
    answer:
      'Your audio files are stored privately on the backend server in the protected uploads store and linked only to your authenticated user account.',
  },
  {
    id: 2,
    question: 'How does transcription and AI summary work?',
    answer:
      'Open any saved note to generate a speech-to-text transcript and structured summary with key points and action items automatically.',
  },
  {
    id: 3,
    question: 'Can I delete recordings or export my data?',
    answer:
      'Yes! You can delete any recording inside the editor, or export your entire archive as JSON from Settings.',
  },
  {
    id: 4,
    question: 'What audio and video formats are supported?',
    answer:
      'VNotes supports WAV, MP3, M4A, AAC, OGG, FLAC audio files as well as MP4, WebM, MOV, MKV, and AVI uploads.',
  },
];

const HelpPage = () => {
  const [expandedFAQ, setExpandedFAQ] = useState<number | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const toggleFAQ = (id: number) => {
    setExpandedFAQ((prev) => (prev === id ? null : id));
  };

  return (
    <AppPageShell>
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[var(--surface-page)] text-[var(--ink-primary)]">
        <div className="p-xl max-w-4xl mx-auto w-full space-y-8">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-4xl font-display font-bold">How to use VNotes</h1>
              <p className="text-[var(--ink-secondary)] mt-sm text-base">
                Learn how to record, transcribe, organize, and share your voice notes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-on-surface)] hover:opacity-90"
            >
              <span className="material-symbols-outlined text-base">feedback</span>
              Report Bug or Send Feedback
            </button>
          </div>

          {/* Getting Started Section */}
          <section>
            <h2 className="text-2xl font-display font-semibold mb-lg">Getting Started</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-lg">
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
                <div className="flex items-center gap-md mb-md">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-accent text-sm font-bold text-slate-900">
                    1
                  </div>
                  <h3 className="m-0 font-semibold">Start Recording</h3>
                </div>
                <p className="text-[var(--ink-secondary)] text-sm leading-relaxed">
                  Click New Recording in the sidebar or drop an audio/video file directly into the
                  list panel.
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
                <div className="flex items-center gap-md mb-md">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-accent text-sm font-bold text-slate-900">
                    2
                  </div>
                  <h3 className="m-0 font-semibold">Transcribe &amp; Summarize</h3>
                </div>
                <p className="text-[var(--ink-secondary)] text-sm leading-relaxed">
                  Use the Transcript and Insights tabs to transcribe speech and generate key points
                  and action items.
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
                <div className="flex items-center gap-md mb-md">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-accent text-sm font-bold text-slate-900">
                    3
                  </div>
                  <h3 className="m-0 font-semibold">Organize with Folders &amp; Tags</h3>
                </div>
                <p className="text-[var(--ink-secondary)] text-sm leading-relaxed">
                  Create custom folders in the sidebar, star favorites, tag topics, and search
                  across your entire library.
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
                <div className="flex items-center gap-md mb-md">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-accent text-sm font-bold text-slate-900">
                    4
                  </div>
                  <h3 className="m-0 font-semibold">Share &amp; Export</h3>
                </div>
                <p className="text-[var(--ink-secondary)] text-sm leading-relaxed">
                  Export as Markdown, Plain Text, JSON, CSV, or PDF, or create a revocable read-only
                  share link.
                </p>
              </div>
            </div>
          </section>

          {/* FAQ Section */}
          <section>
            <h2 className="text-2xl font-display font-semibold mb-lg">
              Frequently Asked Questions
            </h2>

            <div className="space-y-sm">
              {FAQ_ITEMS.map((item) => {
                const isExpanded = expandedFAQ === item.id;
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      aria-controls={`faq-panel-${item.id}`}
                      onClick={() => toggleFAQ(item.id)}
                      className="w-full px-lg py-md flex items-center justify-between hover:bg-[var(--surface-subtle)] transition-colors"
                    >
                      <h3 className="m-0 font-semibold text-left text-sm">{item.question}</h3>
                      <span
                        aria-hidden="true"
                        className={`material-symbols-outlined text-[var(--ink-muted)] transition-transform duration-200 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      >
                        expand_more
                      </span>
                    </button>

                    {isExpanded && (
                      <div
                        id={`faq-panel-${item.id}`}
                        className="px-lg py-md border-t border-[var(--border-hairline)] bg-[var(--surface-page)]"
                      >
                        <p className="text-[var(--ink-secondary)] text-sm leading-relaxed">
                          {item.answer}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
      </main>
    </AppPageShell>
  );
};

export default HelpPage;
