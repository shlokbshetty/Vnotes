import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ShareExportModal from './ShareExportModal';
import { apiService } from '../services/api';
import { downloadExportedRecording } from '../utils/exportUtils';

vi.mock('../services/api', () => ({
  apiService: {
    listShareLinks: vi.fn(),
    createShareLink: vi.fn(),
    revokeShareLink: vi.fn(),
  },
}));

vi.mock('../utils/exportUtils', () => ({
  downloadExportedRecording: vi.fn(),
}));

describe('ShareExportModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiService.listShareLinks).mockResolvedValue([]);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  it('returns null when closed and renders dialog semantics without fake collaborators', () => {
    const onClose = vi.fn();
    const { container, rerender } = render(
      <ShareExportModal isOpen={false} onClose={onClose} recordingTitle="Standup" />
    );
    expect(container.firstChild).toBeNull();

    rerender(<ShareExportModal isOpen={true} onClose={onClose} recordingTitle="Standup" />);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.queryByText('Alex Rivera')).not.toBeInTheDocument();
    expect(screen.queryByText('Sarah Chen')).not.toBeInTheDocument();
  });

  it('switches export format, toggles switches, and executes real download', () => {
    const onClose = vi.fn();
    render(
      <ShareExportModal
        isOpen={true}
        onClose={onClose}
        recordingTitle="Design Review"
        recordingId="rec-123"
      />
    );

    const jsonButton = screen.getByRole('button', { name: /Developer JSON/i });
    fireEvent.click(jsonButton);
    expect(jsonButton).toHaveAttribute('aria-pressed', 'true');

    const speakerSwitch = screen.getByRole('switch', { name: /Include Speaker Labels/i });
    expect(speakerSwitch).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(speakerSwitch);
    expect(speakerSwitch).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(screen.getByRole('button', { name: /Download \(JSON\)/i }));
    expect(downloadExportedRecording).toHaveBeenCalledWith(
      { id: 'rec-123', title: 'Design Review' },
      'json',
      { includeTimestamps: true, includeSpeakerLabels: false }
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('creates, copies, and revokes persisted share links', async () => {
    vi.mocked(apiService.listShareLinks).mockResolvedValueOnce([]);
    vi.mocked(apiService.createShareLink).mockResolvedValueOnce({
      token: 'tok-abc',
      sharePath: '/share/tok-abc',
      expiresAt: null,
      createdAt: '2026-12-10T00:00:00Z',
    });
    vi.mocked(apiService.revokeShareLink).mockResolvedValueOnce({ message: 'revoked' });

    render(
      <ShareExportModal
        isOpen={true}
        onClose={vi.fn()}
        recordingTitle="Standup"
        recordingId="rec-1"
      />
    );

    fireEvent.click(await screen.findByRole('button', { name: /Create & copy share link/i }));

    await waitFor(() => {
      expect(apiService.createShareLink).toHaveBeenCalledWith('rec-1', 168);
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        expect.stringContaining('/share/tok-abc')
      );
      expect(screen.getByText('/share/tok-abc')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Revoke /share/tok-abc' }));
    await waitFor(() => {
      expect(apiService.revokeShareLink).toHaveBeenCalledWith('rec-1', 'tok-abc');
      expect(screen.queryByText('/share/tok-abc')).not.toBeInTheDocument();
    });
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
