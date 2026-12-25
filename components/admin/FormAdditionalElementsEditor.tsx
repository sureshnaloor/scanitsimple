'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { FolderPlus, Layers, Pencil, Plus, PlusSquare, Trash2, X } from 'lucide-react';
import {
  CONFIGURABLE_FORMS,
  getFormDefinition,
  type ConfigurableFormKey,
} from '@/lib/form-field-rules';
import {
  CUSTOM_ELEMENT_TYPES,
  elementKeyFromLabel,
  elementTypeLabel,
  getBuiltInSections,
  getDefaultBuiltInSectionId,
  parseOptionsInput,
  sectionKeyFromLabel,
  type CustomElementType,
  type CustomSectionMode,
  type ElementPlacement,
  type FormCustomElementDef,
  type FormCustomSectionDef,
} from '@/lib/form-custom-elements';
import { notifyFormCustomElementsUpdated } from '@/lib/use-form-custom-elements';
import { useAccess } from '@/lib/use-access';
import { FormField } from '@/components/ui/form-field';
import EpcoraSpinner from '@/app/components/EpcoraSpinner';

interface DraftSectionForm {
  label: string;
  description: string;
  mode: CustomSectionMode;
  order: string;
  active: boolean;
}

const EMPTY_SECTION_DRAFT: DraftSectionForm = {
  label: '',
  description: '',
  mode: 'repeatable',
  order: '',
  active: true,
};

