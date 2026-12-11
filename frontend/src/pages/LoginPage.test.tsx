import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LoginPage from './LoginPage';
import { AuthContext } from '../contexts/authContextStore';
import { ToastProvider } from '../contexts/ToastContext';
import { apiService } from '../services/api';
import { AuthContextType } from '../types';

vi.mock('../services/api', () => ({
  apiService: {
    loginWithEmail: vi.fn(),
  },
}));

const mockLogin = vi.fn();

function renderLoginPage() {
  const authValue: AuthContextType = {
    user: null,
    sessionToken: null,
    isAuthenticated: false,
    login: mockLogin,
    logout: vi.fn(),
  };

  return render(
    <MemoryRouter>
      <ToastProvider>
        <AuthContext.Provider value={authValue}>
          <LoginPage />
        </AuthContext.Provider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  it('renders the login page with VNotes branding and email form', () => {
    renderLoginPage();
    expect(screen.getByText('VNotes')).toBeInTheDocument();
    expect(screen.getByText('Sign in to access your recordings')).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
  });

  it('signs in with email and password and calls AuthContext login', async () => {
    vi.mocked(apiService.loginWithEmail).mockResolvedValueOnce({
      success: true,
      sessionToken: 'email-jwt-token',
      user: { user_id: 'u1', email: 'alex@example.com', name: 'Alex Rivera' },
    });

    renderLoginPage();
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'alex@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'Password123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(apiService.loginWithEmail).toHaveBeenCalledWith({
        email: 'alex@example.com',
        password: 'Password123!',
      });
      expect(mockLogin).toHaveBeenCalledWith('email-jwt-token', {
        user_id: 'u1',
        email: 'alex@example.com',
        name: 'Alex Rivera',
      });
    });
  });

  it('renders the "Sign in with Google" button', () => {
    renderLoginPage();
    const button = screen.getByRole('button', { name: /sign in with google/i });
    expect(button).toBeInTheDocument();
    expect(button).not.toBeDisabled();
  });

  it('initiates OAuth flow when button is clicked', async () => {
    vi.stubEnv('VITE_GOOGLE_OAUTH_CLIENT_ID', 'test-client-id');

    renderLoginPage();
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

    renderLoginPage();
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

    renderLoginPage();
    const button = screen.getByRole('button', { name: /sign in with google/i });

    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText('Google sign-in failed. Please try again.')).toBeInTheDocument();
    });
  });

  it('shows loading state during OAuth initiation', async () => {
    vi.stubEnv('VITE_GOOGLE_OAUTH_CLIENT_ID', 'test-client-id');

    renderLoginPage();
    const button = screen.getByRole('button', { name: /sign in with google/i });

    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText('Signing in...')).toBeInTheDocument();
    });
  });

  it('displays help text and links for new users', () => {
    renderLoginPage();
    expect(
      screen.getByText('New to VNotes? This button handles both sign-up and sign-in.')
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /create one with email/i })).toHaveAttribute(
      'href',
      '/register'
    );
    expect(screen.getByRole('link', { name: /forgot password/i })).toHaveAttribute(
      'href',
      '/forgot-password'
    );
  });

  it('includes correct redirect URI and scopes for Google OAuth', async () => {
    vi.stubEnv('VITE_GOOGLE_OAUTH_CLIENT_ID', 'test-client-id');

    renderLoginPage();
    const button = screen.getByRole('button', { name: /sign in with google/i });

    fireEvent.click(button);

    await waitFor(() => {
      expect(window.location.href).toContain('redirect_uri=');
      expect(window.location.href).toContain('scope=');
      expect(window.location.href).toContain('email');
      expect(window.location.href).toContain('profile');
    });
  });
});
