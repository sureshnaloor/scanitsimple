'use client';

import { Box, Users, Wrench, AlertTriangle, type LucideIcon } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { CountUp } from '@/app/components/effects/count-up';
import type { DashboardOverviewResponse } from '@/types/dashboard';
import EpcoraSpinner from '@/app/components/EpcoraSpinner';

interface DashboardStatGridProps {
  overview: DashboardOverviewResponse | null;
  loading: boolean;
}

const statConfig: {
  key: string;
  label: string;
  icon: LucideIcon;
  trend: 'up' | 'down';
  getValue: (overview: DashboardOverviewResponse) => string;
  getSub: (overview: DashboardOverviewResponse) => string;
  getNumericValue: (overview: DashboardOverviewResponse) => number;
}[] = [
  { key: 'total', label: 'Total assets', icon: Box, trend: 'up', getValue: (o) => o.summary.totalAssets.toLocaleString(), getSub: (o) => `${o.summary.assetsAddedThisMonth} added this month · ${o.summary.mmeCount} MME / ${o.summary.fixedAssetCount} fixed`, getNumericValue: (o) => o.summary.totalAssets },
  { key: 'custody', label: 'In custody', icon: Users, trend: 'up', getValue: (o) => o.summary.assetsInCustody.toLocaleString(), getSub: (o) => `${o.summary.custodyPercent}% of registered assets have active custody`, getNumericValue: (o) => o.summary.assetsInCustody },
  { key: 'due', label: 'Calibrations due', icon: Wrench, trend: 'down', getValue: (o) => String(o.summary.calibrationsDueSoon), getSub: () => 'Certificates expiring within 30 days', getNumericValue: (o) => o.summary.calibrationsDueSoon },
  { key: 'expired', label: 'Expired calibrations', icon: AlertTriangle, trend: 'down', getValue: (o) => String(o.summary.expiredCalibrations), getSub: () => 'Assets with past certificate end dates', getNumericValue: (o) => o.summary.expiredCalibrations },
];

function Sparkline({ trend }: { trend: 'up' | 'down' }) {
  const points = trend === 'up' ? '0,20 10,18 20,15 30,16 40,12 50,10 60,8' : '0,8 10,10 20,12 30,11 40,15 50,17 60,20';
  return (
    <svg width="56" height="24" viewBox="0 0 60 24" className="text-text-muted opacity-50" aria-hidden>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function DashboardStatGrid({ overview, loading }: DashboardStatGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {statConfig.map(({ key, label, icon: Icon, trend, getSub, getNumericValue }) => {
        const isRisk = key === 'expired';
        const isDue = key === 'due';
        return (
          <article key={key} className="glass-card workspace-stat-card group h-full p-5 transition-[border-color,box-shadow] duration-200 hover:border-accent-teal/35 hover:shadow-[var(--card-shadow-hover)]">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className={`flex h-9 w-9 items-center justify-center rounded-[10px] ${isRisk ? 'bg-red-500/10 text-error' : isDue ? 'bg-amber-500/10 text-warning' : 'bg-accent-teal/10 text-accent-teal'}`}><Icon className="h-[18px] w-[18px]" /></span>
                <h3 className="text-xs font-semibold text-text-secondary">{label}</h3>
              </div>
              {!loading && overview && <Sparkline trend={trend} />}
            </div>
            {loading ? <Skeleton className="mb-2 h-10 w-24" /> : (
              <div className={`text-4xl font-bold tabular-nums tracking-[-0.04em] ${isRisk ? 'text-error' : isDue ? 'text-warning' : 'text-text-primary'}`}>
                {overview ? <CountUp end={getNumericValue(overview)} delay={0.1} /> : '—'}
              </div>
            )}
            <p className="mt-3 text-xs leading-5 text-text-secondary">{loading ? <EpcoraSpinner size="sm" label={`Loading ${label.toLowerCase()}…`} /> : overview ? getSub(overview) : '—'}</p>
            {key === 'total' && !loading && overview && <div className="mt-4 flex items-center gap-2 border-t border-primary-light pt-3"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /><span className="text-[11px] font-medium text-text-muted">Live register data</span></div>}
          </article>
        );
      })}
    </div>
  );
}
