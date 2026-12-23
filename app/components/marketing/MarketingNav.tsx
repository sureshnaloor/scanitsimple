'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Menu, X, Mail, ArrowRight, LogIn, ArrowUpRight } from 'lucide-react';
import { signIn, useSession } from 'next-auth/react';
import ThemeSwitcher from '@/app/components/ThemeSwitcher';
import { cn } from '@/lib/utils';
import { navLinks } from './marketing-data';

export function MarketingNav() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setMobileOpen(false);
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen]);

  return (
    <>
      <div className="hidden border-b border-white/10 bg-[#14232d] text-white/70 md:block">
        <div className="mx-auto flex h-9 max-w-[1440px] items-center justify-between px-6 text-[11px] lg:px-10">
          <p className="tracking-wide">EPCORA Stack <span className="mx-2 text-white/25">/</span> Asset intelligence for construction &amp; EPC</p>
          <a href="mailto:contact@epcora.com" className="flex items-center gap-2 transition-colors hover:text-white">
            <Mail size={12} className="text-gold" /> contact@epcora.com
          </a>
        </div>
      </div>

      <header className={cn('sticky top-0 z-50 border-b border-line bg-primary-navy/95 backdrop-blur-xl transition-shadow', scrolled && 'shadow-[0_12px_36px_-24px_rgba(15,23,42,0.35)]')}>
        <div className="mx-auto flex h-[76px] max-w-[1440px] items-center gap-6 px-5 lg:px-10">
          <Link href="/" className="group flex shrink-0 items-center gap-3" aria-label="SmartTagScan home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logos/scanitsimple.jpeg" alt="" className="h-11 w-auto max-w-[150px] object-contain" />
            <span className="hidden border-l border-line pl-3 sm:block">
              <span className="block font-display text-[19px] font-bold leading-none tracking-[-0.025em] text-text-primary">SmartTag<span className="text-epc-primary">Scan</span></span>
              <span className="mt-1 block text-[9px] font-semibold uppercase tracking-[0.18em] text-text-muted">by EPCORA Stack</span>
            </span>
          </Link>

          <nav className="ml-auto hidden items-center gap-0.5 xl:flex" aria-label="Marketing navigation">
            {navLinks.filter((link) => link.href !== '/dashboard').map((link) => {
              const isActive = link.href === '/' ? pathname === '/' : pathname === link.href;
              return (
                <Link key={link.href} href={link.href} className={cn('relative rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors hover:bg-primary-slate hover:text-text-primary', isActive ? 'text-accent-teal' : 'text-text-secondary')}>
                  {link.label}
                  {isActive && <span className="absolute inset-x-3 -bottom-[19px] h-0.5 bg-accent-teal" />}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-2 xl:ml-2">
            <ThemeSwitcher />
            <span className="hidden lg:inline-flex">
              <Link href="/dashboard" className="app-btn-secondary !min-h-10">
                Dashboard <ArrowUpRight size={14} />
              </Link>
            </span>
            {session ? (
              <span className="hidden sm:inline-flex">
                <Link href="/dashboard" className="app-btn-primary !min-h-10">Open workspace <ArrowRight size={14} /></Link>
              </span>
            ) : (
              <>
                <span className="hidden md:inline-flex">
                  <button type="button" onClick={() => signIn()} className="app-btn-secondary !min-h-10"><LogIn size={14} /> Sign in</button>
                </span>
                <span className="hidden sm:inline-flex">
                  <Link href="/auth/register" className="app-btn-primary !min-h-10">Get started <ArrowRight size={14} /></Link>
                </span>
              </>
            )}
            <button type="button" className="flex h-11 w-11 items-center justify-center rounded-[10px] text-text-primary transition-colors hover:bg-primary-slate xl:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation" aria-expanded={mobileOpen}>
              <Menu size={23} />
            </button>
          </div>
        </div>
      </header>

      <div className={cn('fixed inset-0 z-[60] bg-slate-950/45 backdrop-blur-[2px] transition-opacity xl:hidden', mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0')} onClick={() => setMobileOpen(false)} aria-hidden />
      <aside className={cn('fixed inset-y-0 right-0 z-[70] flex w-[min(390px,92vw)] flex-col border-l border-line bg-primary-navy shadow-2xl transition-transform duration-200 ease-out xl:hidden', mobileOpen ? 'translate-x-0' : 'translate-x-full')} role="dialog" aria-modal="true" aria-label="Site navigation" aria-hidden={!mobileOpen}>
        <div className="flex h-[76px] items-center justify-between border-b border-line px-5">
          <div><p className="app-eyebrow">SmartTagScan</p><p className="mt-1 text-sm font-semibold text-text-primary">Explore the platform</p></div>
          <button type="button" onClick={() => setMobileOpen(false)} className="flex h-11 w-11 items-center justify-center rounded-[10px] text-text-secondary hover:bg-primary-slate" aria-label="Close navigation"><X size={22} /></button>
        </div>
        <nav className="flex-1 overflow-y-auto p-4">
          {navLinks.map((link, index) => (
            <Link key={link.href} href={link.href} onClick={() => setMobileOpen(false)} className="flex min-h-12 items-center justify-between rounded-[10px] px-3.5 text-[15px] font-medium text-text-secondary transition-colors hover:bg-primary-slate hover:text-accent-teal">
              {link.label}<span className="text-xs text-text-muted">0{index + 1}</span>
            </Link>
          ))}
        </nav>
        <div className="grid gap-2 border-t border-line p-5">
          {!session && <button type="button" onClick={() => { setMobileOpen(false); signIn(); }} className="app-btn-secondary w-full"><LogIn size={15} /> Sign in</button>}
          <Link href={session ? '/dashboard' : '/auth/register'} onClick={() => setMobileOpen(false)} className="app-btn-primary w-full">{session ? 'Open workspace' : 'Get started free'} <ArrowRight size={15} /></Link>
        </div>
      </aside>
    </>
  );
}
