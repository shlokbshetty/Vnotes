import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiService, getAuthHeaders, handleAuthError } from './api';

describe('ApiService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    apiService.clearCache();
    globalThis.fetch = vi.fn();
    Object.defineProperty(window, 'location', {
      writable: true,
      configurable: true,
      value: { href: '' },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('builds Authorization header only when session token exists', () => {
    expect(getAuthHeaders()).toEqual({});
    localStorage.setItem('vnotes_session_token', 'jwt-123');
    expect(getAuthHeaders()).toEqual({ Authorization: 'Bearer jwt-123' });
  });

  it('clears credentials and redirects on handleAuthError', () => {
    localStorage.setItem('vnotes_session_token', 'tok');
    localStorage.setItem('vnotes_user_data', '{"user_id":"1"}');

    handleAuthError();

    expect(localStorage.getItem('vnotes_session_token')).toBeNull();
    expect(localStorage.getItem('vnotes_user_data')).toBeNull();
    expect(localStorage.getItem('vnotes_session_expired_message')).toContain('session has expired');
    expect(window.location.href).toBe('/login');
  });

  it('caches pricing responses within TTL and supports cache clearing', async () => {
    const pricingPayload = {
      tiers: [
        { id: 'free', name: 'Free', price: 0, description: 'Free', features: [], cta: 'Start' },
      ],
      comparison: { features: [], tiers: {} },
    };

    vi.mocked(globalThis.fetch).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => pricingPayload,
    } as Response);

    const first = await apiService.getPricing();
    const second = await apiService.getPricing();

    expect(first).toEqual(pricingPayload);
    expect(second).toEqual(pricingPayload);
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);

    apiService.clearCache();
    await apiService.getPricing();
    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
  });

  it('deduplicates concurrent in-flight GET requests for the same endpoint', async () => {
    let resolveFetch: ((res: Response) => void) | undefined;
    const pendingPromise = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    vi.mocked(globalThis.fetch).mockReturnValueOnce(pendingPromise);

    const p1 = apiService.getRecordings('standup');
    const p2 = apiService.getRecordings('standup');

    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/recordings?q=standup'),
      expect.any(Object)
    );

    resolveFetch?.({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: [{ id: 'r1' }] }),
    } as Response);

    const [res1, res2] = await Promise.all([p1, p2]);
    expect(res1).toEqual([{ id: 'r1' }]);
    expect(res2).toEqual([{ id: 'r1' }]);
  });

  it('handles 401 responses, HTTP errors, and mutations cleanly', async () => {
    localStorage.setItem('vnotes_session_token', 'tok');

    vi.mocked(globalThis.fetch).mockResolvedValueOnce({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      json: async () => ({}),
    } as Response);

    await expect(apiService.getRecording('r1')).rejects.toThrow('Session expired');
    expect(window.location.href).toBe('/login');

    vi.mocked(globalThis.fetch).mockResolvedValueOnce({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      json: async () => ({ message: 'Recording missing' }),
    } as Response);
    await expect(apiService.getRecording('r2')).rejects.toThrow('Recording missing');

    const mockFile = new File(['audio'], 'clip.wav', { type: 'audio/wav' });
    vi.mocked(globalThis.fetch).mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: async () => ({ success: true, data: { id: 'uploaded-1' } }),
    } as Response);
    const uploaded = await apiService.uploadRecording(mockFile);
    expect(uploaded).toEqual({ id: 'uploaded-1' });

    vi.mocked(globalThis.fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: { id: 'uploaded-1', keyMoments: [] } }),
    } as Response);
    await apiService.addKeyMoment('uploaded-1', '00:10', 'Intro');
    expect(globalThis.fetch).toHaveBeenLastCalledWith(
      expect.stringContaining('/recordings/uploaded-1/key-moments'),
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('retries transient 503 responses on GET requests and surfaces upload error messages', async () => {
    vi.mocked(globalThis.fetch)
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable',
        json: async () => ({ message: 'Unavailable' }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: { id: 'r-retry' } }),
      } as Response);

    const rec = await apiService.getRecording('r-retry');
    expect(rec).toEqual({ id: 'r-retry' });
    expect(globalThis.fetch).toHaveBeenCalledTimes(2);

    const badFile = new File(['text'], 'bad.wav', { type: 'audio/wav' });
    vi.mocked(globalThis.fetch).mockResolvedValueOnce({
      ok: false,
      status: 400,
      statusText: 'Bad Request',
      json: async () => ({ message: 'Invalid media signature' }),
    } as Response);

    await expect(apiService.uploadRecording(badFile)).rejects.toThrow('Invalid media signature');
  });
});
