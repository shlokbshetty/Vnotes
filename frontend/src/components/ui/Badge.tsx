import { HTMLAttributes, ReactNode } from 'react';

export type BadgeVariant = 'neutral' | 'primary' | 'success' | 'warning' | 'error';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  children: ReactNode;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)] border-[var(--border-hairline)]',
  primary: 'bg-[var(--status-info-bg)] text-[var(--status-info-fg)] border-primary/25',
  success: 'bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border-success/25',
  warning: 'bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border-warning/25',
  error: 'bg-[var(--status-error-bg)] text-[var(--status-error-fg)] border-error/25',
};

const SIZE_CLASSES: Record<NonNullable<BadgeProps['size']>, string> = {
  sm: 'px-2 py-0.5 text-[10px]',
  md: 'px-2.5 py-1 text-xs',
};

export function Badge({
  variant = 'neutral',
  size = 'sm',
  className = '',
  children,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-mono font-semibold tracking-wider uppercase ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`.trim()}
      {...rest}
    >
      {children}
    </span>
  );
}

export default Badge;
