/** Shared visual tokens for fixed asset, unified asset, and master-data screens. */

export const fap = {
  page: 'app-page',
  listContainer: 'app-page-container',
  detailContainer: 'mx-auto w-full max-w-[1280px] px-4 py-8 md:px-8 md:py-10',
  title: 'app-page-title',
  subtitle: 'app-page-subtitle',
  sectionTitle: 'text-lg font-semibold tracking-[-0.015em] text-text-primary',
  sectionDesc: 'mt-1 text-sm leading-relaxed text-text-secondary',
  card: 'app-surface',
  cardPadding: 'p-5 md:p-6',
  surface: 'rounded-xl bg-primary-slate',
  surfaceBorder: 'rounded-xl border border-primary-light bg-primary-slate',
  input: 'app-control w-full px-3.5 py-2.5 text-sm placeholder:text-text-muted',
  searchInput: 'app-control w-full py-3 pl-11 pr-4 text-sm placeholder:text-text-muted',
  searchField: 'app-control flex w-full items-center gap-3 px-3.5 py-2.5',
  searchFieldInput: 'min-w-0 flex-1 border-0 bg-transparent text-sm text-text-primary placeholder:text-text-muted outline-none ring-0 focus:ring-0',
  select: 'app-control w-full px-3.5 py-2.5 text-sm',
  label: 'mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted',
  fieldLabel: 'mb-1.5 block text-xs font-medium text-text-secondary',
  btnPrimary: 'app-btn-primary',
  btnSecondary: 'app-btn-secondary',
  btnDanger: 'app-btn-danger !min-h-8 px-3 py-1.5 text-xs',
  link: 'font-mono text-sm font-semibold text-accent-teal underline-offset-4 hover:underline hover:text-golddeep',
  breadcrumbLink: 'text-sm text-text-muted transition-colors hover:text-accent-teal',
  breadcrumbCurrent: 'text-sm font-semibold text-text-primary',
  spinner: 'h-10 w-10 animate-spin rounded-full border-2 border-accent-teal border-t-transparent',
  tableWrap: 'app-surface overflow-hidden',
  modalOverlay: 'fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[3px]',
  modal: 'app-surface max-h-[90vh] w-full overflow-y-auto p-6 shadow-2xl',
  errorBox: 'rounded-xl border border-red-300 bg-red-50 p-5 text-red-700 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-300',
  idBadge: 'app-badge border-accent-teal/25 bg-accent-teal/10 font-mono text-accent-teal',
  iconBox: 'app-icon-box !h-40 !w-40 !rounded-2xl',
  sidebarSticky: 'lg:sticky lg:top-24 lg:self-start',
  textPrimary: 'text-text-primary',
  textSecondary: 'text-text-secondary',
  textMuted: 'text-text-muted',
  masterContainer: 'mx-auto max-w-5xl space-y-6',
  listItem: 'flex items-center justify-between rounded-xl border border-primary-light bg-primary-slate p-3.5',
  tableHead: 'bg-primary-slate text-text-secondary',
  tableRow: 'border-primary-light text-text-primary',
} as const;

export function statusBadgeClass(status: string): string {
  const s = (status || '').toLowerCase();
  const base = 'app-badge';
  if (s.includes('active')) {
    return `${base} border-emerald-600/25 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300`;
  }
  if (s.includes('maintenance') || s.includes('repair')) {
    return `${base} border-amber-600/25 bg-amber-500/10 text-amber-700 dark:text-amber-300`;
  }
  if (s.includes('dispose') || s.includes('inactive')) {
    return `${base} border-red-600/25 bg-red-500/10 text-red-700 dark:text-red-300`;
  }
  return base;
}

export function formatCurrency(value: number | null | undefined, currency = 'SAR'): string {
  if ((value as unknown) === '***') return '***';
  if (value === null || value === undefined || Number.isNaN(value) || typeof value !== 'number') return '—';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value);
}
