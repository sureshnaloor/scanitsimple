'use client';
import { useState, useEffect, useMemo } from 'react';
import { PencilIcon, TrashIcon, PlusIcon, AdjustmentsHorizontalIcon } from '@heroicons/react/24/outline';

import PageHeader from '@/app/components/PageHeader';
import { adminPageStyles } from '@/lib/adminPageStyles';
import { FormMandatoryFieldsEditor } from '@/components/admin/FormMandatoryFieldsEditor';
import { FormAdditionalElementsEditor } from '@/components/admin/FormAdditionalElementsEditor';
import { AdminGate } from '@/components/access/AdminGate';
import {
  FIELD_SCOPES,
  CUSTOM_FIELD_ENTITIES,
  INPUT_TYPES,
  MASTER_SOURCES,
  CustomFieldScope,
  CustomFieldInputType,
} from '@/lib/custom-fields';
import EpcoraSpinner from '@/app/components/EpcoraSpinner';

interface CustomFieldDef {
  _id: string;
  scope: CustomFieldScope;
  entity: string;
  label: string;
  fieldKey: string;
  inputType: CustomFieldInputType;
  masterSource: string | null;
  options: string[];
  active: boolean;
}

interface DefForm {
  scope: CustomFieldScope;
  entity: string;
  label: string;
  inputType: CustomFieldInputType;
  masterSource: string;
  optionsText: string; // comma separated, for radio
}

interface CustomMaster {
  _id: string;
  name: string;
  key: string;
  values: string[];
}

const EMPTY_FORM: DefForm = {
  scope: 'basic',
  entity: 'fixedasset',
  label: '',
  inputType: 'text',
  masterSource: '',
  optionsText: '',
};

function entityLabel(value: string): string {
  for (const group of Object.values(CUSTOM_FIELD_ENTITIES)) {
    const found = group.find((e) => e.value === value);
    if (found) return found.label;
  }
  return value;
}

function scopeLabel(value: string): string {
  return FIELD_SCOPES.find((s) => s.value === value)?.label ?? value;
}

function inputTypeLabel(value: string): string {
  return INPUT_TYPES.find((t) => t.value === value)?.label ?? value;
}

