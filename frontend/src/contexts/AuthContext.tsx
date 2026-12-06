/**
 * Authentication Context Provider
 * Manages authentication state and provides login/logout functionality
 */

import { useState, useEffect, useCallback, useMemo, ReactNode } from 'react';
import { AuthContextType, AuthUser } from '../types';
import { AuthContext } from './authContextStore';

const SESSION_TOKEN_KEY = 'vnotes_session_token';
const USER_DATA_KEY = 'vnotes_user_data';

function parseStoredUser(raw: string | null): AuthUser | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [sessionToken, setSessionToken] = useState<string | null>(() => {
    return localStorage.getItem(SESSION_TOKEN_KEY);
  });
  const [user, setUser] = useState<AuthUser | null>(() => {
    return parseStoredUser(localStorage.getItem(USER_DATA_KEY));
  });

  // Sync auth state across tabs
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === SESSION_TOKEN_KEY) {
        setSessionToken(e.newValue);
      }
      if (e.key === USER_DATA_KEY) {
        setUser(parseStoredUser(e.newValue));
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const login = useCallback((token: string, userData: AuthUser) => {
    localStorage.setItem(SESSION_TOKEN_KEY, token);
    localStorage.setItem(USER_DATA_KEY, JSON.stringify(userData));
    setSessionToken(token);
    setUser(userData);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_TOKEN_KEY);
    localStorage.removeItem(USER_DATA_KEY);
    setSessionToken(null);
    setUser(null);
  }, []);

  const value: AuthContextType = useMemo(
    () => ({
      user,
      sessionToken,
      isAuthenticated: !!sessionToken && !!user,
      login,
      logout,
    }),
    [user, sessionToken, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
