'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogIn, Home, Lock } from 'lucide-react';
import SmartTagsLogo from '@/app/components/SmartTagsLogo';

export default function SignInRequired() {
  const pathname = usePathname();
  const signInUrl = pathname
    ? `/auth/signin?callbackUrl=${encodeURIComponent(pathname)}`
    : '/auth/signin';

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#fcbc45] px-4 text-[#05052d] sm:px-6 lg:px-8">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage: 'repeating-linear-gradient(115deg, #05052D 0 2px, transparent 2px 90px)',
        }}
      />

      <div className="relative z-10 mx-auto w-full max-w-md text-center">
        <div className="mb-8 flex justify-center">
          <SmartTagsLogo height={44} />
        </div>

        <div className="border border-[#05052d]/10 bg-white p-8 shadow-card">
          <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center bg-[#074e84]/10 text-[#074e84]">
            <Lock className="h-7 w-7" />
          </div>

          <h1 className="mb-3 border-l-4 border-[#2380c6] pl-4 text-left font-display text-2xl font-bold tracking-tight text-[#074e84] sm:text-3xl">
            You need to sign in to access
          </h1>

          <p className="mb-8 text-left text-sm text-[#505e6b] sm:text-base">
            This section is restricted to authorized users. Please sign in with your account to continue or return to the home page.
          </p>

          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 border-2 border-[#05052d] px-5 py-2.5 font-display text-sm font-semibold uppercase tracking-wider text-[#05052d] transition-all duration-200 hover:bg-[#05052d] hover:text-[#fcbc45]"
            >
              <Home className="h-4 w-4" />
              <span>Home</span>
            </Link>

            <Link
              href={signInUrl}
              className="inline-flex items-center justify-center gap-2 bg-[#074e84] px-5 py-2.5 font-display text-sm font-semibold uppercase tracking-wider text-white transition-all duration-200 hover:bg-[#2380c6]"
            >
              <LogIn className="h-4 w-4" />
              <span>Sign-In</span>
            </Link>
          </div>
        </div>

        <p className="mt-8 text-xs uppercase tracking-[0.16em] text-[#05052d]/60">
          EPCORA Stack · SmartTagScan &copy; {new Date().getFullYear()}
        </p>
      </div>
    </div>
  );
}
