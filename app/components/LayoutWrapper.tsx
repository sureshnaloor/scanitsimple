'use client';

import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Sidebar from './Sidebar';
import MobileNavDrawer from './navigation/MobileNavDrawer';
import { isMarketingRoute } from '@/lib/design-tokens';
import { SIDEBAR_WIDTH } from '@/lib/navigation-config';

interface LayoutWrapperProps {
  children: React.ReactNode;
}

export default function LayoutWrapper({ children }: LayoutWrapperProps) {
  const pathname = usePathname();
  const { data: session, status } = useSession();

  // Every authenticated application route shares the workspace sidebar.
  // Marketing, account-authentication, and guest QR views keep their public layouts.
  const shouldShowSidebar = Boolean(
    pathname &&
    status === 'authenticated' &&
    session &&
    !isMarketingRoute(pathname) &&
    !pathname.startsWith('/auth')
  );

  if (!shouldShowSidebar) {
    return <>{children}</>;
  }

  return (
    <>
      <MobileNavDrawer />
      <div className="flex flex-1 flex-col">
        <div
          className="grid flex-1 items-stretch md:grid-cols-[var(--sidebar-width)_minmax(0,1fr)]"
          style={{ '--sidebar-width': `${SIDEBAR_WIDTH}px` } as React.CSSProperties}
        >
          <Sidebar />
          <main className="flex min-w-0 flex-1 flex-col bg-[var(--surface-canvas)]">
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
