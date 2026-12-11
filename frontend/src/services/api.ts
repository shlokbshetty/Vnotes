/**
 * API Service
 * Centralized API communication layer with deduplication, timeouts, retries,
 * cookie + Bearer auth support, and typed error codes.
 */

import {
  AuthUser,
  FeedbackPayload,
  Folder,
  OAuthResponse,
  PricingResponse,
  PublicSharedRecording,
  Recording,
  RecordingPatch,
  RecordingQueryParams,
  ShareLink,
  UsageStats,
  UserPreferences,
} from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
const AUTH_BASE_URL = API_BASE_URL.replace(/\/api\/?$/, '') + '/auth';

const SESSION_TOKEN_KEY = 'vnotes_session_token';
const USER_DATA_KEY = 'vnotes_user_data';
const SESSION_EXPIRED_MESSAGE_KEY = 'vnotes_session_expired_message';
const PRICING_CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 15_000;
const LONG_OPERATION_TIMEOUT_MS = 120_000;
const RETRYABLE_STATUSES = new Set([502, 503, 504]);

export class ApiRequestError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem(SESSION_TOKEN_KEY);
  if (token) {
    return { Authorization: `Bearer ${token}` };
  }
  return {};
}

function handleAuthError(): void {
  localStorage.removeItem(SESSION_TOKEN_KEY);
  localStorage.removeItem(USER_DATA_KEY);
  localStorage.setItem(
    SESSION_EXPIRED_MESSAGE_KEY,
    'Your session has expired. Please sign in again.'
  );
  window.location.href = '/login';
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

function isRetryableNetworkError(error: unknown): boolean {
  return error instanceof TypeError || isAbortError(error);
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      credentials: 'include',
      ...init,
      signal: init.signal ?? controller.signal,
    });
  } catch (error) {
    if (isAbortError(error)) {
      throw new Error('Request timed out. Please check your connection and try again.', {
        cause: error,
      });
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

function buildRecordingsQuery(params?: string | RecordingQueryParams): string {
  if (!params) return '';
  if (typeof params === 'string') {
    return params ? `?q=${encodeURIComponent(params)}` : '';
  }

  const searchParams = new URLSearchParams();
  if (params.q) searchParams.set('q', params.q);
  if (params.type) searchParams.set('type', params.type);
  if (params.favorite !== undefined) searchParams.set('favorite', String(params.favorite));
  if (params.archived !== undefined) searchParams.set('archived', String(params.archived));
  if (params.folderId) searchParams.set('folderId', params.folderId);
  if (params.tag) searchParams.set('tag', params.tag);
  if (params.status) searchParams.set('status', params.status);
  if (params.sort) searchParams.set('sort', params.sort);

  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

class ApiService {
  private inflightGets = new Map<string, Promise<unknown>>();
  private pricingCache: { data: PricingResponse; expiresAt: number } | null = null;

  clearCache(): void {
    this.pricingCache = null;
    this.inflightGets.clear();
  }

  private invalidateRecordingInflight(): void {
    for (const key of this.inflightGets.keys()) {
      if (key.startsWith('/recordings')) {
        this.inflightGets.delete(key);
      }
    }
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit & {
      timeoutMs?: number;
      baseUrl?: string;
      skipAuthRedirect?: boolean;
    } = {}
  ): Promise<T> {
    const method = (options.method || 'GET').toUpperCase();
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const baseUrl = options.baseUrl ?? API_BASE_URL;
    const skipAuthRedirect = options.skipAuthRedirect ?? false;
    const maxRetries = method === 'GET' ? 2 : 0;
    const cacheKey = `${baseUrl}${endpoint}`;

    if (method === 'GET') {
      const existing = this.inflightGets.get(cacheKey) as Promise<T> | undefined;
      if (existing) {
        return existing;
      }
    }

    const execute = async (): Promise<T> => {
      try {
        const url = `${baseUrl}${endpoint}`;
        let lastError: unknown;

        for (let attempt = 0; attempt <= maxRetries; attempt++) {
          try {
            const response = await fetchWithTimeout(
              url,
              {
                headers: {
                  'Content-Type': 'application/json',
                  ...getAuthHeaders(),
                  ...options.headers,
                },
                ...options,
              },
              timeoutMs
            );

            if (response.status === 401) {
              const errorData = await response.json().catch(() => ({}));
              if (!skipAuthRedirect) {
                handleAuthError();
              }
              throw new ApiRequestError(
                errorData.message || 'Session expired. Please sign in again.',
                401,
                errorData.code
              );
            }

            if (RETRYABLE_STATUSES.has(response.status) && attempt < maxRetries) {
              const backoffMs = import.meta.env.MODE === 'test' ? 5 : 250 * Math.pow(2, attempt);
              await wait(backoffMs);
              continue;
            }

            if (!response.ok) {
              const errorData = await response.json().catch(() => ({}));
              throw new ApiRequestError(
                errorData.message || `HTTP ${response.status}: ${response.statusText}`,
                response.status,
                errorData.code
              );
            }

            const data = await response.json();
            return data.data ?? data;
          } catch (error) {
            lastError = error;
            if (attempt < maxRetries && isRetryableNetworkError(error)) {
              const backoffMs = import.meta.env.MODE === 'test' ? 5 : 250 * Math.pow(2, attempt);
              await wait(backoffMs);
              continue;
            }
            throw error;
          }
        }

        throw lastError;
      } catch (error) {
        console.error(`API Error [${endpoint}]:`, error);
        throw error;
      } finally {
        if (method === 'GET') {
          this.inflightGets.delete(cacheKey);
        }
      }
    };

    const promise = execute();
    if (method === 'GET') {
      this.inflightGets.set(cacheKey, promise);
    }
    return promise;
  }

  // Authentication endpoints
  async register(payload: {
    email: string;
    password: string;
    name: string;
  }): Promise<OAuthResponse> {
    return this.request<OAuthResponse>('/register', {
      baseUrl: AUTH_BASE_URL,
      method: 'POST',
      skipAuthRedirect: true,
      body: JSON.stringify(payload),
    });
  }

  async loginWithEmail(payload: { email: string; password: string }): Promise<OAuthResponse> {
    return this.request<OAuthResponse>('/login', {
      baseUrl: AUTH_BASE_URL,
      method: 'POST',
      skipAuthRedirect: true,
      body: JSON.stringify(payload),
    });
  }

  async forgotPassword(email: string): Promise<{
    success: boolean;
    message: string;
    devResetToken?: string;
  }> {
    return this.request('/forgot-password', {
      baseUrl: AUTH_BASE_URL,
      method: 'POST',
      skipAuthRedirect: true,
      body: JSON.stringify({ email }),
    });
  }

  async resetPassword(
    token: string,
    password: string
  ): Promise<{ success: boolean; message: string }> {
    return this.request('/reset-password', {
      baseUrl: AUTH_BASE_URL,
      method: 'POST',
      skipAuthRedirect: true,
      body: JSON.stringify({ token, password }),
    });
  }

  async changePassword(
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string }> {
    return this.request('/change-password', {
      baseUrl: AUTH_BASE_URL,
      method: 'POST',
      skipAuthRedirect: true,
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  }

  async logout(): Promise<void> {
    await this.request('/logout', {
      baseUrl: AUTH_BASE_URL,
      method: 'POST',
      skipAuthRedirect: true,
    });
    this.clearCache();
  }

  // User profile, usage, export, account deletion
  async getUserProfile(): Promise<AuthUser> {
    const res = await this.request<{ user?: AuthUser } | AuthUser>('/user/profile');
    return 'user' in res && res.user ? res.user : (res as AuthUser);
  }

  async updateUserProfile(payload: {
    name?: string;
    profile_picture_url?: string | null;
    onboarding_completed?: boolean;
    preferences?: UserPreferences;
  }): Promise<AuthUser> {
    const res = await this.request<{ user?: AuthUser } | AuthUser>('/user/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return 'user' in res && res.user ? res.user : (res as AuthUser);
  }

  async getUserUsage(): Promise<UsageStats> {
    return this.request<UsageStats>('/user/usage');
  }

  async exportUserData(): Promise<Blob> {
    const response = await fetchWithTimeout(
      `${API_BASE_URL}/user/export`,
      {
        headers: {
          ...getAuthHeaders(),
        },
      },
      LONG_OPERATION_TIMEOUT_MS
    );

    if (response.status === 401) {
      handleAuthError();
      throw new ApiRequestError('Session expired. Please sign in again.', 401);
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new ApiRequestError(
        errorData.message || `Export failed (HTTP ${response.status})`,
        response.status,
        errorData.code
      );
    }

    return response.blob();
  }

  async deleteUserAccount(): Promise<{ success: boolean; message: string }> {
    return this.request('/user/account', {
      method: 'DELETE',
    });
  }

  // Recording endpoints
  async uploadRecording(file: File): Promise<Recording> {
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetchWithTimeout(
        `${API_BASE_URL}/recordings/upload`,
        {
          method: 'POST',
          headers: {
            ...getAuthHeaders(),
          },
          body: formData,
        },
        LONG_OPERATION_TIMEOUT_MS
      );

      if (response.status === 401) {
        handleAuthError();
        throw new ApiRequestError('Session expired. Please sign in again.', 401);
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new ApiRequestError(
          errorData.message || `Upload failed (HTTP ${response.status})`,
          response.status,
          errorData.code
        );
      }

      this.invalidateRecordingInflight();
      const data = await response.json();
      return data.data ?? data;
    } catch (error) {
      console.error('Upload error:', error);
      throw error;
    }
  }

  async getRecordings(params?: string | RecordingQueryParams): Promise<Recording[]> {
    const query = buildRecordingsQuery(params);
    return this.request<Recording[]>(`/recordings${query}`);
  }

  async getRecording(id: string): Promise<Recording> {
    return this.request<Recording>(`/recordings/${id}`);
  }

  async updateRecording(id: string, patch: RecordingPatch): Promise<Recording> {
    this.invalidateRecordingInflight();
    return this.request<Recording>(`/recordings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  async deleteRecording(id: string): Promise<{ message: string }> {
    this.invalidateRecordingInflight();
    return this.request(`/recordings/${id}`, {
      method: 'DELETE',
    });
  }

  getMediaUrl(recordingId: string): string {
    return `${API_BASE_URL}/recordings/${recordingId}/media`;
  }

  getPublicShareMediaUrl(token: string): string {
    return `${API_BASE_URL}/share/${token}/media`;
  }

  async fetchAuthenticatedMediaBlobUrl(recordingId: string, signal?: AbortSignal): Promise<string> {
    const response = await fetchWithTimeout(
      this.getMediaUrl(recordingId),
      {
        headers: {
          ...getAuthHeaders(),
        },
        signal,
      },
      LONG_OPERATION_TIMEOUT_MS
    );

    if (!response.ok) {
      throw new ApiRequestError(`Failed to load media (HTTP ${response.status})`, response.status);
    }

    const blob = await response.blob();
    return URL.createObjectURL(blob);
  }

  // AI Features
  async addKeyMoment(id: string, time: string, label: string): Promise<Recording> {
    this.invalidateRecordingInflight();
    return this.request<Recording>(`/recordings/${id}/key-moments`, {
      method: 'POST',
      body: JSON.stringify({ time, label }),
    });
  }

  async removeKeyMoment(id: string, time: string): Promise<Recording> {
    this.invalidateRecordingInflight();
    return this.request<Recording>(`/recordings/${id}/key-moments`, {
      method: 'DELETE',
      body: JSON.stringify({ time }),
    });
  }

  async generateSummary(id: string): Promise<Recording> {
    this.invalidateRecordingInflight();
    return this.request<Recording>(`/recordings/${id}/summary`, {
      method: 'POST',
      timeoutMs: LONG_OPERATION_TIMEOUT_MS,
    });
  }

  async transcribeRecording(id: string): Promise<Recording> {
    this.invalidateRecordingInflight();
    return this.request<Recording>(`/recordings/${id}/transcribe`, {
      method: 'POST',
      timeoutMs: LONG_OPERATION_TIMEOUT_MS,
    });
  }

  // Share Links
  async createShareLink(id: string, expiresInHours?: number): Promise<ShareLink> {
    return this.request<ShareLink>(`/recordings/${id}/share`, {
      method: 'POST',
      body: JSON.stringify(expiresInHours ? { expiresInHours } : {}),
    });
  }

  async listShareLinks(id: string): Promise<ShareLink[]> {
    return this.request<ShareLink[]>(`/recordings/${id}/shares`);
  }

  async revokeShareLink(id: string, token: string): Promise<{ message: string }> {
    return this.request(`/recordings/${id}/share/${token}`, {
      method: 'DELETE',
    });
  }

  async getPublicShare(token: string): Promise<PublicSharedRecording> {
    return this.request<PublicSharedRecording>(`/share/${token}`, {
      skipAuthRedirect: true,
    });
  }

  // Folders
  async getFolders(): Promise<Folder[]> {
    return this.request<Folder[]>('/folders');
  }

  async createFolder(name: string, color: Folder['color'] = 'blue'): Promise<Folder> {
    return this.request<Folder>('/folders', {
      method: 'POST',
      body: JSON.stringify({ name, color }),
    });
  }

  async updateFolder(id: string, patch: Partial<Pick<Folder, 'name' | 'color'>>): Promise<Folder> {
    return this.request<Folder>(`/folders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  async deleteFolder(id: string): Promise<{ message: string }> {
    return this.request(`/folders/${id}`, {
      method: 'DELETE',
    });
  }

  // Feedback
  async submitFeedback(
    payload: FeedbackPayload
  ): Promise<{ id: string; category: string; message: string; createdAt: string }> {
    return this.request('/feedback', {
      method: 'POST',
      skipAuthRedirect: true,
      body: JSON.stringify(payload),
    });
  }

  async getPricing(): Promise<PricingResponse> {
    if (this.pricingCache && this.pricingCache.expiresAt > Date.now()) {
      return this.pricingCache.data;
    }

    const result = await this.request<PricingResponse>('/pricing');
    this.pricingCache = {
      data: result,
      expiresAt: Date.now() + PRICING_CACHE_TTL_MS,
    };
    return result;
  }

  async checkHealth(): Promise<{ status: string }> {
    try {
      const response = await fetchWithTimeout(
        `${API_BASE_URL.replace('/api', '')}/health`,
        {},
        5000
      );
      if (!response.ok) {
        throw new Error(`Health check failed (HTTP ${response.status})`);
      }
      return response.json();
    } catch (error) {
      console.error('Health check failed:', error);
      throw error;
    }
  }
}

export const apiService = new ApiService();
export { getAuthHeaders, handleAuthError };
