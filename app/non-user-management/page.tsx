'use client';

import { useState, useEffect } from 'react';
import { Pencil, Trash2, Plus, Upload, Download, Search } from 'lucide-react';
import { NonUser, NonUserFormData, NonUserCategory } from '@/types/non-user';
import { useAppTheme } from '@/app/contexts/ThemeContext';
import ThemedPageShell from '@/app/components/ThemedPageShell';
import { AdminGate } from '@/components/access/AdminGate';
import EpcoraSpinner from '@/app/components/EpcoraSpinner';
import { FormField } from '@/components/ui/form-field';
import { useFormFieldRules } from '@/lib/use-form-field-rules';
import { FormMandatoryFieldsButton } from '@/components/admin/FormMandatoryFieldsEditor';
import { useFormCustomElements } from '@/lib/use-form-custom-elements';
import { FormAdditionalElementsButton } from '@/components/admin/FormAdditionalElementsEditor';
import { DynamicFormElements } from '@/components/forms/DynamicFormElements';
import { DynamicSectionPanel } from '@/components/forms/DynamicSectionPanel';
import { FormSectionTabs } from '@/components/forms/FormSectionTabs';

const CATEGORIES: NonUserCategory[] = [
  'Visitor',
  'Rental Employee',
  'Client',
  'Contractor',
  'Other',
];

export default function NonUserManagementPage() {
  return (
    <AdminGate>
      <NonUserManagementContent />
    </AdminGate>
  );
}

