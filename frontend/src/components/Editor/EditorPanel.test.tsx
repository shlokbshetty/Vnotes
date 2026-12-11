import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import EditorPanel, { Recording } from './EditorPanel';
import { Recording as ApiRecording } from '../../types';

describe('EditorPanel', () => {
  const baseRecording: Recording = {
    id: 'rec-1',
    title: 'Weekly Architecture Sync',
    content: 'Discussed API streaming and testing.',
    date: '12/11/2026',
    duration: 120,
    currentTime: 30,
    isPlaying: false,
    isRecording: false,
  };

  const fullRecording: ApiRecording = {
    id: 'rec-1',
    filename: 'sync.wav',
    originalName: 'Weekly Architecture Sync',
    duration: 120,
    size: 4096,
    type: 'audio/wav',
    isVideo: false,
    notes: 'Discussed API streaming and testing.',
    transcription: 'Full real audio transcript for architecture sync.',
    summary: 'Agreed to roll out SQLite persistence and range streaming.',
    keyPoints: ['SQLite schema finalized', 'Range requests tested'],
    actionItems: ['Ship Phase 3 frontend'],
    keyMoments: [{ time: '00:45', label: 'SQLite decision' }],
    tags: ['architecture'],
    createdAt: '2026-12-11T10:00:00Z',
  };

  let onUpdate: ReturnType<typeof vi.fn<(recording: Partial<Recording>) => void>>;
  let onPlayPause: ReturnType<typeof vi.fn<(isPlaying: boolean) => void>>;
  let onSeek: ReturnType<typeof vi.fn<(time: number) => void>>;

  beforeEach(() => {
    onUpdate = vi.fn();
    onPlayPause = vi.fn();
    onSeek = vi.fn();
  });

  it('renders real transcript and AI insights without mock personas', () => {
    render(
      <EditorPanel
        recording={baseRecording}
        fullRecording={fullRecording}
        onUpdate={onUpdate}
        onPlayPause={onPlayPause}
        onSeek={onSeek}
      />
    );

    expect(screen.getByText('Smart Editor')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Transcript' }));
    expect(
      screen.getByText('Full real audio transcript for architecture sync.')
    ).toBeInTheDocument();
    expect(screen.queryByText(/Jane Doe/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Marcus Kane/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Insights' }));
    expect(screen.getByText('AI Executive Summary')).toBeInTheDocument();
    expect(
      screen.getByText('Agreed to roll out SQLite persistence and range streaming.')
    ).toBeInTheDocument();
    expect(screen.getByText('SQLite schema finalized')).toBeInTheDocument();
    expect(screen.getByText('Ship Phase 3 frontend')).toBeInTheDocument();
    expect(screen.queryByText(/Mark, CTO/i)).not.toBeInTheDocument();
  });

  it('supports inline title editing, Escape cancellation, and key moments pinning', async () => {
    const onAddKeyMoment = vi.fn().mockResolvedValue(undefined);

    render(
      <EditorPanel
        recording={baseRecording}
        fullRecording={fullRecording}
        onUpdate={onUpdate}
        onPlayPause={onPlayPause}
        onSeek={onSeek}
        onAddKeyMoment={onAddKeyMoment}
      />
    );

    fireEvent.click(screen.getByRole('heading', { name: /Weekly Architecture Sync/i }));
    const input = screen.getByDisplayValue('Weekly Architecture Sync');
    fireEvent.change(input, { target: { value: 'Temporary Title' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onUpdate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('heading', { name: /Weekly Architecture Sync/i }));
    const editInput = screen.getByDisplayValue('Weekly Architecture Sync');
    fireEvent.change(editInput, { target: { value: 'Renamed Note' } });
    fireEvent.keyDown(editInput, { key: 'Enter' });
    expect(onUpdate).toHaveBeenCalledWith({
      title: 'Renamed Note',
      originalName: 'Renamed Note',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Insights' }));
    fireEvent.change(screen.getByLabelText('Key moment label'), {
      target: { value: 'API discussion' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Moment' }));

    await waitFor(() => {
      expect(onAddKeyMoment).toHaveBeenCalledWith('0:30', 'API discussion');
    });
  });

  it('controls playback, speed, skip buttons, waveform seek, and ShareExportModal', () => {
    render(
      <EditorPanel
        recording={baseRecording}
        onUpdate={onUpdate}
        onPlayPause={onPlayPause}
        onSeek={onSeek}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'play_arrow' }));
    expect(onPlayPause).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByRole('button', { name: 'replay_10' }));
    expect(onSeek).toHaveBeenCalledWith(20);

    fireEvent.click(screen.getByRole('button', { name: 'forward_10' }));
    expect(onSeek).toHaveBeenCalledWith(40);

    const speedBtn = screen.getByRole('button', { name: /Speed: 1\.00x/i });
    fireEvent.click(speedBtn);
    expect(screen.getByRole('button', { name: /Speed: 1\.25x/i })).toBeInTheDocument();

    const waveform = screen.getByTestId('waveform-player');
    vi.spyOn(waveform, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      width: 200,
      top: 0,
      right: 200,
      bottom: 80,
      height: 80,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    fireEvent.click(waveform, { clientX: 100 });
    expect(onSeek).toHaveBeenCalledWith(60);

    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
