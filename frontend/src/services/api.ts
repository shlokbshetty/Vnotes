/**
 * API Service
 * Centralized API communication layer with deduplication, timeouts, retries, and TTL pricing cache.
 */

import { PricingResponse, Recording } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

const SESSION_TOKEN_KEY = 'vnotes_session_token';
const USER_DATA_KEY = 'vnotes_user_data';
const SESSION_EXPIRED_MESSAGE_KEY = 'vnotes_session_expired_message';
const PRICING_CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 15_000;
const LONG_OPERATION_TIMEOUT_MS = 120_000;
const RETRYABLE_STATUSES = new Set([502, 503, 504]);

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
    options: RequestInit & { timeoutMs?: number } = {}
  ): Promise<T> {
    const method = (options.method || 'GET').toUpperCase();
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const maxRetries = method === 'GET' ? 2 : 0;

    if (method === 'GET') {
      const existing = this.inflightGets.get(endpoint) as Promise<T> | undefined;
      if (existing) {
        return existing;
      }
    }

    const execute = async (): Promise<T> => {
      try {
        const url = `${API_BASE_URL}${endpoint}`;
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
              handleAuthError();
              throw new Error('Session expired. Please sign in again.');
            }

            if (RETRYABLE_STATUSES.has(response.status) && attempt < maxRetries) {
              const backoffMs = import.meta.env.MODE === 'test' ? 5 : 250 * Math.pow(2, attempt);
              await wait(backoffMs);
              continue;
            }

            if (!response.ok) {
              const errorData = await response.json().catch(() => ({}));
              throw new Error(
                errorData.message || `HTTP ${response.status}: ${response.statusText}`
              );
            }

            const data = await response.json();
            return data.data || data;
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
          this.inflightGets.delete(endpoint);
        }
      }
    };

    const promise = execute();
    if (method === 'GET') {
      this.inflightGets.set(endpoint, promise);
    }
    return promise;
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
        throw new Error('Session expired. Please sign in again.');
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `Upload failed (HTTP ${response.status})`);
      }

      this.invalidateRecordingInflight();
      const data = await response.json();
      return data.data || data;
    } catch (error) {
      console.error('Upload error:', error);
      throw error;
    }
  }

  async getRecordings(searchQuery?: string): Promise<Recording[]> {
    const query = searchQuery ? `?q=${encodeURIComponent(searchQuery)}` : '';
    return this.request<Recording[]>(`/recordings${query}`);
  }

  async getRecording(id: string): Promise<Recording> {
    return this.request<Recording>(`/recordings/${id}`);
  }

  async deleteRecording(id: string): Promise<{ message: string }> {
    this.invalidateRecordingInflight();
    return this.request(`/recordings/${id}`, {
      method: 'DELETE',
    });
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
