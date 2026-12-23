'use client';

import { useAppTheme } from '@/app/contexts/ThemeContext';

export type SidebarStyleSet = {
  sidebarBg: string;
  sidebarBorder: string;
  sectionTitle: string;
  sectionDivider: string;
  linkText: string;
  linkHover: string;
  linkActive: string;
  groupLabel: string;
  emptyText: string;
  footerBg: string;
  footerLabel: string;
  footerValue: string;
  footerValueSecondary: string;
  drawerBg: string;
  drawerOverlay: string;
};

export function useSidebarStyles(): SidebarStyleSet {
  const { theme } = useAppTheme();
  const isLight = theme === 'light';

  return {
    sidebarBg: 'bg-primary-navy',
    sidebarBorder: 'border-r border-primary-light',
    sectionTitle: 'text-text-primary',
    sectionDivider: 'border-primary-light',
    linkText: 'text-text-secondary hover:text-text-primary',
    linkHover: 'hover:bg-primary-slate',
    linkActive: 'bg-accent-teal/10 text-accent-teal font-semibold shadow-[inset_2px_0_0_var(--action-primary)]',
    groupLabel: 'text-text-muted',
    emptyText: 'text-text-muted',
    footerBg: 'bg-primary-slate/45 border-t border-primary-light',
    footerLabel: 'text-text-muted',
    footerValue: 'text-text-primary',
    footerValueSecondary: 'text-text-muted',
    drawerBg: 'bg-primary-navy border-r border-primary-light shadow-2xl',
    drawerOverlay: isLight ? 'bg-slate-950/35 backdrop-blur-[2px]' : 'bg-black/55 backdrop-blur-[2px]',
  };
}
