import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ToastContext, ToastInput, ToastItem, ToastType } from './toastContextStore';

const DEFAULT_DURATION_MS = 4500;

const TYPE_STYLES: Record<ToastType, { border: string; badge: string; icon: string }> = {
  success: {
    border: 'border-success/40 bg-[var(--surface-elevated)]',
    badge: 'text-success',
    icon: 'check_circle',
  },
  error: {
    border: 'border-error/40 bg-[var(--surface-elevated)]',
    badge: 'text-error',
    icon: 'error',
  },
  warning: {
    border: 'border-warning/40 bg-[var(--surface-elevated)]',
    badge: 'text-warning',
    icon: 'warning',
  },
  info: {
    border: 'border-[var(--accent-surface)]/40 bg-[var(--surface-elevated)]',
    badge: 'text-[var(--accent-ink)]',
    icon: 'info',
  },
};

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (input: ToastInput): string => {
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      const durationMs = input.durationMs ?? DEFAULT_DURATION_MS;
      setToasts((prev) => [...prev.slice(-4), { ...input, id }]);

      if (durationMs > 0) {
        const timer = setTimeout(() => {
          dismissToast(id);
        }, durationMs);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [dismissToast]
  );

  useEffect(() => {
    const activeTimers = timersRef.current;
    return () => {
      for (const timer of activeTimers.values()) {
        clearTimeout(timer);
      }
      activeTimers.clear();
    };
  }, []);

  const value = useMemo(
    () => ({
      toasts,
      showToast,
      dismissToast,
    }),
    [toasts, showToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div
          role="region"
          aria-label="Notifications"
          aria-live="polite"
          className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
        >
          {toasts.map((toast) => {
            const style = TYPE_STYLES[toast.type];
            return (
              <div
                key={toast.id}
                role="status"
                className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg backdrop-blur-sm ${style.border}`}
              >
                <span className={`material-symbols-outlined mt-0.5 text-lg ${style.badge}`}>
                  {style.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">{toast.title}</p>
                  {toast.description && (
                    <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                      {toast.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="rounded p-1 text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                >
                  <span className="material-symbols-outlined text-base">close</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
};
