import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App';
import { AuthProvider } from '../contexts/AuthContext';
import { ThemeProvider } from '../contexts/ThemeContext';
import { apiService } from '../services/api';

function renderAtRoute(initialRoute: string) {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <ThemeProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('App Navigation Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    apiService.clearCache();
    document.documentElement.className = '';
    document.documentElement.removeAttribute('data-theme');
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows LandingPage on "/" when user is unauthenticated', async () => {
    renderAtRoute('/');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          level: 1,
          name: /turn spoken thoughts into structured, searchable notes/i,
        })
      ).toBeInTheDocument();
    });
  });

  it('redirects unauthenticated visitors from "/library" to "/login"', async () => {
    renderAtRoute('/library');

    await waitFor(() => {
      expect(screen.getByText('Sign in to access your recordings')).toBeInTheDocument();
    });
  });

  it('navigates from LandingPage to PricingPage and persists toggled theme', async () => {
    vi.mocked(globalThis.fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        tiers: [
          {
            id: 'free',
            name: 'Free',
            price: 0,
            description: 'Starter plan',
            features: ['60 mins transcription'],
            cta: 'Start Free',
          },
          {
            id: 'pro',
            name: 'Pro',
            price: 19,
            description: 'Pro plan',
            features: ['Unlimited'],
            cta: 'Upgrade',
            isPopular: true,
          },
        ],
        comparison: {
          features: ['Storage'],
          tiers: { free: ['1 GB'], pro: ['100 GB'] },
        },
      }),
    } as Response);

    renderAtRoute('/');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /switch to light mode/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /switch to light mode/i }));
    await waitFor(() => {
      expect(document.documentElement.classList.contains('light')).toBe(true);
    });

    const primaryNav = screen.getByRole('navigation', { name: 'Primary' });
    const pricingLink = primaryNav.querySelector('a[href="/pricing"]') as HTMLAnchorElement;
    fireEvent.click(pricingLink);

    await waitFor(() => {
      expect(screen.getByTestId('pricing-card-free')).toBeInTheDocument();
      expect(document.documentElement.classList.contains('light')).toBe(true);
    });
  });

  it('completes OAuth callback, redirects to LibraryPage, and renders workspace at "/" when signed in', async () => {
    sessionStorage.setItem('oauth_state', 'csrf-state-123');

    vi.mocked(globalThis.fetch).mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/auth/oauth')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            sessionToken: 'valid-jwt-token',
            user: {
              user_id: 'user-integ-1',
              email: 'integ@example.com',
              name: 'Integ User',
            },
          }),
        } as Response;
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: [] }),
      } as Response;
    });

    renderAtRoute('/auth/callback?code=auth-code-1&state=csrf-state-123');

    await waitFor(() => {
      expect(localStorage.getItem('vnotes_session_token')).toBe('valid-jwt-token');
      expect(screen.getByText(/Select a note from the list to view/i)).toBeInTheDocument();
    });

    const { unmount } = renderAtRoute('/');
    await waitFor(() => {
      expect(screen.getByTestId('side-nav-bar')).toBeInTheDocument();
      expect(
        screen.queryByRole('heading', {
          level: 1,
          name: /turn spoken thoughts into structured, searchable notes/i,
        })
      ).not.toBeInTheDocument();
    });
    unmount();
  });
});
