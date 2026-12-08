/**
 * Recording Controls - Editorial Design
 * Main recording interface with timer and waveform visualization
 */

import { memo } from 'react';
import { formatTime } from '../utils/formatters';

interface RecordingControlsProps {
  isRecording: boolean;
  onToggleRecording: () => void;
  time: number;
  isUploading?: boolean;
  error?: string | null;
  onDismissError?: () => void;
}

const RecordingControls = ({
  isRecording,
  onToggleRecording,
  time,
  isUploading = false,
  error,
  onDismissError,
}: RecordingControlsProps) => {
  return (
    <div className="flex flex-col items-center justify-center w-full h-full gap-xl px-xl py-xl relative">
      {/* Status Indicator */}
      {isRecording && (
        <div className="absolute top-lg left-lg flex items-center gap-md" role="status">
          <div aria-hidden="true" className="w-3 h-3 rounded-full bg-accent-500 recording-pulse" />
          <span className="text-xs font-semibold text-accent-400 uppercase tracking-widest">
            Recording
          </span>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div
          role="alert"
          className="absolute top-lg right-lg bg-error bg-opacity-10 border border-error border-opacity-30 px-md py-sm rounded-lg flex items-center gap-sm max-w-xs text-error text-sm slide-down"
        >
          <span>{error}</span>
          {onDismissError && (
            <button
              type="button"
              onClick={onDismissError}
              aria-label="Dismiss recording error"
              className="ml-md"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-base">
                close
              </span>
            </button>
          )}
        </div>
      )}

      {/* Timer Display */}
      <div className="flex flex-col items-center gap-lg">
        <div className="relative w-64 h-64 flex items-center justify-center">
          <div
            className={`z-10 w-48 h-48 rounded-full bg-neutral-800 border-2 border-neutral-700 flex flex-col items-center justify-center shadow-lg ${
              isRecording ? 'recording-pulse border-primary/50' : ''
            }`}
          >
            <div
              data-testid="recording-timer"
              className="text-5xl font-display font-bold text-neutral-50"
            >
              {formatTime(time)}
            </div>
            <div className="text-xs text-neutral-400 uppercase tracking-widest mt-sm">
              Recording Time
            </div>
          </div>
        </div>

        {/* Waveform Visualization */}
        {isRecording && (
          <div className="flex items-center justify-center gap-1 px-xl h-20" aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => (
              <div key={i} className="w-1.5 waveform-bar rounded-full" />
            ))}
          </div>
        )}
      </div>

      {/* Control Buttons */}
      <div className="flex items-center gap-xl mt-xl">
        <button
          type="button"
          aria-label="Pause recording"
          className="flex flex-col items-center gap-sm group hover-lift"
        >
          <div className="w-14 h-14 rounded-full border-2 border-neutral-700 bg-neutral-800 hover:bg-neutral-700 flex items-center justify-center transition-smooth">
            <span aria-hidden="true" className="material-symbols-outlined text-neutral-300 text-2xl">
              pause
            </span>
          </div>
          <span className="text-xs text-neutral-400 font-medium">Pause</span>
        </button>

        {/* Record/Stop Button (Primary) */}
        <button
          type="button"
          onClick={onToggleRecording}
          className="flex flex-col items-center gap-sm group hover-lift"
          disabled={isUploading}
          aria-label={isUploading ? 'Saving recording' : isRecording ? 'Stop recording' : 'Start recording'}
        >
          <div
            className={`w-20 h-20 rounded-full bg-accent-600 hover:bg-accent-700 shadow-lg flex items-center justify-center transition-smooth transform ${
              isUploading ? 'opacity-50 scale-95' : 'group-hover:scale-110'
            }`}
          >
            {isUploading ? (
              <div
                aria-hidden="true"
                className="w-6 h-6 border-2 border-neutral-50 border-t-transparent rounded-full animate-spin"
              />
            ) : isRecording ? (
              <div aria-hidden="true" className="w-7 h-7 bg-neutral-50 rounded-sm" />
            ) : (
              <span aria-hidden="true" className="material-symbols-outlined text-4xl text-neutral-50">
                mic
              </span>
            )}
          </div>
          <span className="text-xs font-semibold text-neutral-200 text-center">
            {isUploading ? 'Saving...' : isRecording ? 'Stop' : 'Record'}
          </span>
        </button>

        <button
          type="button"
          aria-label="Mark key moment"
          className="flex flex-col items-center gap-sm group hover-lift"
        >
          <div className="w-14 h-14 rounded-full border-2 border-neutral-700 bg-neutral-800 hover:bg-neutral-700 flex items-center justify-center transition-smooth">
            <span aria-hidden="true" className="material-symbols-outlined text-neutral-300 text-2xl">
              bookmark
            </span>
          </div>
          <span className="text-xs text-neutral-400 font-medium">Mark</span>
        </button>
      </div>
    </div>
  );
};

export default memo(RecordingControls);
