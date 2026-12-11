import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isAnalyticsBlocked, setAnalyticsOptOut, trackEvent, trackPageView } from './useAnalytics';

describe('useAnalytics', () => {
  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(navigator, 'doNotTrack', {
      configurable: true,
      value: '0',
    });
    window.plausible = vi.fn();
    window.umami = { track: vi.fn() };
    vi.stubEnv('VITE_PLAUSIBLE_DOMAIN', 'vnotes.app');
    vi.stubEnv('VITE_UMAMI_WEBSITE_ID', 'umami-site-1');
  });

  afterEach(() => {
    delete window.plausible;
    delete window.umami;
    vi.unstubAllEnvs();
  });

  it('dispatches privacy-friendly events and pageviews when allowed', () => {
    expect(isAnalyticsBlocked()).toBe(false);

    trackPageView('/dashboard');
    trackEvent('recording_created', { source: 'mic' });

    expect(window.plausible).toHaveBeenCalledWith('pageview', { props: { path: '/dashboard' } });
    expect(window.umami?.track).toHaveBeenCalledWith('recording_created', { source: 'mic' });
  });

  it('respects navigator.doNotTrack and local user opt-out', () => {
    Object.defineProperty(navigator, 'doNotTrack', {
      configurable: true,
      value: '1',
    });
    expect(isAnalyticsBlocked()).toBe(true);
    trackEvent('should_not_fire');
    expect(window.plausible).not.toHaveBeenCalled();

    Object.defineProperty(navigator, 'doNotTrack', {
      configurable: true,
      value: '0',
    });
    setAnalyticsOptOut(true);
    expect(isAnalyticsBlocked()).toBe(true);
    trackPageView('/settings');
    expect(window.umami?.track).not.toHaveBeenCalled();
  });
});
