'use client';

import { useId } from 'react';
import { FormField } from '@/components/ui/form-field';
import type {
  CustomFieldsMap,
  CustomFieldValue,
  FormCustomElementDef,
} from '@/lib/form-custom-elements';

interface DynamicFormElementsProps {
  elements: FormCustomElementDef[];
  values: CustomFieldsMap;
  onChange: (next: CustomFieldsMap) => void;
  /** Enforce mandatory markers & prompts (true on Create, false on Edit). */
  enforceRequired: boolean;
  fieldErrors?: Record<string, string>;
  title?: string;
  /** When true, renders only the 2-column grid without an outer card wrapper. */
  bare?: boolean;
  className?: string;
}

export function DynamicFormElements({
  elements,
  values,
  onChange,
  enforceRequired,
  fieldErrors = {},
  title = 'Additional Fields',
  bare = false,
  className = '',
}: DynamicFormElementsProps) {
  const idPrefix = useId();
  const activeElements = elements.filter((el) => el.active);

  if (activeElements.length === 0) return null;

  const setField = (key: string, val: CustomFieldValue) => {
    onChange({ ...values, [key]: val });
  };

  const grid = (
    <div className={`grid grid-cols-1 gap-4 md:grid-cols-2 ${bare ? className : ''}`}>
        {activeElements.map((el) => {
          const inputId = `${idPrefix}-${el.key}`;
          const isRequired = enforceRequired && Boolean(el.validation?.required);
          const err = fieldErrors[el.key];
          const rawVal = values[el.key];

          if (el.type === 'toggle') {
            const checked =
              typeof rawVal === 'boolean'
                ? rawVal
                : rawVal === 'true'
                  ? true
                  : rawVal === 'false'
                    ? false
                    : Boolean(el.defaultToggleValue);
            const onLabel = el.toggleOnLabel || 'Yes';
            const offLabel = el.toggleOffLabel || 'No';

            return (
              <FormField
                key={el._id}
                label={el.label}
                htmlFor={inputId}
                required={isRequired}
                error={err}
              >
                <div className="app-control flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <span
                    className={`text-sm font-medium ${
                      checked
                        ? 'text-text-primary'
                        : isRequired
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-text-secondary'
                    }`}
                  >
                    {checked ? onLabel : offLabel}
                  </span>
                  <button
                    id={inputId}
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={el.label}
                    onClick={() => setField(el.key, !checked)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                      checked
                        ? 'border-accent-teal/40 bg-accent-teal'
                        : 'border-primary-light bg-primary-slate'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                        checked ? 'translate-x-5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </FormField>
            );
          }

          if (el.type === 'radio') {
            const currentVal = rawVal === undefined ? '' : String(rawVal);
            return (
              <fieldset key={el._id} className="app-form-field">
                <legend className="app-form-label">
                  <span>{el.label}</span>
                  {isRequired && (
                    <>
                      <span className="app-form-required" aria-hidden="true">
                        *
                      </span>
                      <span className="sr-only"> (required)</span>
                    </>
                  )}
                </legend>
                <div
                  className={`app-control flex flex-wrap gap-3 px-3.5 py-2.5 ${
                    isRequired && !currentVal ? 'border-red-500/50' : ''
                  }`}
                >
                  {el.options.map((opt, index) => {
                    const optId = `${inputId}-opt-${index}`;
                    return (
                      <label
                        key={opt}
                        htmlFor={optId}
                        className="inline-flex cursor-pointer items-center gap-2 text-sm text-text-primary"
                      >
                        <input
                          id={optId}
                          type="radio"
                          name={inputId}
                          value={opt}
                          checked={currentVal === opt}
                          required={isRequired}
                          onChange={() => setField(el.key, opt)}
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
                {isRequired && !currentVal && !err && (
                  <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                    Required — please choose an option
                  </p>
                )}
                {err && (
                  <p role="alert" className="app-form-error">
                    {err}
                  </p>
                )}
              </fieldset>
            );
          }

          if (el.type === 'select') {
            const currentVal = rawVal === undefined ? '' : String(rawVal);
            const promptText =
              el.placeholder ||
              (isRequired
                ? `Required — select ${el.label.toLowerCase()}...`
                : `Select ${el.label.toLowerCase()}...`);
            return (
              <FormField
                key={el._id}
                label={el.label}
                htmlFor={inputId}
                required={isRequired}
                error={err}
              >
                <select
                  id={inputId}
                  value={currentVal}
                  required={isRequired}
                  data-required={isRequired ? 'true' : undefined}
                  data-empty={!currentVal ? 'true' : undefined}
                  onChange={(e) => setField(el.key, e.target.value)}
                  className="app-control w-full px-3.5 py-2 text-sm"
                >
                  <option value="">{promptText}</option>
                  {el.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </FormField>
            );
          }

          if (el.type === 'textarea') {
            const currentVal = rawVal === undefined ? '' : String(rawVal);
            const placeholderText =
              el.placeholder ||
              (isRequired
                ? `Required — enter ${el.label.toLowerCase()}`
                : `Enter ${el.label.toLowerCase()}...`);
            return (
              <FormField
                key={el._id}
                label={el.label}
                htmlFor={inputId}
                required={isRequired}
                error={err}
                className="md:col-span-2"
              >
                <textarea
                  id={inputId}
                  rows={3}
                  value={currentVal}
                  required={isRequired}
                  minLength={el.validation?.minLength ?? undefined}
                  maxLength={el.validation?.maxLength ?? undefined}
                  placeholder={placeholderText}
                  onChange={(e) => setField(el.key, e.target.value)}
                  className="app-control w-full px-3.5 py-2 text-sm"
                />
              </FormField>
            );
          }

          if (el.type === 'date') {
            const currentVal = rawVal === undefined ? '' : String(rawVal);
            return (
              <FormField
                key={el._id}
                label={el.label}
                htmlFor={inputId}
                required={isRequired}
                error={err}
              >
                <input
                  id={inputId}
                  type="date"
                  value={currentVal}
                  required={isRequired}
                  data-required={isRequired ? 'true' : undefined}
                  data-empty={!currentVal ? 'true' : undefined}
                  onChange={(e) => setField(el.key, e.target.value)}
                  className="app-control w-full px-3.5 py-2 text-sm"
                />
              </FormField>
            );
          }

          if (el.type === 'number') {
            const currentVal = rawVal === undefined ? '' : String(rawVal);
            const placeholderText =
              el.placeholder ||
              (isRequired
                ? `Required — enter ${el.label.toLowerCase()}`
                : `Enter ${el.label.toLowerCase()}`);
            return (
              <FormField
                key={el._id}
                label={el.label}
                htmlFor={inputId}
                required={isRequired}
                error={err}
              >
                <input
                  id={inputId}
                  type="number"
                  step="any"
                  value={currentVal}
                  required={isRequired}
                  min={el.validation?.min ?? undefined}
                  max={el.validation?.max ?? undefined}
                  placeholder={placeholderText}
                  onChange={(e) => setField(el.key, e.target.value)}
                  className="app-control w-full px-3.5 py-2 text-sm"
                />
              </FormField>
            );
          }

          // text | email | tel
          const currentVal = rawVal === undefined ? '' : String(rawVal);
          const placeholderText =
            el.placeholder ||
            (isRequired
              ? `Required — enter ${el.label.toLowerCase()}`
              : `Enter ${el.label.toLowerCase()}`);
          return (
            <FormField
              key={el._id}
              label={el.label}
              htmlFor={inputId}
              required={isRequired}
              error={err}
            >
              <input
                id={inputId}
                type={el.type}
                value={currentVal}
                required={isRequired}
                minLength={el.validation?.minLength ?? undefined}
                maxLength={el.validation?.maxLength ?? undefined}
                pattern={el.validation?.pattern || undefined}
                placeholder={placeholderText}
                autoCorrect={el.type === 'email' ? 'off' : undefined}
                autoCapitalize={el.type === 'email' ? 'none' : undefined}
                spellCheck={el.type === 'email' ? false : undefined}
                onChange={(e) => setField(el.key, e.target.value)}
                className="app-control w-full px-3.5 py-2 text-sm"
              />
            </FormField>
          );
        })}
      </div>
  );

  if (bare) return grid;

  return (
    <div
      className={`rounded-2xl border border-primary-light bg-primary-slate/35 p-4 md:p-5 ${className}`}
    >
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
        <p className="mt-0.5 text-xs text-text-muted">
          Admin-defined form elements for this record.
        </p>
      </div>
      {grid}
    </div>
  );
}
