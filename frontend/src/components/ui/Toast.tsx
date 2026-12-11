import type { ToastItem, ToastType } from '../../contexts/toastContextStore';

const TYPE_STYLES: Record<ToastType, { border: string; badge: string; icon: string }> = {
  success: {
    border: 'border-success/40 bg-[var(--surface-elevated)]',
    badge: 'text-[var(--status-success-fg)]',
    icon: 'check_circle',
  },
  error: {
    border: 'border-error/40 bg-[var(--surface-elevated)]',
    badge: 'text-[var(--status-error-fg)]',
    icon: 'error',
  },
  warning: {
    border: 'border-warning/40 bg-[var(--surface-elevated)]',
    badge: 'text-[var(--status-warning-fg)]',
    icon: 'warning',
  },
  info: {
    border: 'border-[var(--accent-surface)]/40 bg-[var(--surface-elevated)]',
    badge: 'text-[var(--status-info-fg)]',
    icon: 'info',
  },
};

interface ToastProps {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  const style = TYPE_STYLES[toast.type];

  return (
    <div
      role="status"
      className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-[var(--shadow-card)] backdrop-blur-sm ${style.border}`}
    >
      <span className={`material-symbols-outlined mt-0.5 text-lg ${style.badge}`}>
        {style.icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[var(--ink-primary)]">{toast.title}</p>
        {toast.description && (
          <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{toast.description}</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="rounded p-1 text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
      >
        <span className="material-symbols-outlined text-base">close</span>
      </button>
    </div>
  );
}

export default Toast;
