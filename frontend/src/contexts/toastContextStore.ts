import { createContext, useContext } from 'react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastInput {
  type: ToastType;
  title: string;
  description?: string;
  durationMs?: number;
}

export interface ToastItem extends ToastInput {
  id: string;
}

export interface ToastContextType {
  toasts: ToastItem[];
  showToast: (toast: ToastInput) => string;
  dismissToast: (id: string) => void;
}

export const ToastContext = createContext<ToastContextType | undefined>(undefined);

const NOOP_TOAST: ToastContextType = {
  toasts: [],
  showToast: () => '',
  dismissToast: () => {},
};

export const useToast = (): ToastContextType => {
  const context = useContext(ToastContext);
  return context ?? NOOP_TOAST;
};
