import Link from "next/link";

export default function Footer() {
  return (
    <footer className="workspace-footer mt-auto w-full">
      <div className="flex w-full flex-col gap-5 px-4 py-6 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center lg:px-8">
        <div className="flex shrink-0 items-center gap-3 md:justify-self-start">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/logos/scanitsimple.jpeg"
            alt="ScanItSimple"
            className="h-11 w-auto max-w-[160px] object-contain"
          />
          <span className="hidden border-l border-white/15 pl-3 font-display text-lg font-bold text-white sm:inline">
            SmartTag<span className="text-[#8ee7e0]">Scan</span>
          </span>
        </div>

        <div className="text-xs md:text-center">
          <p className="font-display text-sm font-bold tracking-[0.18em] text-gold">EPCORA</p>
          <p className="mt-1 font-medium text-white/70">
            © {new Date().getFullYear()} EPCORA Stack · SmartTagScan. All rights reserved.
          </p>
          <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-white/40">Engineer · Procure · Construct</p>
        </div>

        <nav aria-label="Footer navigation" className="flex w-fit items-center gap-1 md:justify-self-end">
          <Link href="/privacy" className="inline-flex min-h-9 items-center px-3 text-xs font-medium text-white/65 transition-colors hover:text-[#8ee7e0]">
            Privacy
          </Link>
          <Link href="/terms" className="inline-flex min-h-9 items-center px-3 text-xs font-medium text-white/65 transition-colors hover:text-[#8ee7e0]">
            Terms
          </Link>
          <Link href="/contact" className="inline-flex min-h-9 items-center px-3 text-xs font-medium text-white/65 transition-colors hover:text-[#8ee7e0]">
            Contact
          </Link>
        </nav>
      </div>
    </footer>
  );
}
