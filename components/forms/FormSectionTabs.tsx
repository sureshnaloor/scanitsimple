'use client';

import type { CustomSectionsMap, FormCustomSectionDef } from '@/lib/form-custom-elements';

interface FormSectionTabsProps {
  mainLabel: string;
  sections: FormCustomSectionDef[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  sectionValues: CustomSectionsMap;
  className?: string;
}

/**
 * Top section tab strip shown alongside a form's main section whenever
 * the admin has created one or more separate custom sections for that entity.
 */
export function FormSectionTabs({
  mainLabel,
  sections,
  activeTab,
  onTabChange,
  sectionValues,
  className = '',
}: FormSectionTabsProps) {
  const activeSections = sections.filter((s) => s.active);
  if (activeSections.length === 0) return null;

  return (
    <div
      role="tablist"
      aria-label="Form sections"
      className={`app-surface flex flex-wrap gap-1 rounded-xl p-1.5 ${className}`}
    >
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'main'}
        onClick={() => onTabChange('main')}
        className={`min-h-9 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
          activeTab === 'main'
            ? 'bg-primary-slate text-text-primary shadow-sm'
            : 'text-text-secondary hover:text-text-primary'
        }`}
      >
        {mainLabel}
      </button>

      {activeSections.map((sec) => {
        const isSelected = activeTab === sec.sectionKey;
        const val = sectionValues[sec.sectionKey];
        const count = Array.isArray(val) ? val.length : 0;
        return (
          <button
            key={sec._id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onTabChange(sec.sectionKey)}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
              isSelected
                ? 'bg-primary-slate text-text-primary shadow-sm'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <span>{sec.label}</span>
            {sec.mode === 'repeatable' && count > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-teal/15 px-1 text-[10px] font-bold text-accent-teal">
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
