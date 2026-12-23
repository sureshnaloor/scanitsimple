'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, ArrowRight, RefreshCw } from 'lucide-react';

interface DashboardHeroProps {
  onRefresh?: () => void;
  loading?: boolean;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardHero({ onRefresh, loading }: DashboardHeroProps) {
  const [time, setTime] = useState('');
  const [greeting, setGreeting] = useState(getGreeting());

  useEffect(() => {
    const update = () => {
      setTime(new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }));
      setGreeting(getGreeting());
    };
    update();
    const interval = setInterval(update, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <section className="app-surface relative overflow-hidden px-6 py-7 md:px-8 md:py-8">
      <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/3 opacity-60 lg:block" aria-hidden>
        <div className="grid-pattern absolute inset-0 [mask-image:linear-gradient(to_left,black,transparent)]" />
      </div>
      <div className="relative flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-3xl">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <span className="app-badge border-accent-teal/25 bg-accent-teal/10 text-accent-teal"><Activity className="h-3 w-3" /> Live operations</span>
            <span className="font-mono text-xs text-text-muted">{time || '—'}</span>
          </div>
          <h2 className="font-display text-3xl font-bold tracking-[-0.035em] text-text-primary md:text-4xl">{greeting}. Here’s your asset picture.</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-text-secondary md:text-base">Live counts, custody coverage, calibration risk, and recent activity across your operation—without the noise.</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button type="button" onClick={onRefresh} disabled={loading} className="app-btn-secondary">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh data
          </button>
          <Link href="/search" className="app-btn-primary">Scan QR <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </div>
    </section>
  );
}
