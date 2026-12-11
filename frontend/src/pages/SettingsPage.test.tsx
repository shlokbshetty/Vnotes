import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SettingsPage from './SettingsPage';
import { AuthContext } from '../contexts/authContextStore';
import { ThemeProvider } from '../contexts/ThemeContext';
import { apiService } from '../services/api';
import { AuthContextType } from '../types';

vi.mock('../services/api', () => ({
  apiService: {
    getUserProfile: vi.fn(),
    updateUserProfile: vi.fn(),
    changePassword: vi.fn(),
    exportUserData: vi.fn(),
    deleteUserAccount: vi.fn(),
    getFolders: vi.fn(),
  },
}));

const mockLogout = vi.fn();
const mockUpdateUser = vi.fn();

const mockAuth: AuthContextType = {
  user: { user_id: 'u1', email: 'u@test.com', name: 'Alex' },
  sessionToken: 'tok',
  isAuthenticated: true,
  login: vi.fn(),
  updateUser: mockUpdateUser,
  logout: mockLogout,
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
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(apiService.getUserProfile).mockResolvedValue({
      user_id: 'u1',
      email: 'u@test.com',
      name: 'Alex',
    });
    vi.mocked(apiService.updateUserProfile).mockResolvedValue({
      user_id: 'u1',
      email: 'u@test.com',
      name: 'Jordan Updated',
    });
    vi.mocked(apiService.getFolders).mockResolvedValue([]);
  });

  it('loads saved settings from localStorage and persists updates', async () => {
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

    await waitFor(() => {
      expect(screen.getByText('Settings saved successfully')).toBeInTheDocument();
      expect(JSON.parse(localStorage.getItem('vnotes_settings') || '{}').userName).toBe(
        'Jordan Updated'
      );
      expect(apiService.updateUserProfile).toHaveBeenCalled();
    });
  });

  it('clears settings and invokes logout on logout button click', () => {
    localStorage.setItem('vnotes_settings', '{"userName":"Temp","email":""}');
    renderSettings();

    fireEvent.click(screen.getByRole('button', { name: /logout/i }));
    expect(localStorage.getItem('vnotes_settings')).toBeNull();
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });
});
