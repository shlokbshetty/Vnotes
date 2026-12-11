import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LandingNav from './landing/LandingNav';
import { AuthContext } from '../contexts/authContextStore';
import { ThemeProvider } from '../contexts/ThemeContext';
import { AuthContextType } from '../types';

function renderLandingNav(isAuthenticated = false) {
  const authValue: AuthContextType = {
    user: isAuthenticated
      ? { user_id: 'u1', email: 'alex@example.com', name: 'Alex Morgan' }
      : null,
    sessionToken: isAuthenticated ? 'tok' : null,
    isAuthenticated,
    login: vi.fn(),
    logout: vi.fn(),
  };

  return render(
    <MemoryRouter>
      <ThemeProvider>
        <AuthContext.Provider value={authValue}>
          <LandingNav />
        </AuthContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('LandingNav', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders brand mark, navigation links, and theme toggle', () => {
    renderLandingNav(false);

    expect(screen.getByText('VNotes')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute(
      'href',
      '#main-content'
    );
    expect(screen.getByRole('link', { name: 'Workflow' })).toHaveAttribute('href', '#workflow');
    expect(screen.getByRole('link', { name: 'Capabilities' })).toHaveAttribute(
      'href',
      '#capabilities'
    );
    expect(screen.getByRole('link', { name: 'Pricing' })).toHaveAttribute('href', '/pricing');
    expect(screen.getByRole('button', { name: /switch to light mode/i })).toBeInTheDocument();
  });

  it('shows Sign in and Start recording links when unauthenticated', () => {
    renderLandingNav(false);
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Start recording' })).toHaveAttribute('href', '/login');
  });

  it('shows Open workspace link when authenticated', () => {
    renderLandingNav(true);
    expect(screen.getByRole('link', { name: 'Open workspace' })).toHaveAttribute(
      'href',
      '/dashboard'
    );
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument();
  });

  it('toggles mobile navigation drawer and updates aria-expanded', () => {
    renderLandingNav(false);
    const toggle = screen.getByRole('button', { name: 'Toggle navigation menu' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('navigation', { name: 'Mobile primary' })).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});
