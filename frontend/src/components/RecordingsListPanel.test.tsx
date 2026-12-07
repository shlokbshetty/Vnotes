import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import RecordingsListPanel from './RecordingsListPanel';
import { Recording } from '../types';

const sampleRecordings: Recording[] = [
  {
    id: 'r1',
    filename: 'sprint-planning.wav',
    originalName: 'Sprint Planning.wav',
    duration: 120,
    size: 2048,
    type: 'audio/wav',
    isVideo: false,
    createdAt: '2026-12-01T10:00:00Z',
  },
  {
    id: 'r2',
    filename: 'design-critique.mp3',
    originalName: 'Design Critique.mp3',
    duration: 240,
    size: 4096,
    type: 'audio/mpeg',
    isVideo: false,
    createdAt: '2026-12-02T10:00:00Z',
  },
];

describe('RecordingsListPanel', () => {
  it('renders loading and error states cleanly', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <RecordingsListPanel recordings={[]} onSelect={vi.fn()} loading />
    );
    expect(screen.getByText(/Loading recordings/i)).toBeInTheDocument();

    rerender(
      <RecordingsListPanel
        recordings={[]}
        onSelect={vi.fn()}
        error="Failed to load recordings"
        onRetry={onRetry}
      />
    );
    expect(screen.getByText('Failed to load recordings')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('filters recordings by search query and triggers onSelect', () => {
    const onSelect = vi.fn();
    render(
      <RecordingsListPanel
        recordings={sampleRecordings}
        activeId="r1"
        onSelect={onSelect}
      />
    );

    expect(screen.getByTestId('recording-list-item-r1')).toBeInTheDocument();
    expect(screen.getByTestId('recording-list-item-r2')).toBeInTheDocument();

    const searchInput = screen.getByRole('searchbox', { name: 'Search recordings' });
    fireEvent.change(searchInput, { target: { value: 'critique' } });

    expect(screen.queryByTestId('recording-list-item-r1')).not.toBeInTheDocument();
    expect(screen.getByTestId('recording-list-item-r2')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('recording-list-item-r2'));
    expect(onSelect).toHaveBeenCalledWith('r2');

    fireEvent.change(searchInput, { target: { value: 'nonexistent' } });
    expect(screen.getByText('No recordings found')).toBeInTheDocument();
  });
});
