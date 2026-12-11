import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PublicSharePage from './PublicSharePage';
import { apiService } from '../services/api';

vi.mock('../services/api', () => ({
  apiService: {
    getPublicShare: vi.fn(),
    getPublicShareMediaUrl: vi.fn((token: string) => `/api/share/${token}/media`),
  },
}));

describe('PublicSharePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders shared recording details, summary, key points, and media stream', async () => {
    vi.mocked(apiService.getPublicShare).mockResolvedValueOnce({
      id: 'rec-shared',
      originalName: 'Q4 Planning Sync',
      duration: 95,
      type: 'audio/wav',
      isVideo: false,
      notes: 'Reviewed launch milestones.',
      transcription: 'We are targeting a Friday release.',
      summary: 'Team agreed on Friday launch.',
      keyPoints: ['Friday release target'],
      actionItems: ['Verify staging pipeline'],
      keyMoments: [{ time: '00:25', label: 'Launch date decision' }],
      tags: ['planning'],
      createdAt: '2026-12-10T09:00:00Z',
      expiresAt: null,
    });

    render(
      <MemoryRouter initialEntries={['/share/share-token-123']}>
        <Routes>
          <Route path="/share/:token" element={<PublicSharePage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('Q4 Planning Sync')).toBeInTheDocument();
    expect(screen.getByText('Team agreed on Friday launch.')).toBeInTheDocument();
    expect(screen.getByText(/Friday release target/i)).toBeInTheDocument();
    expect(screen.getByText('We are targeting a Friday release.')).toBeInTheDocument();
    expect(screen.getByText('Launch date decision')).toBeInTheDocument();
  });

  it('displays friendly unavailable message when token is invalid or expired', async () => {
    vi.mocked(apiService.getPublicShare).mockRejectedValueOnce(
      new Error('This share link has expired')
    );

    render(
      <MemoryRouter initialEntries={['/share/expired-token']}>
        <Routes>
          <Route path="/share/:token" element={<PublicSharePage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Shared note unavailable')).toBeInTheDocument();
      expect(screen.getByText('This share link has expired')).toBeInTheDocument();
    });
  });
});
