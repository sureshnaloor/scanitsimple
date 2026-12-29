import type { ComponentType, ReactNode, SVGProps } from 'react';

type PageHeaderIcon = ComponentType<SVGProps<SVGSVGElement> & { className?: string }>;

type PageHeaderProps = {
  eyebrow: string;
  title: string;
  description: string;
  icon: PageHeaderIcon;
  actions?: ReactNode;
  meta?: ReactNode;
};

export default function PageHeader({
  eyebrow,
  title,
  description,
  icon: Icon,
  actions,
  meta,
}: PageHeaderProps) {
  return (
    <header className="mb-8 flex flex-col gap-6 border-b border-primary-light pb-7 lg:flex-row lg:items-end lg:justify-between">
      <div className="flex min-w-0 items-start gap-4">
        <span className="app-icon-box mt-1" aria-hidden>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="app-eyebrow mb-2">{eyebrow}</p>
          <h1 className="app-page-title workspace-page-heading">{title}</h1>
          <p className="app-page-subtitle">{description}</p>
          {meta && <div className="mt-4 flex flex-wrap items-center gap-2">{meta}</div>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
