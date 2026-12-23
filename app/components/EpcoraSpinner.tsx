import { cn } from '@/lib/utils';

interface EpcoraSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  label?: string;
}

const sizeClasses = {
  sm: 'h-5 w-5',
  md: 'h-9 w-9',
  lg: 'h-14 w-14',
};

export default function EpcoraSpinner({ size = 'md', className, label }: EpcoraSpinnerProps) {
  return (
    <span
      className={cn('relative inline-flex shrink-0', sizeClasses[size], className)}
      role={label ? 'status' : undefined}
      aria-live={label ? 'polite' : undefined}
      aria-hidden={label ? undefined : true}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/others/epcora-mark.svg"
        alt=""
        className="epcora-logo-spin h-full w-full object-contain dark:hidden"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/others/epcora-mark-dark.svg"
        alt=""
        className="epcora-logo-spin hidden h-full w-full object-contain dark:block"
      />
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}
