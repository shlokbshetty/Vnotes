/**
 * Library Page — SideNavBar + filtered/sorted recordings list + full editor
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AppPageShell from '../components/AppPageShell';
import Workspace from '../components/Workspace/Workspace';
import RecordingsListPanel from '../components/RecordingsListPanel';
import EditorPanel, { Recording } from '../components/Editor/EditorPanel';
import { useRecordings } from '../hooks/useRecordings';
import { useAuth } from '../contexts/authContextStore';
import { useToast } from '../contexts/toastContextStore';
import { ApiRequestError, apiService } from '../services/api';
import { Folder, RecordingPatch, RecordingQueryParams } from '../types';

const LibraryPage = () => {
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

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
  const [selectedRecordingId, setSelectedRecordingId] = useState<string | undefined>(() => {
    return searchParams.get('recording') || undefined;
  });
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);

  const viewParam = searchParams.get('view');
  const folderParam = searchParams.get('folder');

  const queryParams = useMemo<RecordingQueryParams | undefined>(() => {
    if (!viewParam && !folderParam) return undefined;
    const q: RecordingQueryParams = {};
    if (viewParam === 'favorites') q.favorite = true;
    if (viewParam === 'archive') q.archived = true;
    if (folderParam) q.folderId = folderParam;
    return q;
  }, [viewParam, folderParam]);

  useEffect(() => {
    fetchRecordings(queryParams);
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
        fetchRecordings(queryParams, { silent: true });
      }
    }, 15000);

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchRecordings(queryParams, { silent: true });
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [fetchRecordings, queryParams, isAuthenticated]);

  const selectedRecording = useMemo(
    () => recordings.find((r) => r.id === selectedRecordingId),
    [recordings, selectedRecordingId]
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
            isRecording: false,
            tags: selectedRecording.tags ?? [],
          }
        : {
            id: '',
            title: 'Select a recording',
            content: '',
            date: '',
            duration: 0,
            currentTime: 0,
            isPlaying: false,
            isRecording: false,
          },
    [selectedRecording, currentTime, isPlaying]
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

  const handleSelectRecording = useCallback(
    (id: string) => {
      setSelectedRecordingId(id);
      setCurrentTime(0);
      setIsPlaying(false);
      setSaveStatus('idle');
      const next = new URLSearchParams(searchParams);
      next.set('recording', id);
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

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

  const uploadSingleFile = useCallback(
    async (file: File) => {
      try {
        const uploaded = await apiService.uploadRecording(file);
        addRecording(uploaded);
        handleSelectRecording(uploaded.id);
        showToast({ type: 'success', title: `Uploaded "${uploaded.originalName}"` });
      } catch (err) {
        handleApiErrorToast(err, 'Upload failed');
      }
    },
    [addRecording, handleSelectRecording, showToast, handleApiErrorToast]
  );

  const handleTranscribe = useCallback(async () => {
    if (!selectedRecordingId) return;
    setIsTranscribing(true);
    try {
      if (typeof transcribeRecording === 'function') {
        await transcribeRecording(selectedRecordingId);
      } else {
        await apiService.transcribeRecording(selectedRecordingId);
        await fetchRecordings(queryParams, { silent: true });
      }
      showToast({ type: 'success', title: 'Transcription complete' });
    } catch (err) {
      handleApiErrorToast(err, 'Transcription failed');
    } finally {
      setIsTranscribing(false);
    }
  }, [
    selectedRecordingId,
    transcribeRecording,
    fetchRecordings,
    queryParams,
    showToast,
    handleApiErrorToast,
  ]);

  const handleGenerateSummary = useCallback(async () => {
    if (!selectedRecordingId) return;
    setIsSummarizing(true);
    try {
      if (typeof generateSummary === 'function') {
        await generateSummary(selectedRecordingId);
      } else {
        await apiService.generateSummary(selectedRecordingId);
        await fetchRecordings(queryParams, { silent: true });
      }
      showToast({ type: 'success', title: 'AI summary generated' });
    } catch (err) {
      handleApiErrorToast(err, 'Summary failed');
    } finally {
      setIsSummarizing(false);
    }
  }, [
    selectedRecordingId,
    generateSummary,
    fetchRecordings,
    queryParams,
    showToast,
    handleApiErrorToast,
  ]);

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

  const listTitle =
    viewParam === 'favorites'
      ? 'Favorites'
      : viewParam === 'archive'
        ? 'Archived'
        : folderParam
          ? folders.find((f) => f.id === folderParam)?.name || 'Folder'
          : 'Recent';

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
            onRetry={() => fetchRecordings(queryParams)}
            onUploadClick={() => fileInputRef.current?.click()}
            onDropFile={(file) => void uploadSingleFile(file)}
            titleLabel={listTitle}
          />
        }
        mainPanel={
          selectedRecording ? (
            <div className="flex h-full flex-col bg-background">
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
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-on-surface-variant font-label-mono p-8 select-none bg-background">
              <span className="material-symbols-outlined text-4xl mb-3 text-primary opacity-60">
                graphic_eq
              </span>
              <span>Select a note from the list to view</span>
            </div>
          )
        }
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,video/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void uploadSingleFile(file);
            e.target.value = '';
          }
        }}
        className="hidden"
        aria-label="Upload recording file"
      />
    </AppPageShell>
  );
};

export default LibraryPage;
