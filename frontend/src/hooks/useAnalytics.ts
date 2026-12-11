/**
 * Privacy-Friendly Analytics Hook
 * Cookie-free, PII-free event and page-view tracking.
 * Respects navigator.doNotTrack and local user opt-out.
 */

import { useCallback } from 'react';

const ANALYTICS_OPT_OUT_KEY = 'vnotes_analytics_opt_out';

declare global {
  interface Window {
    plausible?: (
      eventName: string,
      options?: { props?: Record<string, string | number | boolean> }
    ) => void;
    umami?: {
      track: (eventName: string, props?: Record<string, string | number | boolean>) => void;
    };
  }
}

export function isAnalyticsBlocked(): boolean {
  if (typeof window === 'undefined') return true;
  if (typeof navigator !== 'undefined' && navigator.doNotTrack === '1') {
    return true;
  }
  try {
    return localStorage.getItem(ANALYTICS_OPT_OUT_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setAnalyticsOptOut(optOut: boolean): void {
  try {
    localStorage.setItem(ANALYTICS_OPT_OUT_KEY, optOut ? 'true' : 'false');
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

export function trackEvent(
  eventName: string,
  props?: Record<string, string | number | boolean>
): void {
  if (isAnalyticsBlocked()) return;

  const plausibleDomain = import.meta.env.VITE_PLAUSIBLE_DOMAIN;
  const umamiWebsiteId = import.meta.env.VITE_UMAMI_WEBSITE_ID;

  if (plausibleDomain && typeof window.plausible === 'function') {
    window.plausible(eventName, props ? { props } : undefined);
  }

  if (umamiWebsiteId && typeof window.umami?.track === 'function') {
    window.umami.track(eventName, props);
  }
}

export function trackPageView(pathname: string): void {
  trackEvent('pageview', { path: pathname });
}

export function useAnalytics() {
  const track = useCallback(
    (eventName: string, props?: Record<string, string | number | boolean>) => {
      trackEvent(eventName, props);
    },
    []
  );

  const trackView = useCallback((pathname: string) => {
    trackPageView(pathname);
  }, []);

  return {
    trackEvent: track,
    trackPageView: trackView,
    isBlocked: isAnalyticsBlocked,
    setOptOut: setAnalyticsOptOut,
  };
}
