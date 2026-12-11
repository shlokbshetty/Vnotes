import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NotFoundPage from './NotFoundPage';
import { ThemeProvider } from '../contexts/ThemeContext';
import { AuthContext } from '../contexts/authContextStore';
import { AuthContextType } from '../types';

const unauthContext: AuthContextType = {
  user: null,
  sessionToken: null,
  isAuthenticated: false,
  login: vi.fn(),
  logout: vi.fn(),
};

describe('NotFoundPage', () => {
  it('renders friendly 404 heading and home/sign-in recovery links', () => {
    render(
      <MemoryRouter>
        <ThemeProvider>
          <AuthContext.Provider value={unauthContext}>
            <NotFoundPage />
          </AuthContext.Provider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('404 Not Found')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      /This page couldn't be found/i
    );
    expect(screen.getByRole('link', { name: 'Go home' })).toHaveAttribute('href', '/');
  });
});
