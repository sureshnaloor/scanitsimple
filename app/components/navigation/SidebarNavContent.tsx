'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  subLinksMap,
  sectionLabels,
  isPathActive,
  type NavigationSection,
} from '@/lib/navigation-config';
import type { SidebarStyleSet } from './sidebar-styles';

type Props = {
  activeSection: NavigationSection;
  styles: SidebarStyleSet;
  onLinkClick?: () => void;
  className?: string;
};

export default function SidebarNavContent({
  activeSection,
  styles,
  onLinkClick,
  className,
}: Props) {
  const pathname = usePathname();
  const subLinks = subLinksMap[activeSection] || [];

  if (subLinks.length === 0) return null;

  return (
    <nav className={cn('px-2', className)}>
      <div className={cn('mx-2 mb-3 pb-2 border-b', styles.sectionDivider)}>
        <h2
          className={cn(
            'text-[10px] font-bold uppercase tracking-[0.18em]',
            styles.sectionTitle
          )}
        >
          {sectionLabels[activeSection]}
        </h2>
      </div>

      <ul className="space-y-0.5">
        {subLinks.map((link) => {
          if (link.isGroupLabel) {
            return (
              <li key={link.name}>
                <div
                  className={cn(
                    'px-3 pb-1 pt-5 text-[10px] font-bold uppercase tracking-[0.16em]',
                    styles.groupLabel
                  )}
                >
                  {link.name}
                </div>
              </li>
            );
          }

          const isActive = isPathActive(pathname ?? '', link.href);
          const Icon = link.icon;

          return (
            <li key={link.name}>
              <Link
                href={link.href}
                onClick={onLinkClick}
                className={cn(
                  'group flex min-h-11 items-center gap-3 rounded-[10px] px-3 py-2.5 text-[13px] font-medium leading-snug transition-colors duration-150 border border-transparent',
                  styles.linkText,
                  !isActive && styles.linkHover,
                  isActive && styles.linkActive
                )}
              >
                {Icon && (
                  <span
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-slate transition-colors duration-150 group-hover:bg-accent-teal/10',
                      isActive && 'bg-accent-teal/10'
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4',
                        isActive ? 'text-accent-teal' : 'text-text-muted group-hover:text-accent-teal'
                      )}
                    />
                  </span>
                )}
                <span className="leading-tight">{link.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
