/**
 * AppPageShell — SideNavBar + main content area + global FeedbackModal
 */

import { ReactNode, useState } from 'react';
import SideNavBar from './SideNavBar';
import FeedbackModal from './FeedbackModal';

interface AppPageShellProps {
  children: ReactNode;
}

export default function AppPageShell({ children }: AppPageShellProps) {
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  return (
    <div className="flex h-full min-h-0 w-full bg-surface" data-testid="app-page-shell">
      <SideNavBar onOpenFeedback={() => setFeedbackOpen(true)} />
      <div className="flex min-w-0 flex-1 flex-col" data-testid="app-page-content">
        {children}
      </div>
      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </div>
  );
}
