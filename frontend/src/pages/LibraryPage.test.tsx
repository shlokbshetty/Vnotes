import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LibraryPage from './LibraryPage';
import { AuthContext } from '../contexts/authContextStore';
import { ThemeProvider } from '../contexts/ThemeContext';
import type { AuthContextType, Recording } from '../types';

const mockFetchRecordings = vi.fn();

const hookState: {
  recordings: Recording[];
  loading: boolean;
  error: string | null;
} = {
  recordings: [
    {
      id: 'lib-1',
      filename: 'lib-1.wav',
      originalName: 'Product Roadmap Call.wav',
      duration: 145,
      size: 4096,
      type: 'audio/wav',
      isVideo: false,
      transcription: 'Roadmap milestones reviewed.',
      createdAt: '2026-12-01T10:00:00Z',
    },
  ],
  loading: false,
  error: null,
};

vi.mock('../hooks/useRecordings', () => ({
  useRecordings: () => ({
    recordings: hookState.recordings,
    loading: hookState.loading,
    error: hookState.error,
    fetchRecordings: mockFetchRecordings,
    addRecording: vi.fn(),
    deleteRecording: vi.fn(),
    setError: vi.fn(),
  }),
}));

const authContext: AuthContextType = {
  user: {
    user_id: 'u1',
    email: 'reader@test.com',
    name: 'Reader',
  },
  sessionToken: 'tok',
  isAuthenticated: true,
  login: vi.fn(),
  logout: vi.fn(),
};

function renderLibraryPage() {
  return render(
    <MemoryRouter>
      <ThemeProvider>
        <AuthContext.Provider value={authContext}>
          <LibraryPage />
        </AuthContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('LibraryPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hookState.loading = false;
    hookState.error = null;
  });

  it('shows empty selection prompt before a recording is chosen and renders EditorPanel on click', async () => {
    renderLibraryPage();

    expect(mockFetchRecordings).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Select a note from the list to view/i)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('recording-list-item-lib-1'));

    await waitFor(() => {
      expect(screen.getByTestId('waveform-player')).toBeInTheDocument();
      expect(
        screen.getByRole('heading', { level: 1, name: /Product Roadmap Call\.wav/i })
      ).toBeInTheDocument();
    });
  });

  it('displays error banner with retry action when recordings fail to load', () => {
    hookState.error = 'Failed to fetch recordings';
    renderLibraryPage();

    expect(screen.getByText('Failed to fetch recordings')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(mockFetchRecordings).toHaveBeenCalledTimes(2);
  });
});
