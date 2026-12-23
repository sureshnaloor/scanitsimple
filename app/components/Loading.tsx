import { cn } from '@/lib/utils';
import EpcoraSpinner from './EpcoraSpinner';

interface LoadingProps {
  message?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  fullScreen?: boolean;
}

export default function Loading({
  message = 'Loading…',
  size = 'md',
  className = '',
  fullScreen = false,
}: LoadingProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-4 text-center',
        fullScreen && 'min-h-dvh w-full bg-primary-dark px-6',
        className
      )}
    >
      <EpcoraSpinner size={size} label={message} />
    </div>
  );
}
