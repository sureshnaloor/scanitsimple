'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { signIn, useSession } from 'next-auth/react';
import { signOutToLanding } from '@/lib/sign-out';
import {
  Bars3Icon,
  XMarkIcon,
  UserIcon,
  KeyIcon,
  ArrowRightOnRectangleIcon,
  QueueListIcon,
  ChevronDownIcon,
  Squares2X2Icon,
} from '@heroicons/react/24/outline';
import { Mail } from 'lucide-react';
import ThemeSwitcher from './ThemeSwitcher';
import { useNavigation, useHasMobileSublinks } from '@/app/contexts/NavigationContext';
import { mainNavItems, type MainNavItem } from '@/lib/navigation-config';
import { cn } from '@/lib/utils';

const PRIMARY_SECTIONS = new Set(['dashboard', 'assets', 'mme', 'tools', 'employee']);

export default function Header() {
  const { data: session, status } = useSession();
  const { activeSection, setActiveSection, setMobileDrawerOpen } = useNavigation();
  const hasMobileSublinks = useHasMobileSublinks();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const visibleNavItems = mainNavItems.filter((item) => !item.requiresAuth || session);
  const primaryItems = visibleNavItems.filter((item) => PRIMARY_SECTIONS.has(item.section));
  const moreItems = visibleNavItems.filter((item) => !PRIMARY_SECTIONS.has(item.section));
  const moreActive = moreItems.some((item) => item.section === activeSection);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!moreRef.current?.contains(target)) setShowMoreMenu(false);
      if (!profileRef.current?.contains(target)) setShowProfileMenu(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowMoreMenu(false);
        setShowProfileMenu(false);
        setIsMobileMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isMobileMenuOpen]);

  const navigate = (item: MainNavItem) => {
    setActiveSection(item.section);
    setShowMoreMenu(false);
    setIsMobileMenuOpen(false);
  };

  const navLink = (item: MainNavItem, mobile = false) => {
    const Icon = item.icon;
    const isActive = activeSection === item.section;
    return (
      <Link
        key={`${mobile ? 'mobile' : 'desktop'}-${item.section}`}
        href={item.href}
        onClick={() => navigate(item)}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'group relative flex items-center gap-2.5 rounded-lg text-[13px] font-semibold transition-colors duration-150',
          mobile ? 'min-h-12 px-3.5 py-3' : 'min-h-10 px-3 py-2',
          isActive
            ? 'text-accent-teal'
            : 'text-text-secondary hover:bg-primary-slate hover:text-text-primary'
        )}
      >
        <Icon className={cn('h-[18px] w-[18px] shrink-0 transition-colors', isActive ? 'text-accent-teal' : 'text-text-muted group-hover:text-accent-teal')} />
        <span>{item.name}</span>
        {isActive && !mobile && <span className="absolute inset-x-3 -bottom-[19px] h-0.5 bg-gold" />}
        {mobile && <span className="ml-auto text-text-muted">→</span>}
      </Link>
    );
  };

  return (
    <>
      <div className="workspace-topbar hidden md:block">
        <div className="mx-auto flex h-9 max-w-[1440px] items-center justify-between px-6 text-[11px] lg:px-10">
          <p className="tracking-wide">EPCORA Stack <span className="mx-2 text-white/25">/</span> Asset intelligence for construction &amp; EPC</p>
          <a href="mailto:contact@epcora.com" className="flex items-center gap-2 transition-colors hover:text-white">
            <Mail size={12} className="text-gold" /> contact@epcora.com
          </a>
        </div>
      </div>
      <header className="workspace-header sticky top-0 z-40 w-full">
        <div className="flex h-[76px] w-full items-center gap-4 px-4 lg:px-6">
          <div className="flex shrink-0 items-center gap-3 pr-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logos/scanitsimple.jpeg"
              alt="ScanItSimple"
              className="h-11 w-auto max-w-[150px] object-contain"
            />
            <span className="workspace-brand-lockup">
              <span className="workspace-brand-name">SmartTag<span>Scan</span></span>
              <span className="workspace-brand-sub">by EPCORA Stack</span>
            </span>
          </div>

          <nav className="hidden min-w-0 flex-1 items-center justify-center lg:flex" aria-label="Main navigation">
            <div className="flex items-center gap-1">
              {primaryItems.map((item) => navLink(item))}
              <div className="relative" ref={moreRef}>
                <button
                  type="button"
                  onClick={() => setShowMoreMenu((open) => !open)}
                  aria-expanded={showMoreMenu}
                  aria-haspopup="menu"
                  className={cn(
                    'flex min-h-10 items-center gap-2 rounded-[10px] px-3 py-2 text-sm font-medium transition-colors',
                    moreActive || showMoreMenu
                      ? 'text-accent-teal'
                      : 'text-text-secondary hover:bg-primary-slate hover:text-text-primary'
                  )}
                >
                  <Squares2X2Icon className="h-[18px] w-[18px]" />
                  More
                  <ChevronDownIcon className={cn('h-3.5 w-3.5 transition-transform', showMoreMenu && 'rotate-180')} />
                </button>
                {showMoreMenu && (
                  <div className="absolute left-1/2 top-[calc(100%+12px)] w-[540px] -translate-x-1/2 rounded-none border border-primary-light bg-primary-navy p-3 shadow-cardhover" role="menu">
                    <p className="app-eyebrow px-3 pb-2 pt-1">Workspace</p>
                    <div className="grid grid-cols-2 gap-1">
                      {moreItems.map((item) => navLink(item))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            <ThemeSwitcher />
            {status === 'loading' ? (
              <div className="h-9 w-9 animate-pulse rounded-full bg-primary-slate" aria-label="Loading account" />
            ) : !session ? (
              <button type="button" onClick={() => signIn()} className="app-btn-primary hidden sm:inline-flex">
                <UserIcon className="h-4 w-4" />
                Sign in
              </button>
            ) : (
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setShowProfileMenu((open) => !open)}
                  aria-expanded={showProfileMenu}
                  aria-label="Open account menu"
                  className="flex h-10 items-center gap-2 rounded-full border border-primary-light bg-primary-slate pl-1 pr-2.5 transition-colors hover:border-accent-teal"
                >
                  <span className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-accent-teal text-xs font-bold text-primary-navy">
                    {session.user?.image ? (
                      <Image src={session.user.image} alt="Profile" fill className="object-cover" />
                    ) : (
                      session.user?.email?.[0].toUpperCase()
                    )}
                  </span>
                  <ChevronDownIcon className={cn('h-3.5 w-3.5 text-text-muted transition-transform', showProfileMenu && 'rotate-180')} />
                </button>
                {showProfileMenu && (
                  <div className="absolute right-0 top-[calc(100%+10px)] w-72 overflow-hidden rounded-none border border-primary-light bg-primary-navy shadow-cardhover">
                    <div className="border-b border-primary-light px-4 py-4">
                      <p className="text-xs font-medium text-text-muted">Signed in as</p>
                      <p className="mt-1 truncate text-sm font-semibold text-text-primary">{session.user?.email}</p>
                    </div>
                    <div className="p-2">
                      <Link href="/auth/change-password" onClick={() => setShowProfileMenu(false)} className="flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-sm text-text-secondary transition-colors hover:bg-primary-slate hover:text-text-primary">
                        <KeyIcon className="h-4 w-4" /> Change password
                      </Link>
                      <button type="button" onClick={() => { setShowProfileMenu(false); void signOutToLanding(); }} className="flex min-h-11 w-full items-center gap-3 rounded-[10px] px-3 text-sm text-text-secondary transition-colors hover:bg-red-500/10 hover:text-error">
                        <ArrowRightOnRectangleIcon className="h-4 w-4" /> Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {hasMobileSublinks && (
              <button type="button" onClick={() => setMobileDrawerOpen(true)} className="flex h-10 w-10 items-center justify-center rounded-[10px] text-text-secondary transition-colors hover:bg-primary-slate hover:text-accent-teal md:hidden" aria-label="Open section links">
                <QueueListIcon className="h-5 w-5" />
              </button>
            )}
            <button type="button" onClick={() => setIsMobileMenuOpen(true)} className="flex h-10 w-10 items-center justify-center rounded-[10px] text-text-secondary transition-colors hover:bg-primary-slate hover:text-accent-teal lg:hidden" aria-label="Open main menu" aria-expanded={isMobileMenuOpen}>
              <Bars3Icon className="h-6 w-6" />
            </button>
          </div>
        </div>
      </header>

      <div className={cn('fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-[2px] transition-opacity lg:hidden', isMobileMenuOpen ? 'opacity-100' : 'pointer-events-none opacity-0')} onClick={() => setIsMobileMenuOpen(false)} aria-hidden />
      <aside className={cn('fixed inset-y-0 right-0 z-[60] flex w-[min(380px,92vw)] flex-col border-l border-primary-light bg-primary-navy shadow-2xl transition-transform duration-200 ease-out lg:hidden', isMobileMenuOpen ? 'translate-x-0' : 'translate-x-full')} aria-hidden={!isMobileMenuOpen} role="dialog" aria-modal="true" aria-label="Main navigation">
        <div className="flex h-[76px] items-center justify-between border-b border-primary-light px-5">
          <div>
            <p className="app-eyebrow">SmartTagScan</p>
            <p className="mt-0.5 text-sm font-semibold text-text-primary">Workspace navigation</p>
          </div>
          <button type="button" onClick={() => setIsMobileMenuOpen(false)} className="flex h-11 w-11 items-center justify-center rounded-[10px] text-text-secondary hover:bg-primary-slate hover:text-text-primary" aria-label="Close main menu">
            <XMarkIcon className="h-6 w-6" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-4" aria-label="Mobile navigation">
          <p className="app-eyebrow px-3 pb-2 pt-1">Core workspace</p>
          <div className="space-y-1">{primaryItems.map((item) => navLink(item, true))}</div>
          <p className="app-eyebrow px-3 pb-2 pt-6">More tools</p>
          <div className="space-y-1">{moreItems.map((item) => navLink(item, true))}</div>
        </nav>
        {!session && (
          <div className="border-t border-primary-light p-4">
            <button type="button" onClick={() => { setIsMobileMenuOpen(false); signIn(); }} className="app-btn-primary w-full">
              <UserIcon className="h-4 w-4" /> Sign in
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