interface DraftElementForm {
  label: string;
  type: CustomElementType;
  placement: ElementPlacement;
  targetSection: string;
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

function emptyElementDraft(formKey: ConfigurableFormKey): DraftElementForm {
  return {
    label: '',
    type: 'text',
    placement: 'existing',
    targetSection: getDefaultBuiltInSectionId(formKey),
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
}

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
  const [activeSubTab, setActiveSubTab] = useState<'elements' | 'sections'>('elements');
  const [elements, setElements] = useState<FormCustomElementDef[]>([]);
  const [sections, setSections] = useState<FormCustomSectionDef[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingSection, setSavingSection] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Element builder state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftElementForm>(() =>
    emptyElementDraft(lockedFormKey ?? initialFormKey)
  );

  // Section builder state
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [sectionDraft, setSectionDraft] = useState<DraftSectionForm>(EMPTY_SECTION_DRAFT);

  const activeFormKey = lockedFormKey ?? selectedFormKey;
  const formDef = useMemo(() => getFormDefinition(activeFormKey), [activeFormKey]);
  const builtInSections = useMemo(() => getBuiltInSections(activeFormKey), [activeFormKey]);

  const loadAll = async () => {
    try {
      setLoading(true);
      setError(null);
      const suffix = lockedFormKey
        ? `?formKey=${encodeURIComponent(lockedFormKey)}&includeInactive=true`
        : '?includeInactive=true';
      const [elRes, secRes] = await Promise.all([
        fetch(`/api/form-custom-elements${suffix}`),
        fetch(`/api/form-custom-sections${suffix}`),
      ]);
      const [elJson, secJson] = await Promise.all([elRes.json(), secRes.json()]);
      if (!elRes.ok || !elJson?.success) {
        throw new Error(elJson?.error || 'Failed to load additional form elements');
      }
      if (!secRes.ok || !secJson?.success) {
        throw new Error(secJson?.error || 'Failed to load custom form sections');
      }
      setElements(Array.isArray(elJson.data) ? elJson.data : []);
      setSections(Array.isArray(secJson.data) ? secJson.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load form configuration');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lockedFormKey]);

  const visibleElements = useMemo(
    () => elements.filter((el) => el.formKey === activeFormKey),
    [elements, activeFormKey]
  );

  const visibleSections = useMemo(
    () => sections.filter((sec) => sec.formKey === activeFormKey),
    [sections, activeFormKey]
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

  const resetDraft = (targetFormKey: ConfigurableFormKey = activeFormKey) => {
    setDraft(emptyElementDraft(targetFormKey));
    setEditingId(null);
    setError(null);
  };

  const resetSectionDraft = () => {
    setSectionDraft(EMPTY_SECTION_DRAFT);
    setEditingSectionId(null);
    setError(null);
  };

  const resolvePlacementLabel = (el: FormCustomElementDef): string => {
    if (el.placement === 'section') {
      const sec = visibleSections.find((s) => s.sectionKey === el.targetSection);
      return sec ? sec.label : el.targetSection;
    }
    const builtIn = builtInSections.find((s) => s.id === el.targetSection);
    return builtIn ? builtIn.label : builtInSections[0]?.label ?? 'Main';
  };

  const startEditElement = (el: FormCustomElementDef) => {
    setActiveSubTab('elements');
    setEditingId(el._id);
    setSuccessMessage(null);
    setError(null);
    setDraft({
      label: el.label,
      type: el.type,
      placement: el.placement === 'section' ? 'section' : 'existing',
      targetSection: el.targetSection || getDefaultBuiltInSectionId(activeFormKey),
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

  const startEditSection = (sec: FormCustomSectionDef) => {
    setActiveSubTab('sections');
    setEditingSectionId(sec._id);
    setSuccessMessage(null);
    setError(null);
    setSectionDraft({
      label: sec.label,
      description: sec.description || '',
      mode: sec.mode,
      order: sec.order ? String(sec.order) : '',
      active: sec.active,
    });
  };

  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setError(null);
    setSuccessMessage(null);

    if (!sectionDraft.label.trim()) {
      setError('Section Name is required');
      return;
    }

    const payload = {
      formKey: activeFormKey,
      label: sectionDraft.label.trim(),
      description: sectionDraft.description.trim(),
      mode: sectionDraft.mode,
      order: sectionDraft.order !== '' ? Number(sectionDraft.order) : 0,
      active: sectionDraft.active,
    };

    try {
      setSavingSection(true);
      const url = editingSectionId
        ? `/api/form-custom-sections/${editingSectionId}`
        : '/api/form-custom-sections';
      const method = editingSectionId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Failed to save custom section');
      }

      await loadAll();
      notifyFormCustomElementsUpdated(activeFormKey);
      const createdKey = json.data?.sectionKey as string | undefined;
      if (!editingSectionId && createdKey) {
        // Pre-select the newly created section in the Element builder for smooth workflow
        setDraft((prev) => ({
          ...prev,
          placement: 'section',
          targetSection: createdKey,
        }));
      }
      setSuccessMessage(
        editingSectionId
          ? 'Custom section updated.'
          : `Section "${payload.label}" created. You can now add elements to it.`
      );
      resetSectionDraft();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save custom section');
    } finally {
      setSavingSection(false);
    }
  };

  const handleDeleteSection = async (sec: FormCustomSectionDef) => {
    if (!isAdmin) return;
    const linked = visibleElements.filter(
      (el) => el.placement === 'section' && el.targetSection === sec.sectionKey
    );
    const confirmText =
      linked.length > 0
        ? `Delete section "${sec.label}" AND its ${linked.length} form element(s)? Stored values on existing records remain preserved in the database.`
        : `Delete section "${sec.label}" from ${formDef.label}?`;
    if (!confirm(confirmText)) return;

    try {
      setError(null);
      setSuccessMessage(null);
      const res = await fetch(
        `/api/form-custom-sections/${sec._id}?cascade=true`,
        { method: 'DELETE' }
      );
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Failed to delete custom section');
      }
      if (editingSectionId === sec._id) resetSectionDraft();
      await loadAll();
      notifyFormCustomElementsUpdated(activeFormKey);
      setSuccessMessage(`Deleted section "${sec.label}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete custom section');
    }
  };

  const handleSubmitElement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setError(null);
    setSuccessMessage(null);

    if (!draft.label.trim()) {
      setError('Field Name is required');
      return;
    }
    if (draft.placement === 'section' && !draft.targetSection) {
      setError('Select a custom section (or create one first in the Separate Sections tab)');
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
      placement: draft.placement,
      targetSection: draft.targetSection,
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

      await loadAll();
      notifyFormCustomElementsUpdated(activeFormKey);
      setSuccessMessage(editingId ? 'Form element updated.' : 'Form element added.');
      // Keep the same placement/section selected so admins can add multiple fields to e.g. Certificates quickly
      const keepPlacement = draft.placement;
      const keepTarget = draft.targetSection;
      setDraft({
        ...emptyElementDraft(activeFormKey),
        placement: keepPlacement,
        targetSection: keepTarget,
      });
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save form element');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteElement = async (el: FormCustomElementDef) => {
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
      await loadAll();
      notifyFormCustomElementsUpdated(activeFormKey);
      setSuccessMessage(`Deleted "${el.label}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete form element');
    }
  };

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-5 text-sm text-amber-700 dark:text-amber-300">
        Only admin users can add or edit additional form sections and elements.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Multi-form switcher */}
      {!lockedFormKey && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Select target form">
          {CONFIGURABLE_FORMS.map((form) => {
            const elCount = elements.filter((el) => el.formKey === form.key && el.active).length;
            const secCount = sections.filter((s) => s.formKey === form.key && s.active).length;
            const selected = form.key === activeFormKey;
            return (
              <button
                key={form.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setSelectedFormKey(form.key);
                  resetDraft(form.key);
                  resetSectionDraft();
                  setSuccessMessage(null);
                }}
                className={selected ? 'app-btn-primary' : 'app-btn-secondary'}
              >
                <span>{form.label}</span>
                <span className="rounded-full bg-black/15 px-2 py-0.5 text-[11px] font-bold">
                  {secCount > 0 ? `${secCount}s · ${elCount}f` : elCount}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Sub-mode switcher: Separate Sections vs Form Elements */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Builder mode">
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'sections'}
            onClick={() => {
              setActiveSubTab('sections');
              setError(null);
            }}
            className={
              activeSubTab === 'sections'
                ? 'app-btn-primary !min-h-9 px-3.5 py-1.5 text-xs'
                : 'app-btn-secondary !min-h-9 px-3.5 py-1.5 text-xs'
            }
          >
            <FolderPlus className="h-3.5 w-3.5" />
            Separate Sections ({visibleSections.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'elements'}
            onClick={() => {
              setActiveSubTab('elements');
              setError(null);
            }}
            className={
              activeSubTab === 'elements'
                ? 'app-btn-primary !min-h-9 px-3.5 py-1.5 text-xs'
                : 'app-btn-secondary !min-h-9 px-3.5 py-1.5 text-xs'
            }
          >
            <Layers className="h-3.5 w-3.5" />
            Form Elements ({visibleElements.length})
          </button>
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

      {/* SUB-TAB 1: SEPARATE SECTIONS */}
      {activeSubTab === 'sections' && (
        <div className="space-y-5">
          <form onSubmit={handleSaveSection} noValidate className="app-surface space-y-4 p-5 md:p-6">
            <div>
              <h3 className="text-base font-semibold text-text-primary">
                {editingSectionId
                  ? `Edit Custom Section on ${formDef.label}`
                  : `Create Separate Section on ${formDef.label}`}
              </h3>
              <p className="mt-1 text-xs text-text-secondary">
                Separate sections appear right alongside the existing top tabs (e.g., Certificates, Trainings, Qualifications) and automatically get their own backend route.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField
                label="Section Name"
                htmlFor={`${idPrefix}-sec-label`}
                required
                hint={
                  sectionDraft.label.trim()
                    ? `Route key: /api/forms/${activeFormKey}/:id/sections/${sectionKeyFromLabel(sectionDraft.label)}`
                    : 'Appears as a tab alongside built-in sections'
                }
              >
                <input
                  id={`${idPrefix}-sec-label`}
                  type="text"
                  required
                  maxLength={60}
                  placeholder="Required — e.g. Certificates, Trainings, Qualifications"
                  value={sectionDraft.label}
                  onChange={(e) => setSectionDraft({ ...sectionDraft, label: e.target.value })}
                  className="app-control w-full px-3.5 py-2 text-sm"
                />
              </FormField>

              <FormField
                label="Section Mode"
                htmlFor={`${idPrefix}-sec-mode`}
                required
                hint={
                  sectionDraft.mode === 'repeatable'
                    ? 'Users can add multiple rows (ideal for Certificates, Trainings, Qualifications).'
                    : 'Single set of fields per record (ideal for Bank Info, Visa Details).'
                }
              >
                <select
                  id={`${idPrefix}-sec-mode`}
                  required
                  value={sectionDraft.mode}
                  onChange={(e) =>
                    setSectionDraft({
                      ...sectionDraft,
                      mode: e.target.value as CustomSectionMode,
                    })
                  }
                  className="app-control w-full px-3.5 py-2 text-sm"
                >
                  <option value="repeatable">Repeatable List (Multiple Entries)</option>
                  <option value="single">Single Form Section (One Set of Fields)</option>
                </select>
              </FormField>

              <FormField label="Section Description" htmlFor={`${idPrefix}-sec-desc`} className="md:col-span-2">
                <input
                  id={`${idPrefix}-sec-desc`}
                  type="text"
                  maxLength={200}
                  placeholder="e.g. Professional certificates, license numbers, issue & expiry dates"
                  value={sectionDraft.description}
                  onChange={(e) =>
                    setSectionDraft({ ...sectionDraft, description: e.target.value })
                  }
                  className="app-control w-full px-3.5 py-2 text-sm"
                />
              </FormField>

              <FormField label="Display Order" htmlFor={`${idPrefix}-sec-order`}>
                <input
                  id={`${idPrefix}-sec-order`}
                  type="number"
                  min="0"
                  placeholder="Auto (optional, e.g. 1, 2, 3)"
                  value={sectionDraft.order}
                  onChange={(e) => setSectionDraft({ ...sectionDraft, order: e.target.value })}
                  className="app-control w-full px-3.5 py-2 text-sm"
                />
              </FormField>

              <div className="flex items-end pb-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-text-primary">
                  <input
                    type="checkbox"
                    checked={sectionDraft.active}
                    onChange={(e) =>
                      setSectionDraft({ ...sectionDraft, active: e.target.checked })
                    }
                  />
                  <span>Active (visible on form)</span>
                </label>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={savingSection} className="app-btn-primary">
                <FolderPlus className="h-4 w-4" />
                {savingSection
                  ? 'Saving…'
                  : editingSectionId
                    ? 'Save Section'
                    : 'Create Section'}
              </button>
              {editingSectionId && (
                <button type="button" onClick={resetSectionDraft} className="app-btn-secondary">
                  Cancel Edit
                </button>
              )}
            </div>
          </form>

          {/* Existing Custom Sections List */}
          <div className="app-surface overflow-hidden">
            <div className="border-b border-primary-light bg-primary-slate px-4 py-3">
              <h4 className="app-form-label !mb-0">
                Separate Sections — {formDef.label} ({visibleSections.length})
              </h4>
            </div>
            {loading ? (
              <div className="flex justify-center py-8">
                <EpcoraSpinner size="md" label="Loading custom sections…" />
              </div>
            ) : visibleSections.length === 0 ? (
              <div className="p-6 text-center text-sm text-text-muted">
                No separate sections created for {formDef.label} yet. Create one above (e.g. Certificates, Trainings, Qualifications).
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="app-data-table min-w-full">
                  <thead>
                    <tr>
                      <th>Section / Route</th>
                      <th>Mode</th>
                      <th>Elements</th>
                      <th>Status</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleSections.map((sec) => {
                      const fieldCount = visibleElements.filter(
                        (el) => el.placement === 'section' && el.targetSection === sec.sectionKey
                      ).length;
                      return (
                        <tr key={sec._id}>
                          <td>
                            <div className="font-semibold text-text-primary">{sec.label}</div>
                            {sec.description && (
                              <div className="text-xs text-text-secondary">{sec.description}</div>
                            )}
                            <div className="mt-0.5 font-mono text-[11px] text-accent-teal">
                              /api/forms/{activeFormKey}/:id/sections/{sec.sectionKey}
                            </div>
                          </td>
                          <td>
                            <span className="app-badge">
                              {sec.mode === 'repeatable' ? 'Repeatable List' : 'Single Form'}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => {
                                setDraft((prev) => ({
                                  ...prev,
                                  placement: 'section',
                                  targetSection: sec.sectionKey,
                                }));
                                setActiveSubTab('elements');
                              }}
                              className="app-badge border-accent-teal/30 bg-accent-teal/10 text-accent-teal hover:bg-accent-teal/20"
                              title="Add elements to this section"
                            >
                              {fieldCount} {fieldCount === 1 ? 'element' : 'elements'} · + Add
                            </button>
                          </td>
                          <td>
                            <span
                              className={`app-badge ${
                                sec.active
                                  ? 'border-emerald-600/25 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300'
                                  : ''
                              }`}
                            >
                              {sec.active ? 'Active' : 'Hidden'}
                            </span>
                          </td>
                          <td className="text-right">
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => startEditSection(sec)}
                                className="app-btn-secondary !min-h-8 !p-2"
                                title="Edit section"
                                aria-label={`Edit ${sec.label}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteSection(sec)}
                                className="app-btn-danger !min-h-8 !p-2"
                                title="Delete section"
                                aria-label={`Delete ${sec.label}`}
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
      )}

      {/* SUB-TAB 2: FORM ELEMENTS */}
      {activeSubTab === 'elements' && (
        <div className="space-y-5">
          <form onSubmit={handleSubmitElement} noValidate className="app-surface space-y-5 p-5 md:p-6">
            <div>
              <h3 className="text-base font-semibold text-text-primary">
                {editingId ? `Edit Element on ${formDef.label}` : `Add Element to ${formDef.label}`}
              </h3>
              <p className="mt-1 text-xs text-text-secondary">
                Attach the element to an existing section or place it inside a separate custom section tab.
              </p>
            </div>

            {/* Placement selector */}
            <div className="rounded-xl border border-primary-light bg-primary-slate/45 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="app-form-label !mb-0">Element Placement</span>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('sections')}
                  className="text-xs font-semibold text-accent-teal hover:underline"
                >
                  + Create new separate section
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="flex flex-wrap gap-3">
                  <label className="app-control inline-flex cursor-pointer items-center gap-2 px-3.5 py-2 text-xs font-semibold text-text-primary">
                    <input
                      type="radio"
                      name={`${idPrefix}-placement`}
                      checked={draft.placement === 'existing'}
                      onChange={() =>
                        setDraft({
                          ...draft,
                          placement: 'existing',
                          targetSection: getDefaultBuiltInSectionId(activeFormKey),
                        })
                      }
                    />
                    <span>Attach to existing section</span>
                  </label>
                  <label className="app-control inline-flex cursor-pointer items-center gap-2 px-3.5 py-2 text-xs font-semibold text-text-primary">
                    <input
                      type="radio"
                      name={`${idPrefix}-placement`}
                      checked={draft.placement === 'section'}
                      onChange={() =>
                        setDraft({
                          ...draft,
                          placement: 'section',
                          targetSection: visibleSections[0]?.sectionKey ?? '',
                        })
                      }
                    />
                    <span>Separate custom section</span>
                  </label>
                </div>

                {draft.placement === 'existing' ? (
                  <FormField label="Target Built-In Section" htmlFor={`${idPrefix}-builtin-sec`} required>
                    <select
                      id={`${idPrefix}-builtin-sec`}
                      value={draft.targetSection}
                      onChange={(e) => setDraft({ ...draft, targetSection: e.target.value })}
                      className="app-control w-full px-3.5 py-2 text-sm"
                    >
                      {builtInSections.map((sec) => (
                        <option key={sec.id} value={sec.id}>
                          {sec.label}
                        </option>
                      ))}
                    </select>
                  </FormField>
                ) : (
                  <FormField
                    label="Target Separate Section"
                    htmlFor={`${idPrefix}-custom-sec`}
                    required
                    hint={
                      visibleSections.length === 0
                        ? 'No separate sections exist yet—click "+ Create new separate section" above first.'
                        : undefined
                    }
                  >
                    <select
                      id={`${idPrefix}-custom-sec`}
                      required
                      value={draft.targetSection}
                      data-empty={!draft.targetSection ? 'true' : undefined}
                      onChange={(e) => setDraft({ ...draft, targetSection: e.target.value })}
                      className="app-control w-full px-3.5 py-2 text-sm"
                    >
                      <option value="">Required — select custom section...</option>
                      {visibleSections.map((sec) => (
                        <option key={sec._id} value={sec.sectionKey}>
                          {sec.label} ({sec.mode === 'repeatable' ? 'Repeatable' : 'Single'})
                        </option>
                      ))}
                    </select>
                  </FormField>
                )}
              </div>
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
                  placeholder="Required — e.g. Certificate Name, Issued By, Perpetual"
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
                        ? 'e.g. Select option...'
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
                        ? 'Required — e.g.\nISO 9001\nNEBOSH\nOSHA'
                        : 'Required — e.g.\nTime-Limited\nPerpetual / Lifelong'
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
                      placeholder="e.g. Perpetual / Lifelong"
                      value={draft.toggleOnLabel}
                      onChange={(e) => setDraft({ ...draft, toggleOnLabel: e.target.value })}
                      className="app-control w-full px-3.5 py-2 text-sm"
                    />
                  </FormField>
                  <FormField label="Toggle OFF Label" htmlFor={`${idPrefix}-off-label`}>
                    <input
                      id={`${idPrefix}-off-label`}
                      type="text"
                      placeholder="e.g. Has Expiry Date"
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
                    Mandatory applies on create (and on each added entry in repeatable sections); format/range rules always validate filled values.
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
                <button type="button" onClick={() => resetDraft()} className="app-btn-secondary">
                  Cancel Edit
                </button>
              )}
            </div>
          </form>

          {/* Existing Elements List */}
          <div className="app-surface overflow-hidden">
            <div className="border-b border-primary-light bg-primary-slate px-4 py-3">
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
                      <th>Section</th>
                      <th>Type</th>
                      <th>Values / Toggle</th>
                      <th>Validation</th>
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
                            <span
                              className={`app-badge ${
                                el.placement === 'section'
                                  ? 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300'
                                  : ''
                              }`}
                            >
                              {el.placement === 'section' ? 'Tab: ' : ''}
                              {resolvePlacementLabel(el)}
                            </span>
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
                          <td className="text-right">
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => startEditElement(el)}
                                className="app-btn-secondary !min-h-8 !p-2"
                                title="Edit element"
                                aria-label={`Edit ${el.label}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteElement(el)}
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
      )}
    </div>
  );
}

/**
 * Admin-only button that opens the Additional Form Elements & Sections builder modal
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
        title="Add separate sections or form elements"
      >
        <PlusSquare className="h-3.5 w-3.5" aria-hidden="true" />
        Sections &amp; Elements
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
                Manage Sections &amp; Form Elements
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="app-btn-secondary !min-h-9 !p-2"
                aria-label="Close sections and form elements configuration"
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
