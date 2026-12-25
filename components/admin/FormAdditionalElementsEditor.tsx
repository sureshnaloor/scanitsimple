'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { Pencil, Plus, PlusSquare, Trash2, X } from 'lucide-react';
import {
  CONFIGURABLE_FORMS,
  getFormDefinition,
  type ConfigurableFormKey,
} from '@/lib/form-field-rules';
import {
  CUSTOM_ELEMENT_TYPES,
  elementKeyFromLabel,
  elementTypeLabel,
  parseOptionsInput,
  type CustomElementType,
  type FormCustomElementDef,
} from '@/lib/form-custom-elements';
import { notifyFormCustomElementsUpdated } from '@/lib/use-form-custom-elements';
import { useAccess } from '@/lib/use-access';
import { FormField } from '@/components/ui/form-field';
import EpcoraSpinner from '@/app/components/EpcoraSpinner';

interface DraftElementForm {
  label: string;
  type: CustomElementType;
  placeholder: string;
  optionsText: string;
  toggleOnLabel: string;
  toggleOffLabel: string;
  defaultToggleValue: boolean;
  required: boolean;
  minLength: string;
  maxLength: string;
  min: string;
  max: string;
  pattern: string;
  patternMessage: string;
  order: string;
  active: boolean;
}

const EMPTY_DRAFT: DraftElementForm = {
  label: '',
  type: 'text',
  placeholder: '',
  optionsText: '',
  toggleOnLabel: 'Yes',
  toggleOffLabel: 'No',
  defaultToggleValue: false,
  required: false,
  minLength: '',
  maxLength: '',
  min: '',
  max: '',
  pattern: '',
  patternMessage: '',
  order: '',
  active: true,
};

function formatValidationSummary(el: FormCustomElementDef): string[] {
  const tags: string[] = [];
  const v = el.validation ?? {};
  if (v.required) tags.push('Mandatory');
  if (v.minLength !== null && v.minLength !== undefined) tags.push(`Min len ${v.minLength}`);
  if (v.maxLength !== null && v.maxLength !== undefined) tags.push(`Max len ${v.maxLength}`);
  if (v.min !== null && v.min !== undefined) tags.push(`Min ${v.min}`);
  if (v.max !== null && v.max !== undefined) tags.push(`Max ${v.max}`);
  if (v.pattern) tags.push(`Regex: ${v.pattern}`);
  return tags;
}

interface FormAdditionalElementsEditorProps {
  lockedFormKey?: ConfigurableFormKey;
  initialFormKey?: ConfigurableFormKey;
  onClose?: () => void;
}

