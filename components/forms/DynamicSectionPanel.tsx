'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { DynamicFormElements } from '@/components/forms/DynamicFormElements';
import {
  defaultCustomFieldValues,
  validateCustomElementValues,
  type CustomFieldsMap,
  type CustomSectionEntry,
  type CustomSectionValue,
  type FormCustomElementDef,
  type FormCustomSectionDef,
} from '@/lib/form-custom-elements';

interface DynamicSectionPanelProps {
  section: FormCustomSectionDef;
  elements: FormCustomElementDef[];
  value: CustomSectionValue | undefined;
  onChange: (next: CustomSectionValue) => void;
  /** Applies to single-mode sections (true on Create, false on Edit). Repeatable entries always validate on Add. */
  enforceRequired: boolean;
  fieldErrors?: Record<string, string>;
}

function formatEntryCellValue(el: FormCustomElementDef, raw: unknown): string {
  if (el.type === 'toggle') {
    const checked =
      typeof raw === 'boolean'
        ? raw
        : raw === 'true'
          ? true
          : raw === 'false'
            ? false
            : Boolean(el.defaultToggleValue);
    return checked ? el.toggleOnLabel || 'Yes' : el.toggleOffLabel || 'No';
  }
  if (raw === undefined || raw === null || raw === '') return '—';
  return String(raw);
}

export function DynamicSectionPanel({
  section,
  elements,
  value,
  onChange,
  enforceRequired,
  fieldErrors = {},
}: DynamicSectionPanelProps) {
  const activeElements = elements.filter((el) => el.active);
  const [draft, setDraft] = useState<CustomFieldsMap>(() =>
    defaultCustomFieldValues(activeElements)
  );
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [entryErrors, setEntryErrors] = useState<Record<string, string>>({});
  const [entrySummaryError, setEntrySummaryError] = useState<string | null>(null);

  if (section.mode === 'single') {
    const singleValue: CustomFieldsMap =
      value && !Array.isArray(value) ? value : {};
    return (
      <div className="app-surface rounded-2xl p-5">
        <div className="mb-4">
          <h3 className="text-lg font-semibold text-text-primary">{section.label}</h3>
          {section.description && (
            <p className="mt-1 text-sm text-text-secondary">{section.description}</p>
          )}
        </div>
        {activeElements.length === 0 ? (
          <p className="text-sm text-text-muted">
            No form elements configured in {section.label} yet. Admins can click &ldquo;Sections &amp; Elements&rdquo; to add fields.
          </p>
        ) : (
          <DynamicFormElements
            elements={activeElements}
            values={singleValue}
            onChange={(next) => onChange(next)}
            enforceRequired={enforceRequired}
            fieldErrors={fieldErrors}
            bare
          />
        )}
      </div>
    );
  }

  // Repeatable list section (e.g., Certificates, Trainings, Qualifications)
  const entries: CustomSectionEntry[] = Array.isArray(value) ? value : [];

  const handleSaveEntry = () => {
    setEntryErrors({});
    setEntrySummaryError(null);
    const check = validateCustomElementValues(activeElements, draft, {
      enforceRequired: true,
    });
    if (check.error) {
      setEntryErrors(check.fieldErrors);
      setEntrySummaryError(check.error);
      return;
    }

    if (editingEntryId) {
      const next = entries.map((entry) =>
        entry.id === editingEntryId ? { id: editingEntryId, values: check.sanitized } : entry
      );
      onChange(next);
      setEditingEntryId(null);
    } else {
      const newEntry: CustomSectionEntry = {
        id: `${section.sectionKey}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        values: check.sanitized,
      };
      onChange([...entries, newEntry]);
    }
    setDraft(defaultCustomFieldValues(activeElements));
  };

  const handleEditEntry = (entry: CustomSectionEntry) => {
    setEditingEntryId(entry.id);
    setDraft({ ...defaultCustomFieldValues(activeElements), ...entry.values });
    setEntryErrors({});
    setEntrySummaryError(null);
  };

  const handleRemoveEntry = (entryId: string) => {
    onChange(entries.filter((entry) => entry.id !== entryId));
    if (editingEntryId === entryId) {
      setEditingEntryId(null);
      setDraft(defaultCustomFieldValues(activeElements));
      setEntryErrors({});
      setEntrySummaryError(null);
    }
  };

  return (
    <div className="app-surface space-y-5 rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-text-primary">{section.label}</h3>
          {section.description && (
            <p className="mt-1 text-sm text-text-secondary">{section.description}</p>
          )}
        </div>
        <span className="app-badge">
          {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
        </span>
      </div>

      {activeElements.length === 0 ? (
        <p className="text-sm text-text-muted">
          No form elements configured in {section.label} yet. Admins can click &ldquo;Sections &amp; Elements&rdquo; to add fields (e.g. Name, Number, Issued By, Expiry Date).
        </p>
      ) : (
        <>
          <div className="rounded-xl border border-primary-light bg-primary-slate/40 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="app-form-label !mb-0">
                {editingEntryId ? `Edit ${section.label} Entry` : `Add ${section.label} Entry`}
              </span>
            </div>

            {entrySummaryError && (
              <div
                role="alert"
                className="rounded-xl border border-red-400/40 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300"
              >
                {entrySummaryError}
              </div>
            )}

            <DynamicFormElements
              elements={activeElements}
              values={draft}
              onChange={(next) => {
                setEntryErrors({});
                setEntrySummaryError(null);
                setDraft(next);
              }}
              enforceRequired={true}
              fieldErrors={entryErrors}
              bare
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSaveEntry}
                className="app-btn-primary !min-h-9 px-4 py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                {editingEntryId ? 'Update Entry' : `Add to ${section.label}`}
              </button>
              {editingEntryId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingEntryId(null);
                    setDraft(defaultCustomFieldValues(activeElements));
                    setEntryErrors({});
                    setEntrySummaryError(null);
                  }}
                  className="app-btn-secondary !min-h-9 px-3 py-1.5 text-xs"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </div>

          {entries.length === 0 ? (
            <p className="text-sm text-text-muted">
              No {section.label.toLowerCase()} added yet. Fill the fields above and click &ldquo;Add to {section.label}&rdquo;.
            </p>
          ) : (
            <div className="space-y-2.5">
              {entries.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="flex flex-col gap-3 rounded-xl border border-primary-light bg-primary-slate/25 p-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="grid min-w-0 flex-1 grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                    {activeElements.map((el) => (
                      <div key={el._id} className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                          {el.label}
                        </div>
                        <div className="truncate text-sm font-medium text-text-primary">
                          {formatEntryCellValue(el, entry.values[el.key])}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="app-badge">#{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => handleEditEntry(entry)}
                      className="app-btn-secondary !min-h-8 !p-2"
                      title="Edit entry"
                      aria-label={`Edit entry ${idx + 1}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveEntry(entry.id)}
                      className="app-btn-danger !min-h-8 !p-2"
                      title="Remove entry"
                      aria-label={`Remove entry ${idx + 1}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
