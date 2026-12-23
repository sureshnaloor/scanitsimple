import Link from 'next/link';
import { ArrowUpRight, Mail } from 'lucide-react';

const columns = [
  {
    title: 'Platform',
    links: [
      { label: 'How it works', href: '/#how-it-works' },
      { label: 'Feature deep-dive', href: '/#features' },
      { label: 'Live showcase', href: '/#showcase' },
      { label: 'Interactive QR demo', href: '/#demo' },
      { label: 'Pricing & plans', href: '/#pricing' },
    ],
  },
  {
    title: 'EPCORA suite',
    links: [
      { label: 'SmartTagScan', href: '/' },
      { label: 'SmartProject', href: '/features' },
      { label: 'SmartProcureSimple', href: '/features' },
      { label: 'SmartExpediteSimple', href: '/features' },
      { label: 'SmartWave', href: '/features' },
      { label: 'SmartClass', href: '/features' },
    ],
  },
  {
    title: 'Workspace',
    links: [
      { label: 'Operations dashboard', href: '/dashboard' },
      { label: 'Features overview', href: '/features' },
      { label: 'Pricing', href: '/pricing' },
      { label: 'Contact & demo', href: '/contact' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Privacy policy', href: '/privacy' },
      { label: 'Terms of service', href: '/terms' },
      { label: 'Security & compliance', href: '/privacy' },
    ],
  },
];

export function MarketingFooter() {
  return (
    <footer className="bg-[#14232d] pb-8 pt-16 text-white/65">
      <div className="mx-auto max-w-[1440px] px-6 lg:px-10">
        <div className="grid gap-12 border-b border-white/10 pb-14 lg:grid-cols-[1.35fr_2.65fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/logos/scanitsimple.jpeg" alt="ScanItSimple" className="h-12 w-auto max-w-[160px] object-contain" />
              <span className="border-l border-white/15 pl-3 font-display text-xl font-bold text-white">SmartTag<span className="text-[#8ee7e0]">Scan</span></span>
            </Link>
            <p className="mt-5 max-w-sm text-sm leading-7">Every asset. One scan. Total control. Secure asset intelligence built around real construction and EPC field workflows.</p>
            <a href="mailto:contact@epcora.com" className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-white transition-colors hover:text-[#8ee7e0]"><Mail size={15} className="text-gold" /> contact@epcora.com</a>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {columns.map((column) => (
              <div key={column.title}>
                <h3 className="mb-5 text-[11px] font-bold uppercase tracking-[0.16em] text-white">{column.title}</h3>
                <ul className="space-y-3">
                  {column.links.map((link) => (
                    <li key={link.label}><Link href={link.href} className="text-[13px] transition-colors hover:text-white">{link.label}</Link></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-5 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-lg font-bold tracking-[0.18em] text-gold">EPCORA</p>
            <p className="mt-1 text-[9px] font-semibold uppercase tracking-[0.22em] text-white/40">Engineer · Procure · Construct</p>
          </div>
          <Link href="/contact" className="inline-flex items-center gap-2 text-sm font-semibold text-white transition-colors hover:text-[#8ee7e0]">Bring clarity to your asset operation <ArrowUpRight size={16} /></Link>
        </div>
        <div className="flex flex-col justify-between gap-2 border-t border-white/10 pt-6 text-[11px] text-white/40 sm:flex-row">
          <span>© {new Date().getFullYear()} EPCORA Stack · SmartTagScan. All rights reserved.</span>
          <span>Digital transformation for construction &amp; EPC</span>
        </div>
      </div>
    </footer>
  );
}
