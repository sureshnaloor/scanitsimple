'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Lock, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  CONFIGURABLE_FORMS,
  getFormDefinition,
  getLockedRequiredFieldKeys,
  normalizeRequiredFieldKeys,
  type ConfigurableFieldDef,
  type ConfigurableFormKey,
} from '@/lib/form-field-rules';
import { notifyFormFieldRulesUpdated } from '@/lib/use-form-field-rules';
import { useAccess } from '@/lib/use-access';
import EpcoraSpinner from '@/app/components/EpcoraSpinner';

interface RuleMeta {
  requiredFields: string[];
  updatedAt: string | null;
  updatedBy: string | null;
}

interface FormMandatoryFieldsEditorProps {
  /** When set, locks the editor to a single form (used in the on-form modal). */
  lockedFormKey?: ConfigurableFormKey;
  /** Initial form tab when editing across all forms. */
  initialFormKey?: ConfigurableFormKey;
  onSaved?: (formKey: ConfigurableFormKey, requiredFields: string[]) => void;
  onClose?: () => void;
}

export function FormMandatoryFieldsEditor({
  lockedFormKey,
  initialFormKey = 'employee',
  onSaved,
  onClose,
}: FormMandatoryFieldsEditorProps) {
  const { isAdmin } = useAccess();
  const [selectedFormKey, setSelectedFormKey] = useState<ConfigurableFormKey>(
    lockedFormKey ?? initialFormKey
  );
  const [rulesByForm, setRulesByForm] = useState<Record<string, RuleMeta>>({});
  const [draftKeys, setDraftKeys] = useState<Set<string>>(
    () => new Set(getLockedRequiredFieldKeys(lockedFormKey ?? initialFormKey))
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const activeFormKey = lockedFormKey ?? selectedFormKey;
  const formDef = useMemo(() => getFormDefinition(activeFormKey), [activeFormKey]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const url = lockedFormKey
          ? `/api/form-field-rules?formKey=${encodeURIComponent(lockedFormKey)}`
          : '/api/form-field-rules';
        const res = await fetch(url);
        const json = await res.json();
        if (!active) return;
        if (!res.ok || !json?.success) {
          throw new Error(json?.error || 'Failed to load mandatory field rules');
        }

        const nextMap: Record<string, RuleMeta> = {};
        if (lockedFormKey && json.data) {
          nextMap[lockedFormKey] = {
            requiredFields: normalizeRequiredFieldKeys(lockedFormKey, json.data.requiredFields),
            updatedAt: json.data.updatedAt ?? null,
            updatedBy: json.data.updatedBy ?? null,
          };
        } else if (Array.isArray(json.data)) {
          for (const item of json.data) {
            const key = item.formKey as ConfigurableFormKey;
            nextMap[key] = {
              requiredFields: normalizeRequiredFieldKeys(key, item.requiredFields),
              updatedAt: item.updatedAt ?? null,
              updatedBy: item.updatedBy ?? null,
            };
          }
        }
        setRulesByForm(nextMap);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load mandatory field rules');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [lockedFormKey]);

  // Sync draft selection whenever form selection or loaded rules change
  useEffect(() => {
    const saved = rulesByForm[activeFormKey]?.requiredFields;
    setDraftKeys(new Set(saved ?? getLockedRequiredFieldKeys(activeFormKey)));
    setSuccessMessage(null);
    setError(null);
  }, [activeFormKey, rulesByForm]);

  const savedSet = useMemo(() => {
    const saved = rulesByForm[activeFormKey]?.requiredFields ?? getLockedRequiredFieldKeys(activeFormKey);
    return new Set(saved);
  }, [activeFormKey, rulesByForm]);

  const hasUnsavedChanges = useMemo(() => {
    if (draftKeys.size !== savedSet.size) return true;
    for (const key of Array.from(draftKeys)) {
      if (!savedSet.has(key)) return true;
    }
    return false;
  }, [draftKeys, savedSet]);

  const groupedFields = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const groups = new Map<string, ConfigurableFieldDef[]>();
    for (const field of formDef.fields) {
      if (
        query &&
        !field.label.toLowerCase().includes(query) &&
        !field.section.toLowerCase().includes(query) &&
        !field.key.toLowerCase().includes(query)
      ) {
        continue;
      }
      const existing = groups.get(field.section) ?? [];
      existing.push(field);
      groups.set(field.section, existing);
    }
    return Array.from(groups.entries());
  }, [formDef, searchQuery]);

  const toggleField = (field: ConfigurableFieldDef) => {
    if (!isAdmin || field.lockedRequired) return;
    setSuccessMessage(null);
    setDraftKeys((prev) => {
      const next = new Set(prev);
      if (next.has(field.key)) {
        next.delete(field.key);
      } else {
        next.add(field.key);
      }
      return next;
    });
  };

  const handleResetDefaults = () => {
    if (!isAdmin) return;
    setSuccessMessage(null);
    setDraftKeys(new Set(getLockedRequiredFieldKeys(activeFormKey)));
  };

  const handleSave = async () => {
    if (!isAdmin) return;
    try {
      setSaving(true);
      setError(null);
      setSuccessMessage(null);
      const normalized = normalizeRequiredFieldKeys(activeFormKey, Array.from(draftKeys));
      const res = await fetch('/api/form-field-rules', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formKey: activeFormKey,
          requiredFields: normalized,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Failed to save mandatory field rules');
      }

      const savedFields = normalizeRequiredFieldKeys(activeFormKey, json.data?.requiredFields ?? normalized);
      setRulesByForm((prev) => ({
        ...prev,
        [activeFormKey]: {
          requiredFields: savedFields,
          updatedAt: json.data?.updatedAt ?? new Date().toISOString(),
          updatedBy: json.data?.updatedBy ?? null,
        },
      }));
      notifyFormFieldRulesUpdated(activeFormKey, savedFields);
      setSuccessMessage('Mandatory field rules saved.');
      onSaved?.(activeFormKey, savedFields);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save mandatory field rules');
    } finally {
      setSaving(false);
    }
  };

  const activeMeta = rulesByForm[activeFormKey];
  const mandatoryCount = draftKeys.size;
  const totalCount = formDef.fields.length;

  return (
    <div className="space-y-5">
      {/* Form Selector (multi-form mode) */}
      {!lockedFormKey && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Select form to configure">
          {CONFIGURABLE_FORMS.map((item) => {
            const count =
              item.key === activeFormKey
                ? draftKeys.size
                : (rulesByForm[item.key]?.requiredFields.length ??
                  getLockedRequiredFieldKeys(item.key).length);
            const isSelected = item.key === activeFormKey;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setSelectedFormKey(item.key);
                  setSearchQuery('');
                }}
                className={isSelected ? 'app-btn-primary' : 'app-btn-secondary'}
              >
                <span>{item.label}</span>
                <span className="rounded-full bg-black/15 px-2 py-0.5 text-[11px] font-bold">
                  {count}/{item.fields.length}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Header & scope banner */}
      <div className="app-surface p-4 md:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-text-primary">{formDef.label}</h3>
            <p className="mt-1 text-xs text-text-secondary">{formDef.description}</p>
            <p className="mt-1.5 text-xs text-text-muted">
              Create-only enforcement: mandatory fields apply when creating new records so older records are never blocked during edits.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <span className="app-badge">
              {mandatoryCount} of {totalCount} mandatory
            </span>
            {activeMeta?.updatedBy && (
              <span className="text-[11px] text-text-muted">
                Updated by {activeMeta.updatedBy}
              </span>
            )}
          </div>
        </div>

        {/* Search + quick actions */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="app-control flex w-full items-center gap-2 px-3 sm:max-w-xs">
            <Search className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
            <span className="sr-only">Filter fields</span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter fields or sections..."
              className="min-w-0 flex-1 border-0 bg-transparent py-2 text-sm text-text-primary outline-none placeholder:text-text-muted"
            />
          </label>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleResetDefaults}
                disabled={saving}
                className="app-btn-secondary !min-h-9 px-3 py-1.5 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Defaults
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || !hasUnsavedChanges}
                className="app-btn-primary !min-h-9 px-4 py-1.5 text-xs"
              >
                <Check className="h-3.5 w-3.5" />
                {saving ? 'Saving…' : 'Save Rules'}
              </button>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="app-btn-secondary !min-h-9 px-3 py-1.5 text-xs"
                >
                  Close
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          {successMessage}
        </div>
      )}

      {/* Field groups */}
      {loading ? (
        <div className="flex justify-center py-10">
          <EpcoraSpinner size="lg" label="Loading mandatory field rules…" />
        </div>
      ) : groupedFields.length === 0 ? (
        <div className="py-8 text-center text-sm text-text-muted">
          No fields match &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div className="space-y-4">
          {groupedFields.map(([sectionName, fields]) => (
            <section key={sectionName} className="app-surface overflow-hidden">
              <div className="border-b border-primary-light bg-primary-slate px-4 py-2.5">
                <h4 className="app-form-label !mb-0">{sectionName}</h4>
              </div>
              <div className="divide-y divide-primary-light">
                {fields.map((field) => {
                  const isMandatory = Boolean(field.lockedRequired) || draftKeys.has(field.key);
                  return (
                    <div
                      key={field.key}
                      className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-primary-slate/60"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-text-primary">
                            {field.label}
                          </span>
                          {isMandatory && (
                            <span className="app-form-required" aria-hidden="true">
                              *
                            </span>
                          )}
                          {field.lockedRequired && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-primary-light bg-primary-slate px-2 py-0.5 text-[11px] font-semibold text-text-muted">
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              System Required
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isMandatory
                              ? 'border border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
                              : 'border border-primary-light bg-primary-slate text-text-muted'
                          }`}
                        >
                          {isMandatory ? 'Mandatory' : 'Optional'}
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isMandatory}
                          aria-label={`Make ${field.label} mandatory`}
                          disabled={!isAdmin || Boolean(field.lockedRequired)}
                          onClick={() => toggleField(field)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                            isMandatory
                              ? 'border-red-600/40 bg-red-600 dark:bg-red-500'
                              : 'border-primary-light bg-primary-slate'
                          } ${
                            !isAdmin || field.lockedRequired
                              ? 'cursor-not-allowed opacity-60'
                              : 'cursor-pointer'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                              isMandatory ? 'translate-x-5' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Compact admin-only trigger button that opens the live Mandatory Fields modal
 * right on any form. Renders nothing for non-admin users.
 */
export function FormMandatoryFieldsButton({
  formKey,
  className = '',
}: {
  formKey: ConfigurableFormKey;
  className?: string;
}) {
  const { isAdmin } = useAccess();
  const [open, setOpen] = useState(false);

  if (!isAdmin) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`app-btn-secondary !min-h-9 px-3 py-1.5 text-xs ${className}`}
        title="Configure mandatory fields for this form"
      >
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        Mandatory Fields
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[3px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`mandatory-fields-modal-${formKey}`}
            className="app-surface max-h-[90dvh] w-full max-w-2xl overflow-y-auto p-5 shadow-2xl md:p-6"
          >
            <div className="mb-4 flex items-center justify-between gap-4 border-b border-primary-light pb-3">
              <h2
                id={`mandatory-fields-modal-${formKey}`}
                className="text-lg font-semibold text-text-primary"
              >
                Configure Mandatory Fields
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="app-btn-secondary !min-h-9 !p-2"
                aria-label="Close mandatory fields configuration"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <FormMandatoryFieldsEditor
              lockedFormKey={formKey}
              onClose={() => setOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}
