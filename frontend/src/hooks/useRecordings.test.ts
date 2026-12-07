import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useRecordings } from './useRecordings';
import { apiService } from '../services/api';
import { Recording } from '../types';

vi.mock('../services/api', () => ({
  apiService: {
    getRecordings: vi.fn(),
    deleteRecording: vi.fn(),
    addKeyMoment: vi.fn(),
    removeKeyMoment: vi.fn(),
    generateSummary: vi.fn(),
  },
}));

const sampleRecording: Recording = {
  id: 'rec-1',
  filename: 'note.wav',
  originalName: 'Note.wav',
  duration: 42,
  size: 1024,
  type: 'audio/wav',
  isVideo: false,
  createdAt: '2026-12-01T10:00:00Z',
};

describe('useRecordings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches recordings in normal and silent modes and captures errors', async () => {
    vi.mocked(apiService.getRecordings).mockResolvedValueOnce([sampleRecording]);

    const { result } = renderHook(() => useRecordings());

    await act(async () => {
      await result.current.fetchRecordings();
    });

    expect(result.current.recordings).toEqual([sampleRecording]);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();

    // Silent fetch preserves loading=false
    vi.mocked(apiService.getRecordings).mockResolvedValueOnce([
      sampleRecording,
      { ...sampleRecording, id: 'rec-2' },
    ]);
    await act(async () => {
      await result.current.fetchRecordings(undefined, { silent: true });
    });
    expect(result.current.recordings).toHaveLength(2);
    expect(result.current.loading).toBe(false);

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(apiService.getRecordings).mockRejectedValueOnce(new Error('Network down'));
    await act(async () => {
      await result.current.fetchRecordings();
    });
    expect(result.current.error).toBe('Failed to load recordings');
    errSpy.mockRestore();
  });

  it('supports adding, updating key moments/summaries, and deleting recordings', async () => {
    const { result } = renderHook(() => useRecordings());

    act(() => {
      result.current.addRecording(sampleRecording);
    });
    expect(result.current.recordings).toHaveLength(1);

    const withMoment = {
      ...sampleRecording,
      keyMoments: [{ time: '00:15', label: 'Decision' }],
    };
    vi.mocked(apiService.addKeyMoment).mockResolvedValueOnce(withMoment);
    await act(async () => {
      await result.current.addKeyMoment('rec-1', '00:15', 'Decision');
    });
    expect(result.current.recordings[0].keyMoments).toHaveLength(1);

    vi.mocked(apiService.removeKeyMoment).mockResolvedValueOnce(sampleRecording);
    await act(async () => {
      await result.current.removeKeyMoment('rec-1', '00:15');
    });
    expect(result.current.recordings[0].keyMoments).toBeUndefined();

    const withSummary = { ...sampleRecording, summary: 'Concise summary' };
    vi.mocked(apiService.generateSummary).mockResolvedValueOnce(withSummary);
    await act(async () => {
      await result.current.generateSummary('rec-1');
    });
    expect(result.current.recordings[0].summary).toBe('Concise summary');

    vi.mocked(apiService.deleteRecording).mockResolvedValueOnce({ message: 'Deleted' });
    await act(async () => {
      await result.current.deleteRecording('rec-1');
    });
    expect(result.current.recordings).toEqual([]);
  });
});
