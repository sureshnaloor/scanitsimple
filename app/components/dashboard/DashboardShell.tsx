import type { ReactNode } from 'react';

interface DashboardShellProps {
  title?: string;
  breadcrumb?: string[];
  children: ReactNode;
}

export function DashboardShell({ children }: DashboardShellProps) {
  return (
    <div className="app-page flex min-h-[calc(100dvh-var(--workspace-header-offset,112px))] flex-col">
      <div className="flex-1">{children}</div>
    </div>
  );
}
