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
    sidebarBg: 'workspace-sidebar',
    sidebarBorder: 'border-r border-white/10',
    sectionTitle: 'workspace-sidebar-title text-[#fcbc45]',
    sectionDivider: 'border-white/10',
    linkText: 'text-white/70 hover:text-white',
    linkHover: 'hover:bg-white/5',
    linkActive: 'bg-white/10 text-[#fcbc45] font-semibold shadow-[inset_3px_0_0_#fcbc45]',
    groupLabel: 'text-white/40',
    emptyText: 'text-white/45',
    footerBg: 'bg-black/20 border-t border-white/10',
    footerLabel: 'text-white/40',
    footerValue: 'text-white',
    footerValueSecondary: 'text-white/45',
    drawerBg: 'workspace-drawer workspace-sidebar border-r border-white/10 shadow-2xl',
    drawerOverlay: isLight ? 'bg-[#05052d]/45 backdrop-blur-[2px]' : 'bg-black/55 backdrop-blur-[2px]',
  };
}
