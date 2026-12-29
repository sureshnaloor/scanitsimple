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
    <section className="workspace-hero relative overflow-hidden px-6 py-8 md:px-8 md:py-10">
      <div className="relative z-10 flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-3xl">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-[0.2em] text-[#074e84]"><Activity className="h-3 w-3" /> Live operations</span>
            <span className="font-mono text-xs text-[#05052d]/70">{time || '—'}</span>
          </div>
          <h2 className="border-l-4 border-[#074e84] pl-4 font-display text-3xl font-bold tracking-[-0.035em] text-[#074e84] md:text-4xl">{greeting}. Here’s your asset picture.</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#05052d]/80 md:text-base">Live counts, custody coverage, calibration risk, and recent activity across your operation—without the noise.</p>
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
