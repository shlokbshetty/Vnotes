import { describe, it, expect, vi } from 'vitest';
import { isTransientError, TimeoutError, withRetry, withTimeout } from '../src/utils/retry';

describe('Retry and Timeout Utilities', () => {
  it('resolves within timeout and clears timer', async () => {
    const result = await withTimeout(Promise.resolve('ok'), 1000, 'fast-op');
    expect(result).toBe('ok');
  });

  it('rejects with TimeoutError when deadline elapses', async () => {
    const never = new Promise<string>(() => {});
    await expect(withTimeout(never, 15, 'slow-op')).rejects.toThrow(TimeoutError);
  });

  it('retries transient errors and succeeds on subsequent attempt', async () => {
    const fn = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce({ code: 'ECONNRESET', message: 'reset' })
      .mockRejectedValueOnce({ response: { status: 503 } })
      .mockResolvedValueOnce('recovered');

    const result = await withRetry(fn, { retries: 2, baseDelayMs: 5 });
    expect(result).toBe('recovered');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('does not retry non-retryable client errors', async () => {
    const clientErr = { response: { status: 400 }, message: 'bad request' };
    const fn = vi.fn<() => Promise<string>>().mockRejectedValue(clientErr);

    await expect(withRetry(fn, { retries: 2, baseDelayMs: 5 })).rejects.toEqual(clientErr);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(isTransientError(clientErr)).toBe(false);
    expect(isTransientError(new TimeoutError('x', 10))).toBe(true);
  });
});