function NonUserManagementContent() {
  const { theme } = useAppTheme();
  const isLight = theme === 'light';

  const [nonUsers, setNonUsers] = useState<NonUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'list' | 'create' | 'bulk'>('list');
  const [editingItem, setEditingItem] = useState<NonUser | null>(null);

  // Form State
  const [formData, setFormData] = useState<NonUserFormData>({
    fullName: '',
    nationalId: '',
    serialNumber: '',
    passportNumber: '',
    address: '',
    phone: '',
    email: '',
    category: '',
    active: 'Y',
    customFields: {},
    customSections: {},
  });
  const [activeSection, setActiveSection] = useState<string>('main');
  const [formError, setFormError] = useState<string | null>(null);
  const [customFieldErrors, setCustomFieldErrors] = useState<Record<string, string>>({});
  const [customSectionErrors, setCustomSectionErrors] = useState<
    Record<string, Record<string, string>>
  >({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { isRequired: isRuleRequired, getMissingFields } = useFormFieldRules('non-user');
  const {
    existingElements,
    sections: customSections,
    getElementsForCustomSection,
    validateValues: validateCustomElements,
    validateSections: validateCustomSections,
  } = useFormCustomElements('non-user');
  const activeCustomSection = customSections.find((s) => s.sectionKey === activeSection);

  const isFieldRequired = (key: keyof NonUserFormData): boolean => {
    if (key === 'fullName') return true;
    return !editingItem && isRuleRequired(key);
  };

  const ph = (key: keyof NonUserFormData, optionalText: string, requiredText?: string): string => {
    if (!isFieldRequired(key)) return optionalText;
    if (requiredText) return requiredText;
    const lowered = optionalText.charAt(0).toLowerCase() + optionalText.slice(1);
    return `Required — ${lowered}`;
  };

  // Bulk Upload State
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [bulkMessage, setBulkMessage] = useState<string | null>(null);
  const [isBulkUploading, setIsBulkUploading] = useState(false);

  useEffect(() => {
    fetchNonUsers();
  }, []);

  const fetchNonUsers = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/non-users?limit=200');
      const data = await res.json();
      if (data.success && data.data?.records) {
        setNonUsers(data.data.records);
      } else {
        setNonUsers([]);
      }
    } catch (err) {
      console.error('Failed to fetch non-users:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!formData.fullName.trim()) {
      setFormError('Full name is required');
      return;
    }
    if (!editingItem) {
      const missing = getMissingFields(formData as unknown as Record<string, unknown>);
      if (missing.length > 0) {
        setActiveSection('main');
        setFormError(
          `Please fill in all mandatory fields: ${missing.map((field) => field.label).join(', ')}`
        );
        return;
      }
    }
    setCustomFieldErrors({});
    setCustomSectionErrors({});
    const customCheck = validateCustomElements(formData.customFields, !editingItem);
    if (customCheck.error) {
      setActiveSection('main');
      setCustomFieldErrors(customCheck.fieldErrors);
      setFormError(customCheck.error);
      return;
    }
    const sectionsCheck = validateCustomSections(formData.customSections, !editingItem);
    if (sectionsCheck.error) {
      setCustomSectionErrors(sectionsCheck.sectionErrors);
      setFormError(sectionsCheck.error);
      const firstErrSec = Object.keys(sectionsCheck.sectionErrors)[0];
      if (firstErrSec) setActiveSection(firstErrSec);
      return;
    }

    try {
      setIsSubmitting(true);
      const url = editingItem?._id ? `/api/non-users/${editingItem._id}` : '/api/non-users';
      const method = editingItem?._id ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          customFields: customCheck.sanitized,
          customSections: sectionsCheck.sanitized,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save record');
      }

      // Reset form
      setFormData({
        fullName: '',
        nationalId: '',
        serialNumber: '',
        passportNumber: '',
        address: '',
        phone: '',
        email: '',
        category: '',
        active: 'Y',
        customFields: {},
        customSections: {},
      });
      setActiveSection('main');
      setEditingItem(null);
      setActiveTab('list');
      fetchNonUsers();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Error saving record');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditClick = (item: NonUser) => {
    setEditingItem(item);
    setFormData({
      fullName: item.fullName || '',
      nationalId: item.nationalId || '',
      serialNumber: item.serialNumber || '',
      passportNumber: item.passportNumber || '',
      address: item.address || '',
      phone: item.phone || '',
      email: item.email || '',
      category: item.category || 'Visitor',
      active: item.active || 'Y',
      customFields: item.customFields ?? {},
      customSections: item.customSections ?? {},
    });
    setActiveSection('main');
    setCustomFieldErrors({});
    setCustomSectionErrors({});
    setActiveTab('create');
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this non-user record?')) return;
    try {
      const res = await fetch(`/api/non-users/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error || 'Failed to delete record');
        return;
      }
      fetchNonUsers();
    } catch {
      alert('Error deleting record');
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const res = await fetch('/api/non-users/template');
      if (!res.ok) throw new Error('Failed to download template');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'non_user_bulk_template.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      alert('Failed to download template');
    }
  };

  const handleBulkSubmit = async () => {
    if (!bulkFile) return;
    try {
      setIsBulkUploading(true);
      setBulkMessage(null);
      const fd = new FormData();
      fd.append('file', bulkFile);

      const res = await fetch('/api/non-users/bulk-import', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Bulk upload failed');
      }

      setBulkMessage(data.message);
      setBulkFile(null);
      fetchNonUsers();
    } catch (e) {
      setBulkMessage(e instanceof Error ? e.message : 'Bulk upload failed');
    } finally {
      setIsBulkUploading(false);
    }
  };

  // Filtered List
  const filteredNonUsers = nonUsers.filter((item) => {
    const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
    const q = searchTerm.toLowerCase().trim();
    if (!q) return matchesCategory;

    const matchesQuery =
      item.fullName?.toLowerCase().includes(q) ||
      item.nationalId?.toLowerCase().includes(q) ||
      item.serialNumber?.toLowerCase().includes(q) ||
      item.passportNumber?.toLowerCase().includes(q) ||
      item.phone?.toLowerCase().includes(q) ||
      item.email?.toLowerCase().includes(q);

    return matchesCategory && matchesQuery;
  });

  return (
    <ThemedPageShell>
      <div className="space-y-6">
        {/* Page Header */}
        <div>
          <h1 className={`text-2xl font-bold ${isLight ? 'text-slate-800' : 'text-white'}`}>
            Non-User Master (Non-Employees)
          </h1>
          <p className={`mt-1 text-sm ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
            Manage non-employee users such as visitors, rental employees, clients, and contractors who use assets or equipment.
          </p>
        </div>
        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-700/50 pb-3">
          <div className="flex gap-2">
            <button
              onClick={() => {
                setActiveTab('list');
                setEditingItem(null);
              }}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                activeTab === 'list'
                  ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30'
                  : isLight
                  ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Non-Users List ({filteredNonUsers.length})
            </button>
            <button
              onClick={() => {
                setActiveTab('create');
                if (!editingItem) {
                  setFormData({
                    fullName: '',
                    nationalId: '',
                    serialNumber: '',
                    passportNumber: '',
                    address: '',
                    phone: '',
                    email: '',
                    category: '',
                    active: 'Y',
                    customFields: {},
                    customSections: {},
                  });
                  setActiveSection('main');
                }
              }}
              className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                activeTab === 'create'
                  ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30'
                  : isLight
                  ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Plus className="h-4 w-4" />
              {editingItem ? 'Edit Non-User' : 'Add New Non-User'}
            </button>
            <button
              onClick={() => setActiveTab('bulk')}
              className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                activeTab === 'bulk'
                  ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30'
                  : isLight
                  ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Upload className="h-4 w-4" />
              Bulk Import
            </button>
          </div>
        </div>

        {/* Tab Content: LIST */}
        {activeTab === 'list' && (
          <div className="space-y-4">
            {/* Search and Category Filter */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="relative sm:col-span-2">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by full name, National ID, serial number, passport, or phone..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className={`w-full pl-9 pr-4 py-2 text-sm rounded-lg border transition-colors ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-900 focus:border-cyan-500'
                      : 'bg-slate-900 border-slate-700 text-slate-100 focus:border-cyan-400'
                  }`}
                />
              </div>
              <div>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className={`w-full px-3 py-2 text-sm rounded-lg border transition-colors ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-900'
                      : 'bg-slate-900 border-slate-700 text-slate-100'
                  }`}
                >
                  <option value="all">All Categories</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Table */}
            {loading ? (
              <div className="flex justify-center py-12"><EpcoraSpinner size="lg" label="Loading non-user master records…" /></div>
            ) : filteredNonUsers.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-sm">
                No non-user records found. Click &quot;Add New Non-User&quot; to create one.
              </div>
            ) : (
              <div
                className={`rounded-xl border overflow-hidden ${
                  isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-900/80 border-slate-800'
                }`}
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead
                      className={`border-b text-xs font-semibold uppercase tracking-wider ${
                        isLight
                          ? 'bg-slate-50 border-slate-200 text-slate-600'
                          : 'bg-slate-800/60 border-slate-700/80 text-slate-400'
                      }`}
                    >
                      <tr>
                        <th className="px-4 py-3">Full Name</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">National ID</th>
                        <th className="px-4 py-3">Company Serial No</th>
                        <th className="px-4 py-3">Passport No</th>
                        <th className="px-4 py-3">Phone</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody
                      className={`divide-y ${
                        isLight ? 'divide-slate-200 text-slate-800' : 'divide-slate-800 text-slate-200'
                      }`}
                    >
                      {filteredNonUsers.map((item) => (
                        <tr
                          key={item._id}
                          className={`transition-colors ${
                            isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="px-4 py-3 font-medium text-cyan-400">{item.fullName}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block px-2 py-0.5 text-xs font-semibold rounded ${
                                isLight
                                  ? 'bg-cyan-100 text-cyan-800'
                                  : 'bg-cyan-900/40 text-cyan-300 border border-cyan-700/50'
                              }`}
                            >
                              {item.category || 'Visitor'}
                            </span>
                          </td>
                          <td className="px-4 py-3">{item.nationalId || '—'}</td>
                          <td className="px-4 py-3">{item.serialNumber || '—'}</td>
                          <td className="px-4 py-3">{item.passportNumber || '—'}</td>
                          <td className="px-4 py-3">{item.phone || '—'}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2 py-0.5 text-xs rounded-full ${
                                item.active === 'N'
                                  ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                                  : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                              }`}
                            >
                              {item.active === 'N' ? 'Inactive' : 'Active'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right space-x-2">
                            <button
                              onClick={() => handleEditClick(item)}
                              className="p-1.5 rounded text-cyan-400 hover:bg-cyan-950/40 transition-colors"
                              title="Edit"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => item._id && handleDelete(item._id)}
                              className="p-1.5 rounded text-rose-400 hover:bg-rose-950/40 transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab Content: CREATE / EDIT FORM */}
        {activeTab === 'create' && (
          <div className="app-surface p-6 max-w-3xl">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-semibold text-accent-teal">
                {editingItem ? 'Edit Non-User Record' : 'Create Non-User Record'}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <FormMandatoryFieldsButton formKey="non-user" />
                <FormAdditionalElementsButton formKey="non-user" />
              </div>
            </div>

            {formError && (
              <div
                role="alert"
                className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-sm font-medium"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateOrUpdate} noValidate={!editingItem} className="space-y-4">
              <FormSectionTabs
                mainLabel="Non-User Details"
                sections={customSections}
                activeTab={activeSection}
                onTabChange={setActiveSection}
                sectionValues={formData.customSections ?? {}}
              />
              {activeCustomSection ? (
                <DynamicSectionPanel
                  section={activeCustomSection}
                  elements={getElementsForCustomSection(activeCustomSection.sectionKey)}
                  value={formData.customSections?.[activeCustomSection.sectionKey]}
                  onChange={(nextVal) => {
                    setCustomSectionErrors({});
                    setFormError(null);
                    setFormData({
                      ...formData,
                      customSections: {
                        ...(formData.customSections ?? {}),
                        [activeCustomSection.sectionKey]: nextVal,
                      },
                    });
                  }}
                  enforceRequired={!editingItem}
                  fieldErrors={customSectionErrors[activeCustomSection.sectionKey]}
                />
              ) : (
                <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField label="Full Name" htmlFor="nu-fullname" required>
                  <input
                    id="nu-fullname"
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) => {
                      setFormError(null);
                      setFormData({ ...formData, fullName: e.target.value });
                    }}
                    placeholder="Required — enter full name"
                    autoComplete="name"
                    className="app-control w-full px-3.5 py-2 text-sm"
                  />
                </FormField>

                <FormField label="Category" htmlFor="nu-category" required={isFieldRequired('category')}>
                  <select
                    id="nu-category"
                    value={formData.category}
                    required={isFieldRequired('category')}
                    data-required={isFieldRequired('category') ? 'true' : undefined}
                    data-empty={!formData.category ? 'true' : undefined}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value as NonUserCategory })}
                    className="app-control w-full px-3.5 py-2 text-sm"
                  >
                    <option value="">
                      {isFieldRequired('category') ? 'Required — select category...' : 'Select category...'}
                    </option>
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="National ID / Iqama" htmlFor="nu-national-id" required={isFieldRequired('nationalId')}>
                  <input
                    id="nu-national-id"
                    type="text"
                    required={isFieldRequired('nationalId')}
                    value={formData.nationalId}
                    onChange={(e) => setFormData({ ...formData, nationalId: e.target.value })}
                    placeholder={ph('nationalId', 'e.g. 1098765432', 'Required — enter National ID / Iqama')}
                    autoCorrect="off"
                    spellCheck={false}
                    className="app-control w-full px-3.5 py-2 text-sm"
                  />
                </FormField>

                <FormField label="Company Serial Number" htmlFor="nu-serial" required={isFieldRequired('serialNumber')}>
                  <input
                    id="nu-serial"
                    type="text"
                    required={isFieldRequired('serialNumber')}
                    value={formData.serialNumber}
                    onChange={(e) => setFormData({ ...formData, serialNumber: e.target.value })}
                    placeholder={ph('serialNumber', 'e.g. SN-99482', 'Required — enter company serial number')}
                    autoCorrect="off"
                    spellCheck={false}
                    className="app-control w-full px-3.5 py-2 text-sm"
                  />
                </FormField>

                <FormField label="Passport Number" htmlFor="nu-passport" required={isFieldRequired('passportNumber')}>
                  <input
                    id="nu-passport"
                    type="text"
                    required={isFieldRequired('passportNumber')}
                    value={formData.passportNumber}
                    onChange={(e) => setFormData({ ...formData, passportNumber: e.target.value })}
                    placeholder={ph('passportNumber', 'e.g. N9876543', 'Required — enter passport number')}
                    autoCorrect="off"
                    spellCheck={false}
                    className="app-control w-full px-3.5 py-2 text-sm"
                  />
                </FormField>

                <FormField label="Phone Number" htmlFor="nu-phone" required={isFieldRequired('phone')}>
                  <input
                    id="nu-phone"
                    type="tel"
                    required={isFieldRequired('phone')}
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder={ph('phone', 'e.g. +966 55 123 4567', 'Required — enter phone number')}
                    autoComplete="tel"
                    className="app-control w-full px-3.5 py-2 text-sm"
                  />
                </FormField>

                <FormField label="Email Address" htmlFor="nu-email" required={isFieldRequired('email')}>
                  <input
                    id="nu-email"
                    type="email"
                    required={isFieldRequired('email')}
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder={ph('email', 'e.g. user@external-firm.com', 'Required — enter email address')}
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="app-control w-full px-3.5 py-2 text-sm"
                  />
                </FormField>

                <FormField label="Status" htmlFor="nu-status">
                  <select
                    id="nu-status"
                    value={formData.active}
                    onChange={(e) => setFormData({ ...formData, active: e.target.value as 'Y' | 'N' })}
                    className="app-control w-full px-3.5 py-2 text-sm"
                  >
                    <option value="Y">Active</option>
                    <option value="N">Inactive</option>
                  </select>
                </FormField>
              </div>

              <FormField label="Address & Details" htmlFor="nu-address" required={isFieldRequired('address')}>
                <textarea
                  id="nu-address"
                  rows={2}
                  required={isFieldRequired('address')}
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder={ph('address', 'Full physical address, firm name, or notes...', 'Required — enter address & details')}
                  className="app-control w-full px-3.5 py-2 text-sm"
                />
              </FormField>

              <DynamicFormElements
                elements={existingElements}
                values={formData.customFields ?? {}}
                onChange={(next) => {
                  setCustomFieldErrors({});
                  setFormError(null);
                  setFormData({ ...formData, customFields: next });
                }}
                enforceRequired={!editingItem}
                fieldErrors={customFieldErrors}
              />
                </>
              )}

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('list');
                    setEditingItem(null);
                  }}
                  className={`px-4 py-2 text-sm font-medium rounded-lg border transition-colors ${
                    isLight
                      ? 'border-slate-300 text-slate-700 hover:bg-slate-100'
                      : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-sm font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white shadow-lg shadow-cyan-600/30 transition-all disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : editingItem ? 'Update Non-User' : 'Save Non-User'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Tab Content: BULK UPLOAD */}
        {activeTab === 'bulk' && (
          <div
            className={`p-6 rounded-xl border max-w-2xl ${
              isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-900/80 border-slate-800'
            }`}
          >
            <h3 className="text-lg font-semibold text-cyan-400 mb-2">Bulk Import Non-Users</h3>
            <p className="text-sm text-slate-400 mb-6">
              Download the Excel template, fill in the non-user details, and upload the file below.
            </p>

            <div className="space-y-4">
              <button
                onClick={handleDownloadTemplate}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-cyan-500/40 text-cyan-400 hover:bg-cyan-950/30 transition-colors"
              >
                <Download className="h-4 w-4" />
                Download Excel Template
              </button>

              <div className="border-t border-slate-800 pt-4">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Select Filled Excel File (.xlsx, .xls)
                </label>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(e) => setBulkFile(e.target.files?.[0] || null)}
                  className={`block w-full text-sm rounded-lg border cursor-pointer p-2 ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900'
                      : 'bg-slate-950 border-slate-700 text-slate-200'
                  }`}
                />
              </div>

              {bulkMessage && (
                <div
                  className={`p-3 rounded-lg text-sm ${
                    bulkMessage.includes('completed')
                      ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400'
                      : 'bg-rose-500/10 border border-rose-500/30 text-rose-400'
                  }`}
                >
                  {bulkMessage}
                </div>
              )}

              <div className="flex justify-end pt-4">
                <button
                  onClick={handleBulkSubmit}
                  disabled={!bulkFile || isBulkUploading}
                  className="px-5 py-2 text-sm font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white shadow-lg shadow-cyan-600/30 transition-all disabled:opacity-50"
                >
                  {isBulkUploading ? 'Uploading...' : 'Start Import'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </ThemedPageShell>
  );
}
