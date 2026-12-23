'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { SIGNING_OUT_EVENT } from '@/lib/sign-out';
import { isMarketingRoute } from '@/lib/design-tokens';
import { isPublicAssetViewPath } from '@/lib/public-asset-routes';
import { MarketingLayout } from './marketing/MarketingLayout';
import Header from './Header';
import Footer from './Footer';
import SignInRequired from './auth/SignInRequired';
import Loading from './Loading';

export default function ConditionalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const isMarketing = isMarketingRoute(pathname);
  const isAuthRoute = pathname ? pathname.startsWith('/auth') : false;
  const isPublicAssetView = isPublicAssetViewPath(pathname);

  useEffect(() => {
    const handleSigningOut = () => setIsSigningOut(true);
    window.addEventListener(SIGNING_OUT_EVENT, handleSigningOut);
    return () => window.removeEventListener(SIGNING_OUT_EVENT, handleSigningOut);
  }, []);

  // Marketing pages remain fully accessible to guests
  if (isMarketing) {
    return <MarketingLayout>{children}</MarketingLayout>;
  }

  // Keep the branded loader visible until the hard navigation home completes.
  if (isSigningOut) {
    return <Loading fullScreen size="lg" message="Signing you out…" />;
  }

  // Auth pages (signin, register, forgot-password) are public
  if (isAuthRoute) {
    return <>{children}</>;
  }

  // Loading state while checking session
  if (status === 'loading') {
    return <Loading fullScreen size="lg" message="Loading your workspace…" />;
  }

  // Public asset / MME / tool view pages are reachable from QR codes without login.
  // Guests see the same layout; sensitive values are masked by the API and UI.
  if ((status === 'unauthenticated' || !session) && isPublicAssetView) {
    return (
      <>
        <Header />
        {children}
        <Footer />
      </>
    );
  }

  // If user is not signed in, show the dedicated SignInRequired screen
  if (status === 'unauthenticated' || !session) {
    return <SignInRequired />;
  }

  // Authenticated user: render standard dashboard layout
  return (
    <>
      <Header />
      {children}
      <Footer />
    </>
  );
}
