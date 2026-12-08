import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import RecordingControls from './RecordingControls';

describe('RecordingControls', () => {
  it('renders formatted timer and starts/stops recording on primary button click', () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <RecordingControls isRecording={false} onToggleRecording={onToggle} time={0} />
    );

    expect(screen.getByTestId('recording-timer')).toHaveTextContent('0:00');
    const startBtn = screen.getByRole('button', { name: 'Start recording' });
    fireEvent.click(startBtn);
    expect(onToggle).toHaveBeenCalledTimes(1);

    rerender(<RecordingControls isRecording={true} onToggleRecording={onToggle} time={75} />);
    expect(screen.getByTestId('recording-timer')).toHaveTextContent('1:15');
    expect(screen.getByRole('status')).toHaveTextContent('Recording');
    expect(screen.getByRole('button', { name: 'Stop recording' })).toBeInTheDocument();
  });

  it('disables toggle button during upload and displays dismissible errors', () => {
    const onDismiss = vi.fn();
    render(
      <RecordingControls
        isRecording={false}
        onToggleRecording={vi.fn()}
        time={10}
        isUploading={true}
        error="Upload failed"
        onDismissError={onDismiss}
      />
    );

    const savingButton = screen.getByRole('button', { name: 'Saving recording' });
    expect(savingButton).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('Upload failed');

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss recording error' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