export default function CustomFieldsManagement() {
  const [activeTab, setActiveTab] = useState<'fields' | 'masters' | 'mandatory' | 'elements'>('fields');
  
  // Custom Fields States
  const [defs, setDefs] = useState<CustomFieldDef[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<DefForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterScope, setFilterScope] = useState<string>('');
  const [saving, setSaving] = useState(false);

  // Custom Masters States
  const [customMasters, setCustomMasters] = useState<CustomMaster[]>([]);
  const [masterForm, setMasterForm] = useState({ name: '', valuesText: '' });
  const [editingMasterId, setEditingMasterId] = useState<string | null>(null);
  const [savingMaster, setSavingMaster] = useState(false);
  const [masterError, setMasterError] = useState<string | null>(null);

  const entities = useMemo(() => CUSTOM_FIELD_ENTITIES[form.scope], [form.scope]);

  const fetchDefs = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/customfielddefs');
      if (!response.ok) throw new Error('Failed to fetch field definitions');
      const data = await response.json();
      setDefs(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching field definitions:', err);
      setError('Failed to load field definitions');
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomMasters = async () => {
    try {
      const response = await fetch('/api/custom-masters');
      if (response.ok) {
        const data = await response.json();
        setCustomMasters(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Error fetching custom masters:', err);
    }
  };

  useEffect(() => {
    fetchDefs();
    fetchCustomMasters();
  }, []);

  const masterSourceLabel = (value: string | null): string => {
    if (!value) return '—';
    const found = MASTER_SOURCES.find((s) => s.value === value);
    if (found) return found.label;
    const custom = customMasters.find((cm) => cm.key === value);
    if (custom) return `Custom Master: ${custom.name}`;
    return value;
  };

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const startEdit = (def: CustomFieldDef) => {
    setEditingId(def._id);
    setForm({
      scope: def.scope,
      entity: def.entity,
      label: def.label,
      inputType: def.inputType,
      masterSource: def.masterSource ?? '',
      optionsText: (def.options ?? []).join(', '),
    });
  };

  const handleSubmit = async () => {
    setError(null);

    if (!form.label.trim()) {
      setError('Label is required');
      return;
    }
    if (form.inputType === 'master-select' && !form.masterSource) {
      setError('Choose which master data the dropdown should use');
      return;
    }
    const options =
      form.inputType === 'radio'
        ? form.optionsText
            .split(',')
            .map((o) => o.trim())
            .filter(Boolean)
        : [];
    if (form.inputType === 'radio' && options.length < 2) {
      setError('Radio fields need at least two options (comma separated)');
      return;
    }

    const payload = {
      scope: form.scope,
      entity: form.entity,
      label: form.label.trim(),
      inputType: form.inputType,
      masterSource: form.inputType === 'master-select' ? form.masterSource : null,
      options,
    };

    try {
      setSaving(true);
      const response = await fetch(
        editingId ? `/api/customfielddefs/${editingId}` : '/api/customfielddefs',
        {
          method: editingId ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data?.error || 'Failed to save field definition');
      }
      await fetchDefs();
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save field definition');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this field definition? Values already stored for it will remain on records.')) return;
    try {
      const response = await fetch(`/api/customfielddefs/${id}`, { method: 'DELETE' });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data?.error || 'Failed to delete field definition');
      }
      await fetchDefs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete field definition');
    }
  };

  // Custom Masters handlers
  const resetMasterForm = () => {
    setMasterForm({ name: '', valuesText: '' });
    setEditingMasterId(null);
    setMasterError(null);
  };

  const startMasterEdit = (cm: CustomMaster) => {
    setEditingMasterId(cm._id);
    setMasterForm({
      name: cm.name,
      valuesText: cm.values.join('\n')
    });
  };

  const handleMasterSubmit = async () => {
    setMasterError(null);
    if (!masterForm.name.trim()) {
      setMasterError('Name is required');
      return;
    }

    const values = masterForm.valuesText
      .split('\n')
      .map((v) => v.trim())
      .filter(Boolean);

    if (values.length === 0) {
      setMasterError('At least one value option is required');
      return;
    }

    try {
      setSavingMaster(true);
      const payload = {
        name: masterForm.name.trim(),
        values
      };

      const url = editingMasterId 
        ? `/api/custom-masters/${editingMasterId}` 
        : '/api/custom-masters';

      const response = await fetch(url, {
        method: editingMasterId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data?.error || 'Failed to save custom master list');
      }

      await fetchCustomMasters();
      resetMasterForm();
    } catch (err: any) {
      setMasterError(err.message || 'Failed to save custom master list');
    } finally {
      setSavingMaster(false);
    }
  };

  const handleMasterDelete = async (id: string) => {
    if (!confirm('Delete this custom master list? Fields using this master dropdown will lose their source items.')) return;
    try {
      const response = await fetch(`/api/custom-masters/${id}`, { method: 'DELETE' });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data?.error || 'Failed to delete custom master list');
      }
      await fetchCustomMasters();
    } catch (err: any) {
      alert(err.message || 'Failed to delete custom master list');
    }
  };

  const visibleDefs = filterScope ? defs.filter((d) => d.scope === filterScope) : defs;

  const inputClass = 'app-control w-full px-3.5 py-2.5 text-sm placeholder:text-text-muted';
  const styles = adminPageStyles;

  return (
    <div className={styles.bg}>
      <div className="app-page-container max-w-7xl">
        <PageHeader
          eyebrow="Administration"
          title="Custom fields & masters"
          description="Define field schema metadata and reusable dropdown lists for countries, companies, tags, and other business data."
          icon={AdjustmentsHorizontalIcon}
          actions={
            <div className="flex flex-wrap gap-2" aria-label="Custom field configuration">
              <button
                type="button"
                onClick={() => setActiveTab('fields')}
                className={activeTab === 'fields' ? styles.button : styles.buttonSecondary}
                aria-pressed={activeTab === 'fields'}
              >
                Custom Fields Schema
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('masters')}
                className={activeTab === 'masters' ? styles.button : styles.buttonSecondary}
                aria-pressed={activeTab === 'masters'}
              >
                Custom Master Lists
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('mandatory')}
                className={activeTab === 'mandatory' ? styles.button : styles.buttonSecondary}
                aria-pressed={activeTab === 'mandatory'}
              >
                Mandatory Fields
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('elements')}
                className={activeTab === 'elements' ? styles.button : styles.buttonSecondary}
                aria-pressed={activeTab === 'elements'}
              >
                Additional Elements
              </button>
            </div>
          }
        />

        <div>

          {/* TAB 1: CUSTOM FIELDS SCHEMA */}
          {activeTab === 'fields' && (
            <div>
              {error && (
                <div className="mb-6 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-300">
                  {error}
                </div>
              )}

              {/* Add / Edit form */}
              <div className={`${styles.card} mb-8 p-5 md:p-6`}>
                <h2 className={`mb-4 text-lg font-semibold ${styles.text}`}>
                  {editingId ? 'Edit Field Definition' : 'Add New Custom Field'}
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                  <div className="flex flex-col">
                    <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                      Data Group
                    </label>
                    <select
                      value={form.scope}
                      onChange={(e) => {
                        const scope = e.target.value as CustomFieldScope;
                        setForm((prev) => ({
                          ...prev,
                          scope,
                          entity: CUSTOM_FIELD_ENTITIES[scope][0].value,
                        }));
                      }}
                      className={`w-full ${inputClass}`}
                    >
                      {FIELD_SCOPES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col">
                    <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                      Applies To
                    </label>
                    <select
                      value={form.entity}
                      onChange={(e) => setForm((prev) => ({ ...prev, entity: e.target.value }))}
                      className={`w-full ${inputClass}`}
                    >
                      {entities.map((ent) => (
                        <option key={ent.value} value={ent.value}>
                          {ent.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col">
                    <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                      Field Label
                    </label>
                    <input
                      type="text"
                      value={form.label}
                      onChange={(e) => setForm((prev) => ({ ...prev, label: e.target.value }))}
                      placeholder="e.g. Warranty Provider"
                      className={`w-full ${inputClass}`}
                    />
                  </div>

                  <div className="flex flex-col">
                    <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                      Input Type
                    </label>
                    <select
                      value={form.inputType}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          inputType: e.target.value as CustomFieldInputType,
                        }))
                      }
                      className={`w-full ${inputClass}`}
                    >
                      {INPUT_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {form.inputType === 'master-select' && (
                    <div className="flex flex-col">
                      <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                        Master Data Source
                      </label>
                      <select
                        value={form.masterSource}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, masterSource: e.target.value }))
                        }
                        className={`w-full ${inputClass}`}
                      >
                        <option value="">Select master data source…</option>
                        <optgroup label="System Master Data">
                          {MASTER_SOURCES.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </optgroup>
                        {customMasters.length > 0 && (
                          <optgroup label="Custom Admin Master Lists">
                            {customMasters.map((cm) => (
                              <option key={cm.key} value={cm.key}>
                                {cm.name} ({cm.values.length} items)
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </div>
                  )}

                  {form.inputType === 'radio' && (
                    <div className="md:col-span-2 flex flex-col">
                      <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                        Options (comma separated)
                      </label>
                      <input
                        type="text"
                        value={form.optionsText}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, optionsText: e.target.value }))
                        }
                        placeholder="e.g. Good, Fair, Poor"
                        className={`w-full ${inputClass}`}
                      />
                    </div>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={handleSubmit}
                    disabled={saving}
                    className={styles.button}
                  >
                    <PlusIcon className="h-4 w-4" />
                    {editingId ? 'Save Changes' : 'Add Field'}
                  </button>
                  {editingId && (
                    <button
                      onClick={resetForm}
                      className={styles.buttonSecondary}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              {/* Filter */}
              <div className="mb-5 flex flex-wrap gap-2" aria-label="Filter fields by data group">
                <button
                  type="button"
                  onClick={() => setFilterScope('')}
                  className={`${filterScope === '' ? styles.button : styles.buttonSecondary} !min-h-9 px-3 py-1.5 text-xs`}
                  aria-pressed={filterScope === ''}
                >
                  All
                </button>
                {FIELD_SCOPES.map((s) => (
                  <button
                    type="button"
                    key={s.value}
                    onClick={() => setFilterScope(s.value)}
                    className={`${filterScope === s.value ? styles.button : styles.buttonSecondary} !min-h-9 px-3 py-1.5 text-xs`}
                    aria-pressed={filterScope === s.value}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {/* Definitions table */}
              {loading ? (
                <div className="flex justify-center py-10"><EpcoraSpinner size="lg" label="Loading schema data…" /></div>
              ) : visibleDefs.length === 0 ? (
                <div className="py-10 text-center text-sm text-text-muted">
                  No custom fields defined yet. Use the form above to add one.
                </div>
              ) : (
                <div className={`${styles.card} overflow-x-auto`}>
                  <table className="app-data-table min-w-full">
                    <thead className="bg-primary-slate">
                      <tr className="text-left text-xs font-semibold uppercase tracking-wider text-text-secondary">
                        <th className="px-4 py-3">Label</th>
                        <th className="px-4 py-3">Data Group</th>
                        <th className="px-4 py-3">Applies To</th>
                        <th className="px-4 py-3">Field Type</th>
                        <th className="px-4 py-3">Source / Options</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-primary-light bg-transparent">
                      {visibleDefs.map((def) => (
                        <tr key={def._id} className="text-text-primary transition-colors hover:bg-primary-slate">
                          <td className="px-4 py-3 font-semibold">{def.label}</td>
                          <td className="px-4 py-3 text-text-secondary">{scopeLabel(def.scope)}</td>
                          <td className="px-4 py-3 text-text-secondary">{entityLabel(def.entity)}</td>
                          <td className="px-4 py-3 text-text-secondary">
                            <span className="app-badge border-accent-teal/25 bg-accent-teal/10 text-accent-teal">
                              {inputTypeLabel(def.inputType)}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-text-secondary">
                            {def.inputType === 'master-select'
                              ? masterSourceLabel(def.masterSource)
                              : def.inputType === 'radio'
                              ? (def.options ?? []).join(', ')
                              : '—'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-3">
                              <button
                                onClick={() => startEdit(def)}
                                title="Edit field definition"
                                className={`${styles.buttonSecondary} !min-h-9 !p-2`}
                              >
                                <PencilIcon className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => handleDelete(def._id)}
                                title="Delete field definition"
                                className={`${styles.buttonDanger} !min-h-9 !p-2`}
                              >
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: CUSTOM MASTER LISTS */}
          {activeTab === 'masters' && (
            <div>
              {masterError && (
                <div className="mb-6 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-300">
                  {masterError}
                </div>
              )}

              {/* Master Creation Form */}
              <div className={`${styles.card} mb-8 p-5 md:p-6`}>
                <h2 className={`mb-4 text-lg font-semibold ${styles.text}`}>
                  {editingMasterId ? 'Edit Custom Master List' : 'Create New Master List (Country, Company, etc.)'}
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div className="flex flex-col">
                    <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                      Master List Name
                    </label>
                    <input
                      type="text"
                      value={masterForm.name}
                      onChange={(e) => setMasterForm((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g. Country"
                      className={`w-full ${inputClass}`}
                    />
                    <span className="mt-1.5 text-xs text-text-muted">
                      This defines the custom list name which will show in Master data source dropdown.
                    </span>
                  </div>

                  <div className="flex flex-col">
                    <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                      Dropdown Option Values (one value per line)
                    </label>
                    <textarea
                      value={masterForm.valuesText}
                      onChange={(e) => setMasterForm((prev) => ({ ...prev, valuesText: e.target.value }))}
                      placeholder="Saudi Arabia&#10;United Arab Emirates&#10;Qatar&#10;Bahrain"
                      rows={5}
                      className={`w-full ${inputClass}`}
                    />
                    <span className="mt-1.5 text-xs text-text-muted">
                      Press enter to write each item on a separate line.
                    </span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={handleMasterSubmit}
                    disabled={savingMaster}
                    className={styles.button}
                  >
                    <PlusIcon className="h-4 w-4" />
                    {editingMasterId ? 'Save List' : 'Create List'}
                  </button>
                  {editingMasterId && (
                    <button
                      onClick={resetMasterForm}
                      className={styles.buttonSecondary}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              {/* Master lists table */}
              {customMasters.length === 0 ? (
                <div className="py-10 text-center text-sm text-text-muted">
                  No custom master lists created yet. Fill the form above to add Countries, Companies, etc.
                </div>
              ) : (
                <div className={`${styles.card} overflow-x-auto`}>
                  <table className="app-data-table min-w-full">
                    <thead className="bg-primary-slate">
                      <tr className="text-left text-xs font-semibold uppercase tracking-wider text-text-secondary">
                        <th className="px-4 py-3">List Name</th>
                        <th className="px-4 py-3">Internal Identifier (Key)</th>
                        <th className="px-4 py-3">Item Count</th>
                        <th className="px-4 py-3">Options List Preview</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-primary-light bg-transparent">
                      {customMasters.map((cm) => (
                        <tr key={cm._id} className="text-text-primary transition-colors hover:bg-primary-slate">
                          <td className="px-4 py-3 font-semibold">{cm.name}</td>
                          <td className="px-4 py-3 font-mono text-xs text-accent-teal">{cm.key}</td>
                          <td className="px-4 py-3">
                            <span className="app-badge">
                              {cm.values.length} items
                            </span>
                          </td>
                          <td className="px-4 py-3 text-text-secondary max-w-sm truncate" title={cm.values.join(', ')}>
                            {cm.values.join(', ')}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-3">
                              <button
                                onClick={() => startMasterEdit(cm)}
                                title="Edit master list details"
                                className={`${styles.buttonSecondary} !min-h-9 !p-2`}
                              >
                                <PencilIcon className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => handleMasterDelete(cm._id)}
                                title="Delete master list"
                                className={`${styles.buttonDanger} !min-h-9 !p-2`}
                              >
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: MANDATORY FORM FIELDS */}
          {activeTab === 'mandatory' && (
            <AdminGate>
              <FormMandatoryFieldsEditor />
            </AdminGate>
          )}

          {/* TAB 4: ADDITIONAL FORM ELEMENTS */}
          {activeTab === 'elements' && (
            <AdminGate>
              <FormAdditionalElementsEditor />
            </AdminGate>
          )}
        </div>
      </div>
    </div>
  );
}
