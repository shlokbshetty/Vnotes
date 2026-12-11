/**
 * Recording Page — SideNavBar + recordings list + full audio/video workspace
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import AppPageShell from '../components/AppPageShell';
import Workspace from '../components/Workspace/Workspace';
import RecordingsListPanel from '../components/RecordingsListPanel';
import EditorPanel, { Recording } from '../components/Editor/EditorPanel';
import RecordingDock from '../components/RecordingDock/RecordingDock';
import { useRecording } from '../hooks/useRecording';
import { useRecordings } from '../hooks/useRecordings';
import { useAuth } from '../contexts/authContextStore';
import { useToast } from '../contexts/toastContextStore';
import { ApiRequestError, apiService } from '../services/api';
import { Folder, RecordingPatch } from '../types';
import './RecordingPage.css';

const RecordingPage = () => {
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const {
    isRecording,
    time,
    isUploading,
    startRecording,
    stopRecording,
    uploadRecording,
    resetRecording,
    setError,
  } = useRecording();

  const {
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
  } = useRecordings();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [selectedRecordingId, setSelectedRecordingId] = useState<string | undefined>();
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);

  useEffect(() => {
    fetchRecordings();
    if (isAuthenticated && typeof apiService?.getFolders === 'function') {
      apiService
        .getFolders()
        .then((list) => {
          if (Array.isArray(list)) setFolders(list);
        })
        .catch(() => {});
    }

    const interval = setInterval(() => {
      if (!document.hidden) {
        fetchRecordings(undefined, { silent: true });
      }
    }, 15000);

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchRecordings(undefined, { silent: true });
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [fetchRecordings, isAuthenticated]);

  const selectedRecording = useMemo(
    () => recordings.find((r) => r.id === selectedRecordingId),
    [recordings, selectedRecordingId]
  );

  const handleApiErrorToast = useCallback(
    (err: unknown, fallbackTitle: string) => {
      if (err instanceof ApiRequestError && err.status === 402) {
        showToast({
          type: 'warning',
          title: 'Plan limit reached',
          description: err.message,
          durationMs: 7000,
        });
        return;
      }
      showToast({
        type: 'error',
        title: fallbackTitle,
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    },
    [showToast]
  );

  const currentRecording: Recording = useMemo(
    () =>
      selectedRecording
        ? {
            id: selectedRecording.id,
            title: selectedRecording.originalName || 'Untitled',
            content: selectedRecording.notes ?? selectedRecording.transcription ?? '',
            date: new Date(selectedRecording.createdAt).toLocaleDateString(),
            duration: selectedRecording.duration,
            currentTime,
            isPlaying,
            isRecording,
            tags: selectedRecording.tags ?? [],
          }
        : {
            id: '',
            title: 'Start recording to begin',
            content:
              'Use the Record or Upload buttons to capture audio or select a note from the list.',
            date: new Date().toLocaleDateString(),
            duration: 0,
            currentTime: 0,
            isPlaying: false,
            isRecording,
          },
    [selectedRecording, currentTime, isPlaying, isRecording]
  );

  const handleSelectRecording = useCallback((id: string) => {
    setSelectedRecordingId(id);
    setCurrentTime(0);
    setIsPlaying(false);
    setSaveStatus('idle');
  }, []);

  const persistPatch = useCallback(
    async (id: string, patch: RecordingPatch) => {
      setSaveStatus('saving');
      try {
        if (typeof updateRecording === 'function') {
          await updateRecording(id, patch);
        } else {
          await apiService.updateRecording(id, patch);
        }
        setSaveStatus('saved');
      } catch (err) {
        setSaveStatus('error');
        handleApiErrorToast(err, 'Failed to save changes');
      }
    },
    [updateRecording, handleApiErrorToast]
  );

  const handleUpdateRecording = useCallback(
    (partial: Partial<Recording> & RecordingPatch) => {
      if (!selectedRecordingId) return;
      const patch: RecordingPatch = {};
      if (partial.originalName !== undefined) patch.originalName = partial.originalName;
      else if (partial.title !== undefined) patch.originalName = partial.title;
      if (partial.notes !== undefined) patch.notes = partial.notes;
      else if (partial.content !== undefined) patch.notes = partial.content;
      if (partial.tags !== undefined) patch.tags = partial.tags;
      if (partial.folderId !== undefined) patch.folderId = partial.folderId;
      if (partial.isFavorite !== undefined) patch.isFavorite = partial.isFavorite;
      if (partial.isArchived !== undefined) patch.isArchived = partial.isArchived;
      if (partial.duration !== undefined) patch.duration = partial.duration;

      if (Object.keys(patch).length === 0) return;

      const isTextEdit = patch.notes !== undefined && Object.keys(patch).length === 1;
      if (isTextEdit) {
        setSaveStatus('saving');
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          void persistPatch(selectedRecordingId, patch);
        }, 600);
      } else {
        void persistPatch(selectedRecordingId, patch);
      }
    },
    [selectedRecordingId, persistPatch]
  );

  const handleToggleRecording = useCallback(async () => {
    if (isRecording) {
      const audioBlob = await stopRecording();
      if (audioBlob) {
        try {
          const recording = await uploadRecording(audioBlob);
          addRecording(recording);
          handleSelectRecording(recording.id);
          resetRecording();
          showToast({ type: 'success', title: 'Recording saved' });
        } catch (err) {
          handleApiErrorToast(err, 'Recording upload failed');
        }
      }
    } else {
      await startRecording();
    }
  }, [
    isRecording,
    stopRecording,
    uploadRecording,
    resetRecording,
    startRecording,
    addRecording,
    handleSelectRecording,
    showToast,
    handleApiErrorToast,
  ]);

  const uploadSingleFile = useCallback(
    async (file: File) => {
      try {
        setError(null);
        const recording = await apiService.uploadRecording(file);
        addRecording(recording);
        handleSelectRecording(recording.id);
        showToast({ type: 'success', title: `Uploaded "${recording.originalName}"` });
      } catch (err) {
        setError('Failed to upload file. Please try again.');
        handleApiErrorToast(err, 'Upload failed');
      }
    },
    [addRecording, setError, handleSelectRecording, showToast, handleApiErrorToast]
  );

  const handleFileUpload = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;
      await uploadSingleFile(file);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    },
    [uploadSingleFile]
  );

  const handleTranscribe = useCallback(async () => {
    if (!selectedRecordingId) return;
    setIsTranscribing(true);
    try {
      if (typeof transcribeRecording === 'function') {
        await transcribeRecording(selectedRecordingId);
      } else {
        await apiService.transcribeRecording(selectedRecordingId);
        await fetchRecordings(undefined, { silent: true });
      }
      showToast({ type: 'success', title: 'Transcription complete' });
    } catch (err) {
      handleApiErrorToast(err, 'Transcription failed');
    } finally {
      setIsTranscribing(false);
    }
  }, [selectedRecordingId, transcribeRecording, fetchRecordings, showToast, handleApiErrorToast]);

  const handleGenerateSummary = useCallback(async () => {
    if (!selectedRecordingId) return;
    setIsSummarizing(true);
    try {
      if (typeof generateSummary === 'function') {
        await generateSummary(selectedRecordingId);
      } else {
        await apiService.generateSummary(selectedRecordingId);
        await fetchRecordings(undefined, { silent: true });
      }
      showToast({ type: 'success', title: 'AI summary generated' });
    } catch (err) {
      handleApiErrorToast(err, 'Summary failed');
    } finally {
      setIsSummarizing(false);
    }
  }, [selectedRecordingId, generateSummary, fetchRecordings, showToast, handleApiErrorToast]);

  const handleAddKeyMoment = useCallback(
    async (momentTime: string, label: string) => {
      if (!selectedRecordingId) return;
      try {
        await addKeyMoment?.(selectedRecordingId, momentTime, label);
        showToast({ type: 'success', title: 'Key moment pinned' });
      } catch (err) {
        handleApiErrorToast(err, 'Could not add key moment');
      }
    },
    [selectedRecordingId, addKeyMoment, showToast, handleApiErrorToast]
  );

  const handleRemoveKeyMoment = useCallback(
    async (momentTime: string) => {
      if (!selectedRecordingId) return;
      try {
        await removeKeyMoment?.(selectedRecordingId, momentTime);
      } catch (err) {
        handleApiErrorToast(err, 'Could not remove key moment');
      }
    },
    [selectedRecordingId, removeKeyMoment, handleApiErrorToast]
  );

  const handleDelete = useCallback(async () => {
    if (!selectedRecordingId) return;
    try {
      await deleteRecording(selectedRecordingId);
      setSelectedRecordingId(undefined);
      setIsPlaying(false);
      showToast({ type: 'info', title: 'Recording deleted' });
    } catch (err) {
      handleApiErrorToast(err, 'Could not delete recording');
    }
  }, [selectedRecordingId, deleteRecording, showToast, handleApiErrorToast]);

  const handleDurationChange = useCallback(
    (durationSeconds: number) => {
      if (!selectedRecordingId || !selectedRecording) return;
      const rounded = Math.round(durationSeconds);
      if (rounded > 0 && Math.abs((selectedRecording.duration || 0) - rounded) >= 1) {
        void persistPatch(selectedRecordingId, { duration: rounded });
      }
    },
    [selectedRecordingId, selectedRecording, persistPatch]
  );

  return (
    <AppPageShell>
      <Workspace
        hideSidebar
        listPanel={
          <RecordingsListPanel
            recordings={recordings}
            userId={user?.user_id ?? ''}
            activeId={selectedRecordingId}
            onSelect={handleSelectRecording}
            loading={loading}
            error={error}
            onRetry={fetchRecordings}
            onStartRecording={handleToggleRecording}
            onStopRecording={handleToggleRecording}
            isRecordingActive={isRecording}
            onUploadClick={() => fileInputRef.current?.click()}
            onDropFile={(file) => void uploadSingleFile(file)}
          />
        }
        mainPanel={
          <div className="recording-page-container flex h-full flex-col bg-background relative">
            {selectedRecording ? (
              <div className="min-h-0 flex-1">
                <EditorPanel
                  recording={currentRecording}
                  fullRecording={selectedRecording}
                  folders={folders}
                  saveStatus={saveStatus}
                  isTranscribing={isTranscribing}
                  isSummarizing={isSummarizing}
                  onUpdate={handleUpdateRecording}
                  onPlayPause={setIsPlaying}
                  onSeek={setCurrentTime}
                  onTranscribe={handleTranscribe}
                  onGenerateSummary={handleGenerateSummary}
                  onAddKeyMoment={handleAddKeyMoment}
                  onRemoveKeyMoment={handleRemoveKeyMoment}
                  onDelete={handleDelete}
                  onDurationChange={handleDurationChange}
                />
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <span className="material-symbols-outlined text-3xl">mic</span>
                </div>
                <h1 className="font-display text-2xl font-bold text-on-surface">
                  Ready to capture
                </h1>
                <p className="mt-2 max-w-md text-sm text-on-surface-variant">
                  Start a live microphone recording, upload an existing audio/video file, or choose
                  a note from the list.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleToggleRecording}
                    disabled={isUploading}
                    className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary shadow hover:opacity-90 disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-lg">
                      {isRecording ? 'stop' : 'mic'}
                    </span>
                    {isRecording ? 'Stop & Save' : isUploading ? 'Uploading...' : 'Start Recording'}
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-surface-container-low px-5 py-2.5 text-sm font-semibold text-on-surface hover:border-primary/50"
                  >
                    <span className="material-symbols-outlined text-lg">upload_file</span>
                    Upload Media File
                  </button>
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium text-on-surface-variant hover:text-primary"
                  >
                    View Dashboard &rarr;
                  </Link>
                </div>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,video/*"
              onChange={handleFileUpload}
              className="hidden"
              aria-label="Upload recording file"
            />
          </div>
        }
      />

      {isRecording && (
        <RecordingDock
          isRecording={isRecording}
          recordingTime={time}
          onRecord={handleToggleRecording}
          onStop={handleToggleRecording}
        />
      )}
    </AppPageShell>
  );
};

export default RecordingPage;
