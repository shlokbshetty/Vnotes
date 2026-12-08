import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ShareExportModal from './ShareExportModal';

describe('ShareExportModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  it('returns null when closed and renders dialog semantics when open', () => {
    const onClose = vi.fn();
    const { container, rerender } = render(
      <ShareExportModal isOpen={false} onClose={onClose} recordingTitle="Standup" />
    );
    expect(container.firstChild).toBeNull();

    rerender(<ShareExportModal isOpen={true} onClose={onClose} recordingTitle="Standup" />);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  it('switches export format and toggles speaker labels switch', () => {
    render(<ShareExportModal isOpen={true} onClose={vi.fn()} recordingTitle="Design Review" />);

    const jsonButton = screen.getByRole('button', { name: /Developer JSON/i });
    fireEvent.click(jsonButton);
    expect(jsonButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Ready to Download (JSON)')).toBeInTheDocument();

    const speakerSwitch = screen.getByRole('switch', { name: /Include Speaker Labels/i });
    expect(speakerSwitch).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(speakerSwitch);
    expect(speakerSwitch).toHaveAttribute('aria-checked', 'false');
  });

  it('submits email invite and copies share link with inline feedback', async () => {
    render(<ShareExportModal isOpen={true} onClose={vi.fn()} recordingTitle="Standup" />);

    fireEvent.change(screen.getByPlaceholderText('Invite by email...'), {
      target: { value: 'teammate@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Invite' }));
    expect(screen.getByText('Invitation sent successfully.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Get shareable link/i }));
    expect(navigator.clipboard.writeText).toHaveBeenCalled();
    expect(await screen.findByText('Shareable link copied to clipboard.')).toBeInTheDocument();
  });

  it('closes on Escape key and Cancel button', () => {
    const onClose = vi.fn();
    render(<ShareExportModal isOpen={true} onClose={onClose} />);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
