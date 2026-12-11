import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DashboardPage from './DashboardPage';
import { AuthContext } from '../contexts/authContextStore';
import { ThemeProvider } from '../contexts/ThemeContext';
import { ToastProvider } from '../contexts/ToastContext';
import { apiService } from '../services/api';
import { AuthContextType } from '../types';

vi.mock('../services/api', () => ({
  apiService: {
    getUserUsage: vi.fn(),
    getRecordings: vi.fn(),
    getFolders: vi.fn(),
    updateUserProfile: vi.fn(),
  },
}));

const mockUpdateUser = vi.fn();

const mockAuth: AuthContextType = {
  user: {
    user_id: 'u-dash',
    email: 'dash@example.com',
    name: 'Sam Patel',
    plan: 'free',
    onboarding_completed: false,
  },
  sessionToken: 'tok',
  isAuthenticated: true,
  login: vi.fn(),
  updateUser: mockUpdateUser,
  logout: vi.fn(),
};

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiService.getUserUsage).mockResolvedValue({
      plan: 'free',
      limits: {
        maxRecordings: 25,
        maxStorageBytes: 500 * 1024 * 1024,
        maxMonthlyMinutes: 60,
      },
      usage: {
        recordingCount: 2,
        storageBytes: 2 * 1024 * 1024,
        monthlyTranscriptionMinutes: 12,
      },
      percentUsed: {
        recordings: 8,
        storage: 1,
        transcriptionMinutes: 20,
      },
    });
    vi.mocked(apiService.getRecordings).mockResolvedValue([
      {
        id: 'rec-1',
        filename: 'rec-1.wav',
        originalName: 'Customer Interview',
        duration: 180,
        size: 1024 * 1024,
        type: 'audio/wav',
        isVideo: false,
        transcription: 'Notes captured cleanly.',
        createdAt: '2026-12-10T10:00:00Z',
      },
    ]);
    vi.mocked(apiService.getFolders).mockResolvedValue([]);
    vi.mocked(apiService.updateUserProfile).mockResolvedValue({
      user_id: 'u-dash',
      email: 'dash@example.com',
      name: 'Sam Patel',
      onboarding_completed: true,
    });
  });

  it('renders greeting, usage quotas, onboarding checklist, and recent recordings', async () => {
    render(
      <MemoryRouter>
        <ThemeProvider>
          <ToastProvider>
            <AuthContext.Provider value={mockAuth}>
              <DashboardPage />
            </AuthContext.Provider>
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Welcome back, Sam Patel/i)).toBeInTheDocument();
    expect(await screen.findByText('Customer Interview')).toBeInTheDocument();
    expect(screen.getByText('2 / 25')).toBeInTheDocument();
    expect(screen.getByText('12m / 60m')).toBeInTheDocument();
    expect(screen.getByText('Get started with VNotes')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /mark complete/i }));
    await waitFor(() => {
      expect(apiService.updateUserProfile).toHaveBeenCalledWith({ onboarding_completed: true });
      expect(mockUpdateUser).toHaveBeenCalledWith({ onboarding_completed: true });
    });
  });
});
