import { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react';

export function Table({
  children,
  className = '',
  ...rest
}: HTMLAttributes<HTMLTableElement> & { children: ReactNode }) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={`w-full border-collapse text-left ${className}`.trim()} {...rest}>
        {children}
      </table>
    </div>
  );
}

export function TableHead({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <thead className={`bg-[var(--surface-subtle)] ${className}`.trim()}>{children}</thead>;
}

export function TableBody({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <tbody className={`divide-y divide-[var(--border-hairline)] ${className}`.trim()}>
      {children}
    </tbody>
  );
}

export function TableRow({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <tr className={`transition-colors hover:bg-[var(--surface-subtle)]/50 ${className}`.trim()}>
      {children}
    </tr>
  );
}

export function TableHeaderCell({
  children,
  className = '',
  ...rest
}: ThHTMLAttributes<HTMLTableCellElement> & { children: ReactNode }) {
  return (
    <th
      className={`border-b border-[var(--border-hairline)] p-4 font-mono text-xs uppercase tracking-wider text-[var(--ink-muted)] ${className}`.trim()}
      {...rest}
    >
      {children}
    </th>
  );
}

export function TableCell({
  children,
  className = '',
  ...rest
}: TdHTMLAttributes<HTMLTableCellElement> & { children: ReactNode }) {
  return (
    <td className={`p-4 text-sm text-[var(--ink-secondary)] ${className}`.trim()} {...rest}>
      {children}
    </td>
  );
}

export default Table;
