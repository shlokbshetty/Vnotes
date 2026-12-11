/**
 * useRecording Hook
 * Custom hook for managing microphone capture, timer state, and media upload.
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import { apiService } from '../services/api';
import { logError } from '../utils/errorHandler';

function getMimeExtension(mimeType: string): { mime: string; ext: string } {
  const lower = mimeType.toLowerCase();
  if (lower.includes('ogg')) return { mime: 'audio/ogg', ext: 'ogg' };
  if (lower.includes('mp4') || lower.includes('aac')) return { mime: 'audio/mp4', ext: 'm4a' };
  if (lower.includes('wav')) return { mime: 'audio/wav', ext: 'wav' };
  return { mime: 'audio/webm', ext: 'webm' };
}

export const useRecording = () => {
  const [isRecording, setIsRecording] = useState(false);
  const [time, setTime] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const mimeTypeRef = useRef<string>('audio/webm');
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startRecording = useCallback(async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime =
        typeof MediaRecorder !== 'undefined' &&
        typeof MediaRecorder.isTypeSupported === 'function' &&
        MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : undefined;

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      const chunks: Blob[] = [];
      mimeTypeRef.current = recorder.mimeType || preferredMime || 'audio/webm';

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      mediaRecorderRef.current = recorder;
      audioChunksRef.current = chunks;
      recorder.start();
      setIsRecording(true);
      setTime(0);

      timerIntervalRef.current = setInterval(() => {
        setTime((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      const message = 'Could not access microphone. Please check permissions.';
      logError('useRecording.startRecording', err);
      setError(message);
    }
  }, []);

  const stopRecording = useCallback((): Promise<Blob | null> => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state !== 'recording') {
      return Promise.resolve(null);
    }

    setIsRecording(false);
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    return new Promise<Blob | null>((resolve) => {
      const previousOnStop = recorder.onstop;
      recorder.onstop = (ev: Event) => {
        if (typeof previousOnStop === 'function') {
          previousOnStop.call(recorder, ev);
        }
        const { mime } = getMimeExtension(recorder.mimeType || mimeTypeRef.current);
        const audioBlob = new Blob(audioChunksRef.current, { type: mime });
        recorder.stream?.getTracks().forEach((track) => track.stop());
        resolve(audioBlob);
      };

      recorder.stop();
    });
  }, []);

  const uploadRecording = useCallback(async (audioBlob: Blob) => {
    try {
      setIsUploading(true);
      setError(null);

      const { mime, ext } = getMimeExtension(audioBlob.type || mimeTypeRef.current);
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `recording-${timestamp}.${ext}`;
      const audioFile = new File([audioBlob], filename, { type: mime });

      const recording = await apiService.uploadRecording(audioFile);
      return recording;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to save recording. Please try again.';
      logError('useRecording.uploadRecording', err);
      setError(message);
      throw err;
    } finally {
      setIsUploading(false);
    }
  }, []);

  const resetRecording = useCallback(() => {
    setTime(0);
    setError(null);
    audioChunksRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
      if (mediaRecorderRef.current) {
        if (mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
        mediaRecorderRef.current.stream?.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  return {
    isRecording,
    time,
    isUploading,
    error,
    startRecording,
    stopRecording,
    uploadRecording,
    resetRecording,
    setError,
  };
};
