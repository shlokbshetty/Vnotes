import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import LoginPage from './LoginPage';

/**
 * Tests for LoginPage component
 * Validates OAuth flow initiation, UI rendering, and error handling
 * Requirements: 8.1, 8.2, 8.6, 1.1, 2.1
 */

describe('LoginPage', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    Object.defineProperty(window, 'location', {
      writable: true,
      configurable: true,
      value: { href: '', origin: 'http://localhost:3000' },
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('renders the login page with VNotes branding', () => {
    render(<LoginPage />);
    expect(screen.getByText('VNotes')).toBeInTheDocument();
    expect(screen.getByText('Sign in to access your recordings')).toBeInTheDocument();
  });

  it('renders the "Sign in with Google" button', () => {
    render(<LoginPage />);
    const button = screen.getByRole('button', { name: /sign in with google/i });
    expect(button).toBeInTheDocument();
    expect(button).not.toBeDisabled();
  });

  it('initiates OAuth flow when button is clicked', async () => {
    vi.stubEnv('VITE_GOOGLE_OAUTH_CLIENT_ID', 'test-client-id');

    render(<LoginPage />);
    const button = screen.getByRole('button', { name: /sign in with google/i });

    fireEvent.click(button);

    await waitFor(() => {
      expect(window.location.href).toContain('https://accounts.google.com/o/oauth2/v2/auth');
      expect(window.location.href).toContain('client_id=test-client-id');
      expect(window.location.href).toContain('response_type=code');
    });
  });

  it('generates CSRF state parameter', async () => {
    vi.stubEnv('VITE_GOOGLE_OAUTH_CLIENT_ID', 'test-client-id');

    render(<LoginPage />);
    const button = screen.getByRole('button', { name: /sign in with google/i });

    fireEvent.click(button);

    await waitFor(() => {
      const storedState = sessionStorage.getItem('oauth_state');
      expect(storedState).toBeTruthy();
      expect(window.location.href).toContain(`state=${storedState}`);
    });
  });

  it('displays error when client ID is not configured', async () => {
    vi.stubEnv('VITE_GOOGLE_OAUTH_CLIENT_ID', '');

    render(<LoginPage />);
    const button = screen.getByRole('button', { name: /sign in with google/i });

    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText('Google sign-in failed. Please try again.')).toBeInTheDocument();
    });
  });

  it('shows loading state during OAuth initiation', async () => {
    vi.stubEnv('VITE_GOOGLE_OAUTH_CLIENT_ID', 'test-client-id');

    render(<LoginPage />);
    const button = screen.getByRole('button', { name: /sign in with google/i });

    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText('Signing in...')).toBeInTheDocument();
    });
  });

  it('displays help text for new users', () => {
    render(<LoginPage />);
    expect(
      screen.getByText('New to VNotes? This button handles both sign-up and sign-in.')
    ).toBeInTheDocument();
  });

  it('includes correct redirect URI', async () => {
    vi.stubEnv('VITE_GOOGLE_OAUTH_CLIENT_ID', 'test-client-id');

    render(<LoginPage />);
    const button = screen.getByRole('button', { name: /sign in with google/i });

    fireEvent.click(button);

    await waitFor(() => {
      expect(window.location.href).toContain('redirect_uri=');
    });
  });

  it('includes email and profile scopes', async () => {
    vi.stubEnv('VITE_GOOGLE_OAUTH_CLIENT_ID', 'test-client-id');

    render(<LoginPage />);
    const button = screen.getByRole('button', { name: /sign in with google/i });

    fireEvent.click(button);

    await waitFor(() => {
      expect(window.location.href).toContain('scope=');
      expect(window.location.href).toContain('email');
      expect(window.location.href).toContain('profile');
    });
  });
});
