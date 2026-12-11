import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LandingPage from './LandingPage';
import { AuthContext } from '../contexts/authContextStore';
import { ThemeProvider } from '../contexts/ThemeContext';
import { AuthContextType } from '../types';

function renderLanding(isAuthenticated = false) {
  const authValue: AuthContextType = {
    user: isAuthenticated ? { user_id: 'u1', email: 'u@test.com', name: 'User' } : null,
    sessionToken: isAuthenticated ? 'tok' : null,
    isAuthenticated,
    login: vi.fn(),
    logout: vi.fn(),
  };

  return render(
    <MemoryRouter>
      <ThemeProvider>
        <AuthContext.Provider value={authValue}>
          <LandingPage />
        </AuthContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('LandingPage', () => {
  it('renders semantic landmarks and hero heading', () => {
    renderLanding();

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /turn spoken thoughts into structured, searchable notes/i,
      })
    ).toBeInTheDocument();
  });

  it('updates interactive transcript preview key moment and action item when clicked', () => {
    renderLanding();
    const preview = screen.getByTestId('hero-interactive-preview');

    const seg1Button = within(preview).getByRole('button', { name: /Architecture Lead/i });
    const seg2Button = within(preview).getByRole('button', { name: /Systems Engineer/i });

    expect(seg1Button).toHaveAttribute('aria-pressed', 'true');
    expect(within(preview).getByText('Metadata cache design')).toBeInTheDocument();

    fireEvent.click(seg2Button);

    expect(seg1Button).toHaveAttribute('aria-pressed', 'false');
    expect(seg2Button).toHaveAttribute('aria-pressed', 'true');
    expect(within(preview).getByText('Upload ownership boundary')).toBeInTheDocument();
    expect(
      within(preview).getByText(/Add integration test covering cross-user 403 responses/i)
    ).toBeInTheDocument();
  });

  it('renders workflow steps, capability specs, and footer links', () => {
    renderLanding();

    expect(screen.getByText('Capture cleanly')).toBeInTheDocument();
    expect(screen.getByText('Transcribe with precision')).toBeInTheDocument();
    expect(screen.getByText('Distill what matters')).toBeInTheDocument();

    expect(screen.getByText('Supported Formats')).toBeInTheDocument();
    expect(screen.getByText('Authentication')).toBeInTheDocument();

    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'Pricing' })).toHaveAttribute(
      'href',
      '/pricing'
    );
    expect(within(footer).getByRole('link', { name: 'Help' })).toHaveAttribute('href', '/help');
  });
});
