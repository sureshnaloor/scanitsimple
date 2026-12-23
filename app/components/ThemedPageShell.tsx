'use client';

import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
  className?: string;
  maxWidth?: string;
};

export default function ThemedPageShell({
  children,
  className = 'p-4 md:p-6',
  maxWidth = 'max-w-6xl',
}: Props) {
  return (
    <div className={`app-page w-full ${className}`}>
      <div className={`mx-auto w-full ${maxWidth}`}>{children}</div>
    </div>
  );
}
