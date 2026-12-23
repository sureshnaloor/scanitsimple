import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-auto w-full border-t border-primary-light bg-primary-navy">
      <div className="flex w-full flex-col gap-5 px-4 py-5 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center lg:px-6">
        <div className="flex shrink-0 items-center md:justify-self-start">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/logos/scanitsimple.jpeg"
            alt="ScanItSimple"
            className="h-11 w-auto max-w-[190px] object-contain"
          />
        </div>

        <div className="text-xs md:text-center">
          <p className="font-medium text-text-secondary">
            © {new Date().getFullYear()} ScanItSimple. All rights reserved.
          </p>
          <p className="mt-1 text-[11px] text-text-muted">Made with precision.</p>
        </div>

        <nav aria-label="Footer navigation" className="flex w-fit items-center gap-1 rounded-xl border border-primary-light bg-primary-slate/60 p-1 md:justify-self-end">
          <Link href="/privacy" className="inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-medium text-text-secondary transition-colors hover:bg-primary-navy hover:text-accent-teal">
            Privacy
          </Link>
          <Link href="/terms" className="inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-medium text-text-secondary transition-colors hover:bg-primary-navy hover:text-accent-teal">
            Terms
          </Link>
          <Link href="/contact" className="inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-medium text-text-secondary transition-colors hover:bg-primary-navy hover:text-accent-teal">
            Contact
          </Link>
        </nav>
      </div>
    </footer>
  );
}