export function FormAdditionalElementsEditor({
  lockedFormKey,
  initialFormKey = 'employee',
  onClose,
}: FormAdditionalElementsEditorProps) {
  const { isAdmin } = useAccess();
  const idPrefix = useId();
  const [selectedFormKey, setSelectedFormKey] = useState<ConfigurableFormKey>(
    lockedFormKey ?? initialFormKey
  );
  const [elements, setElements] = useState<FormCustomElementDef[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftElementForm>(EMPTY_DRAFT);

  const activeFormKey = lockedFormKey ?? selectedFormKey;
  const formDef = useMemo(() => getFormDefinition(activeFormKey), [activeFormKey]);

  const loadElements = async () => {
    try {
      setLoading(true);
      setError(null);
      const url = lockedFormKey
        ? `/api/form-custom-elements?formKey=${encodeURIComponent(lockedFormKey)}&includeInactive=true`
        : '/api/form-custom-elements?includeInactive=true';
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Failed to load additional form elements');
      }
      setElements(Array.isArray(json.data) ? json.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load additional form elements');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadElements();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lockedFormKey]);

  const visibleElements = useMemo(
    () => elements.filter((el) => el.formKey === activeFormKey),
    [elements, activeFormKey]
  );

  const parsedOptionsPreview = useMemo(
    () => parseOptionsInput(draft.optionsText),
    [draft.optionsText]
  );

  const isTextLike =
    draft.type === 'text' ||
    draft.type === 'textarea' ||
    draft.type === 'email' ||
    draft.type === 'tel';

  const resetDraft = () => {
    setDraft(EMPTY_DRAFT);
    setEditingId(null);
    setError(null);
  };

  const startEdit = (el: FormCustomElementDef) => {
    setEditingId(el._id);
    setSuccessMessage(null);
    setError(null);
    setDraft({
      label: el.label,
      type: el.type,
      placeholder: el.placeholder || '',
      optionsText: (el.options || []).join('\n'),
      toggleOnLabel: el.toggleOnLabel || 'Yes',
      toggleOffLabel: el.toggleOffLabel || 'No',
      defaultToggleValue: Boolean(el.defaultToggleValue),
      required: Boolean(el.validation?.required),
      minLength: el.validation?.minLength != null ? String(el.validation.minLength) : '',
      maxLength: el.validation?.maxLength != null ? String(el.validation.maxLength) : '',
      min: el.validation?.min != null ? String(el.validation.min) : '',
      max: el.validation?.max != null ? String(el.validation.max) : '',
      pattern: el.validation?.pattern || '',
      patternMessage: el.validation?.patternMessage || '',
      order: el.order ? String(el.order) : '',
      active: el.active,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setError(null);
    setSuccessMessage(null);

    if (!draft.label.trim()) {
      setError('Field Name is required');
      return;
    }
    const options =
      draft.type === 'select' || draft.type === 'radio'
        ? parseOptionsInput(draft.optionsText)
        : [];
    if (draft.type === 'select' && options.length < 1) {
      setError('Select Dropdown needs at least 1 option value');
      return;
    }
    if (draft.type === 'radio' && options.length < 2) {
      setError('Radio Buttons need at least 2 option values');
      return;
    }

    const payload = {
      formKey: activeFormKey,
      label: draft.label.trim(),
      type: draft.type,
      placeholder: draft.placeholder.trim(),
      options,
      toggleOnLabel: draft.type === 'toggle' ? draft.toggleOnLabel.trim() || 'Yes' : '',
      toggleOffLabel: draft.type === 'toggle' ? draft.toggleOffLabel.trim() || 'No' : '',
      defaultToggleValue: draft.type === 'toggle' ? draft.defaultToggleValue : false,
      validation: {
        required: draft.required,
        minLength: isTextLike && draft.minLength !== '' ? Number(draft.minLength) : null,
        maxLength: isTextLike && draft.maxLength !== '' ? Number(draft.maxLength) : null,
        min: draft.type === 'number' && draft.min !== '' ? Number(draft.min) : null,
        max: draft.type === 'number' && draft.max !== '' ? Number(draft.max) : null,
        pattern: isTextLike ? draft.pattern.trim() : '',
        patternMessage: isTextLike ? draft.patternMessage.trim() : '',
      },
      order: draft.order !== '' ? Number(draft.order) : 0,
      active: draft.active,
    };

    try {
      setSaving(true);
      const url = editingId
        ? `/api/form-custom-elements/${editingId}`
        : '/api/form-custom-elements';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Failed to save form element');
      }

      await loadElements();
      notifyFormCustomElementsUpdated(activeFormKey);
      setSuccessMessage(editingId ? 'Form element updated.' : 'Form element added.');
      resetDraft();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save form element');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (el: FormCustomElementDef) => {
    if (!isAdmin) return;
    if (!confirm(`Delete "${el.label}" from ${formDef.label}? Existing stored values on older records will remain preserved.`)) {
      return;
    }
    try {
      setError(null);
      setSuccessMessage(null);
      const res = await fetch(`/api/form-custom-elements/${el._id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Failed to delete form element');
      }
      if (editingId === el._id) resetDraft();
      await loadElements();
      notifyFormCustomElementsUpdated(activeFormKey);
      setSuccessMessage(`Deleted "${el.label}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete form element');
    }
  };

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-5 text-sm text-amber-700 dark:text-amber-300">
        Only admin users can add or edit additional form elements.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Multi-form switcher */}
      {!lockedFormKey && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Select target form">
          {CONFIGURABLE_FORMS.map((form) => {
            const count = elements.filter((el) => el.formKey === form.key && el.active).length;
            const selected = form.key === activeFormKey;
            return (
              <button
                key={form.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setSelectedFormKey(form.key);
                  resetDraft();
                  setSuccessMessage(null);
                }}
                className={selected ? 'app-btn-primary' : 'app-btn-secondary'}
              >
                <span>{form.label}</span>
                <span className="rounded-full bg-black/15 px-2 py-0.5 text-[11px] font-bold">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300"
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

      {/* Add / Edit Element Builder Form */}
      <form onSubmit={handleSubmit} noValidate className="app-surface space-y-5 p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-text-primary">
              {editingId ? `Edit Element on ${formDef.label}` : `Add Element to ${formDef.label}`}
            </h3>
            <p className="mt-1 text-xs text-text-secondary">
              Define field name, input type, choices/toggle labels, and validation rules. Admin-only configuration.
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="app-btn-secondary !min-h-9 px-3 py-1.5 text-xs"
            >
              Done
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormField
            label="Field Name"
            htmlFor={`${idPrefix}-label`}
            required
            hint={
              draft.label.trim()
                ? `Internal key: ${elementKeyFromLabel(draft.label)}`
                : 'Displayed as the uppercase label on the form'
            }
          >
            <input
              id={`${idPrefix}-label`}
              type="text"
              required
              maxLength={80}
              placeholder="Required — e.g. Safety Clearance, Shift Type"
              value={draft.label}
              onChange={(e) => setDraft({ ...draft, label: e.target.value })}
              className="app-control w-full px-3.5 py-2 text-sm"
            />
          </FormField>

          <FormField label="Field Type" htmlFor={`${idPrefix}-type`} required>
            <select
              id={`${idPrefix}-type`}
              required
              value={draft.type}
              onChange={(e) =>
                setDraft({ ...draft, type: e.target.value as CustomElementType })
              }
              className="app-control w-full px-3.5 py-2 text-sm"
            >
              {CUSTOM_ELEMENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </FormField>

          {draft.type !== 'radio' && draft.type !== 'toggle' && draft.type !== 'date' && (
            <FormField label="Placeholder / Prompt Text" htmlFor={`${idPrefix}-placeholder`}>
              <input
                id={`${idPrefix}-placeholder`}
                type="text"
                placeholder={
                  draft.type === 'select'
                    ? 'e.g. Select shift type...'
                    : 'e.g. Enter value...'
                }
                value={draft.placeholder}
                onChange={(e) => setDraft({ ...draft, placeholder: e.target.value })}
                className="app-control w-full px-3.5 py-2 text-sm"
              />
            </FormField>
          )}

          <FormField label="Display Order" htmlFor={`${idPrefix}-order`}>
            <input
              id={`${idPrefix}-order`}
              type="number"
              min="0"
              placeholder="Auto (optional, e.g. 1, 2, 3)"
              value={draft.order}
              onChange={(e) => setDraft({ ...draft, order: e.target.value })}
              className="app-control w-full px-3.5 py-2 text-sm"
            />
          </FormField>
        </div>

        {/* Values for Select Dropdown / Radio Buttons */}
        {(draft.type === 'select' || draft.type === 'radio') && (
          <div className="rounded-xl border border-primary-light bg-primary-slate/50 p-4 space-y-3">
            <FormField
              label={
                draft.type === 'select'
                  ? 'Dropdown Option Values'
                  : 'Radio Button Option Values'
              }
              htmlFor={`${idPrefix}-options`}
              required
              hint={
                draft.type === 'radio'
                  ? 'Enter at least 2 options (one per line or comma-separated).'
                  : 'Enter at least 1 option (one per line or comma-separated).'
              }
            >
              <textarea
                id={`${idPrefix}-options`}
                rows={3}
                required
                placeholder={
                  draft.type === 'select'
                    ? 'Required — e.g.\nDay Shift\nNight Shift\nRotational'
                    : 'Required — e.g.\nLow\nMedium\nHigh'
                }
                value={draft.optionsText}
                onChange={(e) => setDraft({ ...draft, optionsText: e.target.value })}
                className="app-control w-full px-3.5 py-2 text-sm"
              />
            </FormField>
            {parsedOptionsPreview.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Parsed ({parsedOptionsPreview.length}):
                </span>
                {parsedOptionsPreview.map((opt) => (
                  <span key={opt} className="app-badge">
                    {opt}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Values for Toggle Switch */}
        {draft.type === 'toggle' && (
          <div className="rounded-xl border border-primary-light bg-primary-slate/50 p-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField label="Toggle ON Label" htmlFor={`${idPrefix}-on-label`}>
                <input
                  id={`${idPrefix}-on-label`}
                  type="text"
                  placeholder="Yes"
                  value={draft.toggleOnLabel}
                  onChange={(e) => setDraft({ ...draft, toggleOnLabel: e.target.value })}
                  className="app-control w-full px-3.5 py-2 text-sm"
                />
              </FormField>
              <FormField label="Toggle OFF Label" htmlFor={`${idPrefix}-off-label`}>
                <input
                  id={`${idPrefix}-off-label`}
                  type="text"
                  placeholder="No"
                  value={draft.toggleOffLabel}
                  onChange={(e) => setDraft({ ...draft, toggleOffLabel: e.target.value })}
                  className="app-control w-full px-3.5 py-2 text-sm"
                />
              </FormField>
            </div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-text-primary">
                  Default Toggle State
                </p>
                <p className="text-xs text-text-muted">
                  Initial value on new forms ({draft.defaultToggleValue ? draft.toggleOnLabel || 'Yes' : draft.toggleOffLabel || 'No'}).
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draft.defaultToggleValue}
                onClick={() =>
                  setDraft({ ...draft, defaultToggleValue: !draft.defaultToggleValue })
                }
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                  draft.defaultToggleValue
                    ? 'border-accent-teal/40 bg-accent-teal'
                    : 'border-primary-light bg-primary-slate'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                    draft.defaultToggleValue ? 'translate-x-5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        )}

        {/* Validation Rules */}
        <div className="rounded-xl border border-primary-light bg-primary-slate/40 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="app-form-label !mb-0">Validation Rules</h4>
              <p className="mt-0.5 text-xs text-text-muted">
                Mandatory rule applies when creating new records; format/range rules validate whenever a value is provided.
              </p>
            </div>
            <div className="flex items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-text-primary">
                <input
                  type="checkbox"
                  checked={draft.required}
                  onChange={(e) => setDraft({ ...draft, required: e.target.checked })}
                />
                <span>Mandatory *</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-text-primary">
                <input
                  type="checkbox"
                  checked={draft.active}
                  onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
                />
                <span>Active</span>
              </label>
            </div>
          </div>

          {isTextLike && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField label="Min Length" htmlFor={`${idPrefix}-minlen`}>
                <input
                  id={`${idPrefix}-minlen`}
                  type="number"
                  min="0"
                  placeholder="Optional (e.g. 3)"
                  value={draft.minLength}
                  onChange={(e) => setDraft({ ...draft, minLength: e.target.value })}
                  className="app-control w-full px-3.5 py-2 text-sm"
                />
              </FormField>
              <FormField label="Max Length" htmlFor={`${idPrefix}-maxlen`}>
                <input
                  id={`${idPrefix}-maxlen`}
                  type="number"
                  min="1"
                  placeholder="Optional (e.g. 100)"
                  value={draft.maxLength}
                  onChange={(e) => setDraft({ ...draft, maxLength: e.target.value })}
                  className="app-control w-full px-3.5 py-2 text-sm"
                />
              </FormField>
              <FormField label="Regex Pattern" htmlFor={`${idPrefix}-pattern`}>
                <input
                  id={`${idPrefix}-pattern`}
                  type="text"
                  placeholder="Optional (e.g. ^[A-Z]{2}-[0-9]{4}$)"
                  autoCorrect="off"
                  spellCheck={false}
                  value={draft.pattern}
                  onChange={(e) => setDraft({ ...draft, pattern: e.target.value })}
                  className="app-control w-full px-3.5 py-2 font-mono text-sm"
                />
              </FormField>
              <FormField label="Pattern Error Message" htmlFor={`${idPrefix}-pattern-msg`}>
                <input
                  id={`${idPrefix}-pattern-msg`}
                  type="text"
                  placeholder="e.g. Format must be AB-1234"
                  value={draft.patternMessage}
                  onChange={(e) => setDraft({ ...draft, patternMessage: e.target.value })}
                  className="app-control w-full px-3.5 py-2 text-sm"
                />
              </FormField>
            </div>
          )}

          {draft.type === 'number' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField label="Minimum Value" htmlFor={`${idPrefix}-min`}>
                <input
                  id={`${idPrefix}-min`}
                  type="number"
                  step="any"
                  placeholder="Optional (e.g. 0)"
                  value={draft.min}
                  onChange={(e) => setDraft({ ...draft, min: e.target.value })}
                  className="app-control w-full px-3.5 py-2 text-sm"
                />
              </FormField>
              <FormField label="Maximum Value" htmlFor={`${idPrefix}-max`}>
                <input
                  id={`${idPrefix}-max`}
                  type="number"
                  step="any"
                  placeholder="Optional (e.g. 1000)"
                  value={draft.max}
                  onChange={(e) => setDraft({ ...draft, max: e.target.value })}
                  className="app-control w-full px-3.5 py-2 text-sm"
                />
              </FormField>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={saving} className="app-btn-primary">
            <Plus className="h-4 w-4" />
            {saving ? 'Saving…' : editingId ? 'Save Element' : 'Add Element'}
          </button>
          {editingId && (
            <button type="button" onClick={resetDraft} className="app-btn-secondary">
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      {/* Existing Elements List */}
      <div className="app-surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-primary-light bg-primary-slate px-4 py-3">
          <h4 className="app-form-label !mb-0">
            Configured Elements — {formDef.label} ({visibleElements.length})
          </h4>
        </div>

        {loading ? (
          <div className="flex justify-center py-8">
            <EpcoraSpinner size="md" label="Loading additional elements…" />
          </div>
        ) : visibleElements.length === 0 ? (
          <div className="p-6 text-center text-sm text-text-muted">
            No additional elements configured for {formDef.label} yet. Use the form above to add one.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="app-data-table min-w-full">
              <thead>
                <tr>
                  <th>Name / Key</th>
                  <th>Type</th>
                  <th>Values / Toggle</th>
                  <th>Validation</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleElements.map((el) => {
                  const rules = formatValidationSummary(el);
                  return (
                    <tr key={el._id}>
                      <td>
                        <div className="font-semibold text-text-primary">
                          {el.label}
                          {el.validation?.required && (
                            <span className="app-form-required ml-1">*</span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-text-muted">{el.key}</div>
                      </td>
                      <td>
                        <span className="app-badge border-accent-teal/25 bg-accent-teal/10 text-accent-teal">
                          {elementTypeLabel(el.type)}
                        </span>
                      </td>
                      <td className="max-w-xs text-xs text-text-secondary">
                        {el.type === 'select' || el.type === 'radio'
                          ? el.options.join(', ')
                          : el.type === 'toggle'
                            ? `ON: ${el.toggleOnLabel || 'Yes'} / OFF: ${el.toggleOffLabel || 'No'}`
                            : '—'}
                      </td>
                      <td>
                        {rules.length === 0 ? (
                          <span className="text-xs text-text-muted">None</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {rules.map((tag) => (
                              <span
                                key={tag}
                                className={`app-badge ${
                                  tag === 'Mandatory'
                                    ? 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
                                    : ''
                                }`}
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td>
                        <span
                          className={`app-badge ${
                            el.active
                              ? 'border-emerald-600/25 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300'
                              : ''
                          }`}
                        >
                          {el.active ? 'Active' : 'Hidden'}
                        </span>
                      </td>
                      <td className="text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(el)}
                            className="app-btn-secondary !min-h-8 !p-2"
                            title="Edit element"
                            aria-label={`Edit ${el.label}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(el)}
                            className="app-btn-danger !min-h-8 !p-2"
                            title="Delete element"
                            aria-label={`Delete ${el.label}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Admin-only button that opens the Additional Form Elements builder modal
 * right on any form. Renders nothing for non-admin users.
 */
export function FormAdditionalElementsButton({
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
        title="Add or manage additional form elements"
      >
        <PlusSquare className="h-3.5 w-3.5" aria-hidden="true" />
        Add Elements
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
            aria-labelledby={`additional-elements-modal-${formKey}`}
            className="app-surface max-h-[90dvh] w-full max-w-3xl overflow-y-auto p-5 shadow-2xl md:p-6"
          >
            <div className="mb-4 flex items-center justify-between gap-4 border-b border-primary-light pb-3">
              <h2
                id={`additional-elements-modal-${formKey}`}
                className="text-lg font-semibold text-text-primary"
              >
                Additional Form Elements
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="app-btn-secondary !min-h-9 !p-2"
                aria-label="Close additional form elements configuration"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <FormAdditionalElementsEditor
              lockedFormKey={formKey}
              onClose={() => setOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}
