import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import TranscriptPanel from './TranscriptPanel';
import { apiService } from '../services/api';
import { Recording } from '../types';

vi.mock('../services/api', () => ({
  apiService: {
    transcribeRecording: vi.fn(),
  },
}));

const baseRecording: Recording = {
  id: 'rec-1',
  filename: 'meeting.wav',
  originalName: 'Weekly Architecture Review.wav',
  duration: 180,
  size: 2048,
  type: 'audio/wav',
  isVideo: false,
  createdAt: '2026-12-01T10:00:00Z',
};

describe('TranscriptPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders empty placeholder when no recording is selected', () => {
    render(<TranscriptPanel recording={null} />);
    expect(screen.getByText('Select a recording to view the transcript')).toBeInTheDocument();
  });

  it('renders existing transcription, summary, key points, and action items', () => {
    const populated: Recording = {
      ...baseRecording,
      transcription: 'Full recorded transcript text.',
      summary: 'High-level executive summary.',
      keyPoints: ['Latency dropped by 40%'],
      actionItems: ['Deploy caching fix'],
    };

    render(<TranscriptPanel recording={populated} />);

    expect(screen.getByText('Full recorded transcript text.')).toBeInTheDocument();
    expect(screen.getByText('High-level executive summary.')).toBeInTheDocument();
    expect(screen.getByText('Latency dropped by 40%')).toBeInTheDocument();
    expect(screen.getByText('Deploy caching fix')).toBeInTheDocument();
    expect(apiService.transcribeRecording).not.toHaveBeenCalled();
  });

  it('auto-triggers transcription when missing and displays errors cleanly', async () => {
    vi.mocked(apiService.transcribeRecording).mockResolvedValueOnce({
      ...baseRecording,
      transcription: 'Auto transcribed text.',
    });

    const { rerender } = render(<TranscriptPanel recording={baseRecording} />);

    await waitFor(() => {
      expect(apiService.transcribeRecording).toHaveBeenCalledWith('rec-1');
      expect(screen.getByText('Auto transcribed text.')).toBeInTheDocument();
    });

    vi.mocked(apiService.transcribeRecording).mockRejectedValueOnce(new Error('Service unavailable'));
    rerender(
      <TranscriptPanel
        recording={{
          ...baseRecording,
          id: 'rec-2',
          transcription: undefined,
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Service unavailable')).toBeInTheDocument();
    });
  });
});
