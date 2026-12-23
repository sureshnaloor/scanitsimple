'use client';

import { useAppTheme } from '@/app/contexts/ThemeContext';
import { fap } from '@/lib/fixedAssetPageDesign';

export function useThemeSurfaces() {
  const { theme } = useAppTheme();
  const isLight = theme === 'light';

  return {
    isLight,
    card: fap.card,
    cardPadding: fap.cardPadding,
    listItem: fap.listItem,
    input: fap.input,
    searchInput: fap.searchInput,
    searchField: fap.searchField,
    searchFieldInput: fap.searchFieldInput,
    select: fap.select,
    pageTitle: `text-2xl font-bold ${fap.textPrimary}`,
    heroTitle: fap.title,
    heroSubtitle: fap.subtitle,
    sectionTitle: `${fap.sectionTitle} mb-3`,
    textPrimary: fap.textPrimary,
    textSecondary: fap.textSecondary,
    textMuted: fap.textMuted,
    errorBox: fap.errorBox,
    tableWrap: fap.tableWrap,
    tableSummaryBorder: 'border-primary-light',
    btnPrimary: fap.btnPrimary,
    btnSecondary: fap.btnSecondary,
    link: fap.link,
    spinner: fap.spinner,
    label: fap.fieldLabel,
  };
}
