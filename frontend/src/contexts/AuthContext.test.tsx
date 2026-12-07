import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { ReactNode } from 'react';
import { AuthProvider } from './AuthContext';
import { useAuth } from './authContextStore';
import { AuthUser } from '../types';

const sampleUser: AuthUser = {
  user_id: 'user-1',
  email: 'dev@example.com',
  name: 'Dev User',
};

describe('AuthContext', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('throws when useAuth is used outside AuthProvider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useAuth())).toThrow(
      'useAuth must be used within an AuthProvider'
    );
    spy.mockRestore();
  });

  it('hydrates gracefully even when stored user JSON is corrupted', () => {
    localStorage.setItem('vnotes_session_token', 'tok-1');
    localStorage.setItem('vnotes_user_data', '{invalid-json');

    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthProvider>{children}</AuthProvider>
    );
    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('persists login/logout and synchronizes cross-tab storage events', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthProvider>{children}</AuthProvider>
    );
    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.isAuthenticated).toBe(false);

    act(() => {
      result.current.login('session-abc', sampleUser);
    });

    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.sessionToken).toBe('session-abc');
    expect(result.current.user).toEqual(sampleUser);
    expect(localStorage.getItem('vnotes_session_token')).toBe('session-abc');

    act(() => {
      result.current.logout();
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(localStorage.getItem('vnotes_session_token')).toBeNull();

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'vnotes_session_token', newValue: 'tab-token' })
      );
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: 'vnotes_user_data',
          newValue: JSON.stringify(sampleUser),
        })
      );
    });

    expect(result.current.sessionToken).toBe('tab-token');
    expect(result.current.isAuthenticated).toBe(true);
  });
});
