import Link from 'next/link';
import { Camera, Plus, FileText, Calendar, ArrowUpRight } from 'lucide-react';

const actions = [
  { icon: Camera, label: 'Scan QR', description: 'Find an asset in the field', href: '/search' },
  { icon: Plus, label: 'Add asset', description: 'Create a register entry', href: '/mme' },
  { icon: FileText, label: 'Generate report', description: 'Review active calibrations', href: '/reports/active-calibrations' },
  { icon: Calendar, label: 'Maintenance', description: 'Check upcoming expiries', href: '/reports/expired-calibrations' },
];

export function QuickActions() {
  return (
    <section className="glass-card p-5 md:p-6" aria-labelledby="quick-actions-title">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div><p className="app-eyebrow mb-1.5">Quick actions</p><h3 id="quick-actions-title" className="text-lg font-semibold tracking-[-0.02em] text-text-primary">Move work forward</h3></div>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map(({ icon: Icon, label, description, href }) => (
          <Link key={label} href={href} className="group flex min-h-[76px] items-center gap-3 rounded-xl border border-transparent px-3 py-3 transition-colors hover:border-primary-light hover:bg-primary-slate">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-accent-teal/10 text-accent-teal"><Icon className="h-[18px] w-[18px]" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-text-primary">{label}</span><span className="mt-0.5 block text-[11px] text-text-muted">{description}</span></span>
            <ArrowUpRight className="h-4 w-4 text-text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent-teal" />
          </Link>
        ))}
      </div>
    </section>
  );
}
