/**
 * useRecordings Hook
 * Custom hook for managing recordings state and API calls
 */

import { useState, useCallback } from 'react';
import { Recording, RecordingPatch, RecordingQueryParams } from '../types';
import { apiService } from '../services/api';
import { logError } from '../utils/errorHandler';

export const useRecordings = () => {
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchRecordings = useCallback(
    async (params?: string | RecordingQueryParams, options?: { silent?: boolean }) => {
      try {
        if (!options?.silent) {
          setLoading(true);
        }
        setError(null);
        const data = await apiService.getRecordings(params);
        setRecordings(data);
      } catch (err) {
        const message = 'Failed to load recordings';
        logError('useRecordings.fetchRecordings', err);
        setError(message);
      } finally {
        if (!options?.silent) {
          setLoading(false);
        }
      }
    },
    []
  );

  const updateRecording = useCallback(async (id: string, patch: RecordingPatch) => {
    try {
      const updated = await apiService.updateRecording(id, patch);
      setRecordings((prev) => prev.map((r) => (r.id === id ? updated : r)));
      return updated;
    } catch (err) {
      logError('useRecordings.updateRecording', err);
      throw err;
    }
  }, []);

  const deleteRecording = useCallback(async (id: string) => {
    try {
      await apiService.deleteRecording(id);
      setRecordings((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      const message = 'Failed to delete recording';
      logError('useRecordings.deleteRecording', err);
      setError(message);
      throw err;
    }
  }, []);

  const addRecording = useCallback((recording: Recording) => {
    setRecordings((prev) => [recording, ...prev]);
  }, []);

  const addKeyMoment = useCallback(async (id: string, time: string, label: string) => {
    try {
      const updated = await apiService.addKeyMoment(id, time, label);
      setRecordings((prev) => prev.map((r) => (r.id === id ? updated : r)));
      return updated;
    } catch (err) {
      logError('useRecordings.addKeyMoment', err);
      throw err;
    }
  }, []);

  const removeKeyMoment = useCallback(async (id: string, time: string) => {
    try {
      const updated = await apiService.removeKeyMoment(id, time);
      setRecordings((prev) => prev.map((r) => (r.id === id ? updated : r)));
      return updated;
    } catch (err) {
      logError('useRecordings.removeKeyMoment', err);
      throw err;
    }
  }, []);

  const generateSummary = useCallback(async (id: string) => {
    try {
      const updated = await apiService.generateSummary(id);
      setRecordings((prev) => prev.map((r) => (r.id === id ? updated : r)));
      return updated;
    } catch (err) {
      logError('useRecordings.generateSummary', err);
      throw err;
    }
  }, []);

  const transcribeRecording = useCallback(async (id: string) => {
    try {
      const updated = await apiService.transcribeRecording(id);
      setRecordings((prev) => prev.map((r) => (r.id === id ? updated : r)));
      return updated;
    } catch (err) {
      logError('useRecordings.transcribeRecording', err);
      throw err;
    }
  }, []);

  return {
    recordings,
    loading,
    error,
    fetchRecordings,
    updateRecording,
    deleteRecording,
    addRecording,
    addKeyMoment,
    removeKeyMoment,
    generateSummary,
    transcribeRecording,
    setError,
  };
};
