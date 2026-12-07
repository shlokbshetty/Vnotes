import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SettingsPage from './SettingsPage';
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

function renderSettings() {
  return render(
    <MemoryRouter>
      <ThemeProvider>
        <AuthContext.Provider value={mockAuth}>
          <SettingsPage />
        </AuthContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('SettingsPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('loads saved settings from localStorage and persists updates', () => {
    localStorage.setItem(
      'vnotes_settings',
      JSON.stringify({ userName: 'Jordan Lee', email: 'jordan@vnotes.app' })
    );

    renderSettings();

    const nameInput = screen.getByLabelText('User Name') as HTMLInputElement;
    const emailInput = screen.getByLabelText('Email') as HTMLInputElement;
    expect(nameInput.value).toBe('Jordan Lee');
    expect(emailInput.value).toBe('jordan@vnotes.app');

    fireEvent.change(nameInput, { target: { value: 'Jordan Updated' } });
    fireEvent.click(screen.getByRole('button', { name: /save settings/i }));

    expect(screen.getByText('Settings saved successfully')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('vnotes_settings') || '{}').userName).toBe(
      'Jordan Updated'
    );
  });

  it('clears localStorage on logout button click', () => {
    localStorage.setItem('vnotes_settings', '{"userName":"Temp","email":""}');
    renderSettings();

    fireEvent.click(screen.getByRole('button', { name: /logout/i }));
    expect(localStorage.getItem('vnotes_settings')).toBeNull();
  });
});
