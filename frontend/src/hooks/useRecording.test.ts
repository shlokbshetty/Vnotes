import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useRecording } from './useRecording';
import { apiService } from '../services/api';

vi.mock('../services/api', () => ({
  apiService: {
    uploadRecording: vi.fn(),
  },
}));

describe('useRecording', () => {
  const stopTrack = vi.fn();
  let mockRecorderInstance: {
    state: string;
    stream: { getTracks: () => Array<{ stop: () => void }> };
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    ondataavailable: ((event: { data: Blob }) => void) | null;
    onstop: (() => void) | null;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();

    mockRecorderInstance = {
      state: 'inactive',
      stream: { getTracks: () => [{ stop: stopTrack }] },
      start: vi.fn(() => {
        mockRecorderInstance.state = 'recording';
      }),
      stop: vi.fn(() => {
        mockRecorderInstance.state = 'inactive';
        mockRecorderInstance.ondataavailable?.({
          data: new Blob(['chunk'], { type: 'audio/wav' }),
        });
        mockRecorderInstance.onstop?.();
      }),
      ondataavailable: null,
      onstop: null,
    };

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [{ stop: stopTrack }],
        }),
      },
    });

    const MockMediaRecorder = vi.fn(function () {
      return mockRecorderInstance;
    });
    Object.defineProperty(globalThis, 'MediaRecorder', {
      configurable: true,
      writable: true,
      value: MockMediaRecorder,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('starts recording, increments timer, stops, and returns audio blob', async () => {
    const { result, unmount } = renderHook(() => useRecording());

    await act(async () => {
      await result.current.startRecording();
    });

    expect(result.current.isRecording).toBe(true);

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current.time).toBe(3);

    let blob: Blob | null = null;
    await act(async () => {
      blob = await result.current.stopRecording();
    });

    expect(result.current.isRecording).toBe(false);
    expect(blob).toBeInstanceOf(Blob);
    expect(stopTrack).toHaveBeenCalled();

    act(() => {
      result.current.resetRecording();
    });
    expect(result.current.time).toBe(0);
    unmount();
  });

  it('sets user-friendly error when microphone permission is denied', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(navigator.mediaDevices.getUserMedia).mockRejectedValueOnce(
      new Error('Permission denied')
    );

    const { result } = renderHook(() => useRecording());

    await act(async () => {
      await result.current.startRecording();
    });

    expect(result.current.isRecording).toBe(false);
    expect(result.current.error).toBe('Could not access microphone. Please check permissions.');
    errSpy.mockRestore();
  });

  it('uploads audio blob and clears uploading state', async () => {
    const mockUploaded = {
      id: 'rec-new',
      filename: 'rec.wav',
      originalName: 'rec.wav',
      duration: 5,
      size: 100,
      type: 'audio/wav',
      isVideo: false,
      createdAt: '2026-12-01T10:00:00Z',
    };
    vi.mocked(apiService.uploadRecording).mockResolvedValueOnce(mockUploaded);

    const { result } = renderHook(() => useRecording());
    const returned = await act(async () => {
      return result.current.uploadRecording(new Blob(['audio'], { type: 'audio/wav' }));
    });

    expect(returned).toEqual(mockUploaded);
    expect(result.current.isUploading).toBe(false);
  });

  it('stops active recording and media tracks cleanly on unmount', async () => {
    const { result, unmount } = renderHook(() => useRecording());

    await act(async () => {
      await result.current.startRecording();
    });

    expect(result.current.isRecording).toBe(true);
    unmount();

    expect(mockRecorderInstance.stop).toHaveBeenCalled();
    expect(stopTrack).toHaveBeenCalled();
  });
});
