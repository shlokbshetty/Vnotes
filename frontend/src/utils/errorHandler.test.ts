import { describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  getErrorMessage,
  getUserFriendlyMessage,
  logError,
} from './errorHandler';

describe('errorHandler utilities', () => {
  it('extracts error messages from ApiError, Error, string, and unknown objects', () => {
    expect(getErrorMessage(new ApiError('Token invalid', 'BAD_TOKEN'))).toBe('Token invalid');
    expect(getErrorMessage(new Error('Standard failure'))).toBe('Standard failure');
    expect(getErrorMessage('Plain text failure')).toBe('Plain text failure');
    expect(getErrorMessage({ unexpected: true })).toBe(
      'An unexpected error occurred. Please try again.'
    );
  });

  it('maps known backend error strings to friendly messages', () => {
    expect(getUserFriendlyMessage(new Error('Upload failed'))).toBe(
      'Failed to save recording. Please try again.'
    );
    expect(getUserFriendlyMessage('Recording not found')).toBe(
      'This recording no longer exists.'
    );
    expect(getUserFriendlyMessage('Custom unexpected note error')).toBe(
      'Custom unexpected note error'
    );
  });

  it('logs structured error context via console.error', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const err = new Error('Disk read error');
    logError('TestContext', err);

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toContain('[TestContext] Disk read error');
    spy.mockRestore();
  });
});
