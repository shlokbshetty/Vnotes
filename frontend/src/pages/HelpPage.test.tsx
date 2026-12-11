import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import HelpPage from './HelpPage';
import { AuthContext } from '../contexts/authContextStore';
import { ThemeProvider } from '../contexts/ThemeContext';
import { AuthContextType } from '../types';

const mockAuth: AuthContextType = {
  user: { user_id: 'u1', email: 'u@test.com', name: 'Alex' },
  sessionToken: 'tok',
  isAuthenticated: true,
  login: vi.fn(),
  logout: vi.fn(),
};

describe('HelpPage', () => {
  it('renders onboarding steps, opens feedback modal, and toggles FAQ answers cleanly', () => {
    render(
      <MemoryRouter>
        <ThemeProvider>
          <AuthContext.Provider value={mockAuth}>
            <HelpPage />
          </AuthContext.Provider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(
      screen.getByRole('heading', { level: 1, name: /How to use VNotes/i })
    ).toBeInTheDocument();
    expect(screen.getByText('Start Recording')).toBeInTheDocument();
    expect(screen.getByText('Transcribe & Summarize')).toBeInTheDocument();

    const faqQuestion = screen.getByRole('button', { name: /Where are my files stored/i });
    expect(screen.queryByText(/protected uploads store/i)).not.toBeInTheDocument();

    fireEvent.click(faqQuestion);
    expect(screen.getByText(/protected uploads store/i)).toBeInTheDocument();

    fireEvent.click(faqQuestion);
    expect(screen.queryByText(/protected uploads store/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Report Bug or Send Feedback/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
