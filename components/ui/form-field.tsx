import * as React from 'react';
import { cn } from '@/lib/utils';

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}

export function FormField({
  label,
  htmlFor,
  required = false,
  hint,
  error,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn('app-form-field', className)}>
      <label htmlFor={htmlFor} className="app-form-label">
        <span>{label}</span>
        {required && (
          <>
            <span className="app-form-required" aria-hidden="true">
              *
            </span>
            <span className="sr-only"> (required)</span>
          </>
        )}
      </label>
      {children}
      {hint && !error && <p className="app-form-hint">{hint}</p>}
      {error && (
        <p role="alert" className="app-form-error">
          {error}
        </p>
      )}
    </div>
  );
}
