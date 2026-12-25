'use client';
import { useState, useEffect, useRef } from 'react';
import { 
  ColumnDef,
  SortingState,
  ColumnFiltersState
} from '@tanstack/react-table';
import { ArrowUpDown, Plus, Edit, Trash2, Search, Wrench } from 'lucide-react';
import Link from 'next/link';
import ResponsiveTanStackTable from '@/components/ui/responsive-tanstack-table';
import { ToolData } from '@/types/tools';
import AssetQRCode from '@/components/AssetQRCode';
import { useAppTheme } from '@/app/contexts/ThemeContext';
import { useAccess } from '@/lib/use-access';
import PageHeader from '@/app/components/PageHeader';
import EpcoraSpinner from '@/app/components/EpcoraSpinner';
import { FormField } from '@/components/ui/form-field';
import { useFormFieldRules } from '@/lib/use-form-field-rules';
import { FormMandatoryFieldsButton } from '@/components/admin/FormMandatoryFieldsEditor';
import { useFormCustomElements } from '@/lib/use-form-custom-elements';
import { FormAdditionalElementsButton } from '@/components/admin/FormAdditionalElementsEditor';
import { DynamicFormElements } from '@/components/forms/DynamicFormElements';
import { DynamicSectionPanel } from '@/components/forms/DynamicSectionPanel';
import { FormSectionTabs } from '@/components/forms/FormSectionTabs';

const TOOL_PAGE_SIZE = 100;
const TOOL_SEARCH_DEBOUNCE_MS = 400;

export default function ToolsPage() {
  const { isAdmin } = useAccess();
  const { theme } = useAppTheme();
  const [data, setData] = useState<ToolData[]>([]);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [appliedGlobalFilter, setAppliedGlobalFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searching, setSearching] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, limit: TOOL_PAGE_SIZE, total: 0, totalPages: 0 });
  const hasLoadedToolsRef = useRef(false);
  const toolsRequestIdRef = useRef(0);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingTool, setEditingTool] = useState<ToolData | null>(null);
  const backgroundStyles = {
    container: 'app-page',
    textColor: 'text-text-primary',
    linkColor: 'font-mono text-accent-teal hover:text-accent-teal-dark',
    cellText: 'text-text-secondary',
    actionEdit: 'app-btn-secondary !min-h-9 !p-2',
    actionDelete: 'app-btn-danger !min-h-9 !p-2',
    spinnerColor: 'border-accent-teal',
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setAppliedGlobalFilter(globalFilter.trim());
    }, TOOL_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [globalFilter]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchTools(controller.signal);
    return () => controller.abort();
    // fetchTools closes over the debounced search value listed below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedGlobalFilter]);

  const fetchTools = async (signal?: AbortSignal, page = 1, append = false) => {
    const requestId = ++toolsRequestIdRef.current;
    try {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoadingMore(false);
        if (hasLoadedToolsRef.current) {
          setSearching(true);
        } else {
          setLoading(true);
        }
      }

      const params = new URLSearchParams({
        page: String(page),
        limit: String(TOOL_PAGE_SIZE),
      });
      if (appliedGlobalFilter) params.set('search', appliedGlobalFilter);

      const response = await fetch(`/api/tools?${params.toString()}`, { signal });
      if (!response.ok) throw new Error('Failed to fetch tools');
      const result = await response.json();
      if (requestId !== toolsRequestIdRef.current || signal?.aborted) return;

      const nextRecords = (Array.isArray(result) ? result : result.records) as ToolData[];
      setData((previous) => append ? [...previous, ...nextRecords] : nextRecords);
      setPagination(result.pagination ?? {
        page,
        limit: TOOL_PAGE_SIZE,
        total: nextRecords.length,
        totalPages: 1,
      });
      hasLoadedToolsRef.current = true;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      console.error('Error fetching tools:', error);
    } finally {
      if (requestId === toolsRequestIdRef.current && !signal?.aborted) {
        if (append) {
          setLoadingMore(false);
        } else {
          setLoading(false);
          setSearching(false);
        }
      }
    }
  };

  const handleAddTool = async (toolData: Partial<ToolData>): Promise<string | null> => {
    try {
      const response = await fetch('/api/tools', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(toolData),
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        return result?.error || 'Failed to add tool';
      }

      await fetchTools();
      setShowAddForm(false);
      return null;
    } catch (error) {
      console.error('Error adding tool:', error);
      return error instanceof Error ? error.message : 'Failed to add tool';
    }
  };

  const handleEditTool = async (
    toolId: string,
    toolData: Partial<ToolData>
  ): Promise<string | null> => {
    try {
      const response = await fetch(`/api/tools/${toolId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(toolData),
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        return result?.error || 'Failed to update tool';
      }

      await fetchTools();
      setEditingTool(null);
      return null;
    } catch (error) {
      console.error('Error updating tool:', error);
      return error instanceof Error ? error.message : 'Failed to update tool';
    }
  };

  const handleDeleteTool = async (toolId: string) => {
    if (!confirm('Are you sure you want to delete this tool?')) return;
    
    try {
      const response = await fetch(`/api/tools/${toolId}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Failed to delete tool');
      
      await fetchTools();
    } catch (error) {
      console.error('Error deleting tool:', error);
    }
  };

  const columns: ColumnDef<ToolData>[] = [
    {
      accessorKey: 'assetnumber',
      header: ({ column }) => (
        <button
          className={`flex items-center gap-1 ${backgroundStyles.textColor} hover:opacity-80 transition-opacity`}
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
        >
          Tool ID
          <ArrowUpDown className={`h-4 w-4 ${backgroundStyles.textColor}`} />
        </button>
      ),
      cell: ({ row }) => (
        <Link 
          href={`/tools/${row.original.assetnumber}`}
          className={`${backgroundStyles.linkColor} transition-colors font-semibold`}
        >
          {row.original.assetnumber}
        </Link>
      ),
    },
    {
      accessorKey: 'toolDescription',
      header: ({ column }) => (
        <button
          type="button"
          className={`flex items-center gap-1 ${backgroundStyles.textColor} hover:opacity-80 transition-opacity`}
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
        >
          Description
          <ArrowUpDown className={`h-4 w-4 ${backgroundStyles.textColor}`} />
        </button>
      ),
      cell: ({ row }) => (
        <div className={`max-w-[300px] truncate text-[12px] ${backgroundStyles.cellText}`}>
          {row.getValue('toolDescription')}
        </div>
      ),
    },
    {
      accessorKey: 'serialNumber',
      header: () => <span className={backgroundStyles.textColor}>Serial Number</span>,
    },
    {
      accessorKey: 'manufacturer',
      header: () => <span className={backgroundStyles.textColor}>Manufacturer</span>,
    },
    {
      accessorKey: 'modelNumber',
      header: () => <span className={backgroundStyles.textColor}>Model</span>,
    },
    {
      accessorKey: 'toolCost',
      header: ({ column }) => (
        <button
          className={`flex items-center gap-1 ${backgroundStyles.textColor} hover:opacity-80 transition-opacity`}
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
        >
          Cost
          <ArrowUpDown className={`h-4 w-4 ${backgroundStyles.textColor}`} />
        </button>
      ),
      cell: ({ row }) => {
        const value = row.getValue('toolCost');
        if ((value as unknown) === '***') return '***';
        return typeof value === 'number' ? new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'SAR'
        }).format(value) : 'N/A';
      }
    },
    {
      accessorKey: 'purchasedDate',
      header: ({ column }) => (
        <button
          className={`flex items-center gap-1 ${backgroundStyles.textColor} hover:opacity-80 transition-opacity`}
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
        >
          Purchase Date
          <ArrowUpDown className={`h-4 w-4 ${backgroundStyles.textColor}`} />
        </button>
      ),
      cell: ({ row }) => {
        const date = row.getValue('purchasedDate') as string;
        return date ? new Date(date).toLocaleDateString() : 'N/A';
      }
    },
    {
      accessorKey: 'toolStatus',
      header: () => <span className={backgroundStyles.textColor}>Status</span>,
    },
    {
      accessorKey: 'toolLocation',
      header: () => <span className={backgroundStyles.textColor}>Location</span>,
    },
    {
      id: 'qrcode',
      header: () => <span className={backgroundStyles.textColor}>QR Code</span>,
      cell: ({ row }) => (
        <AssetQRCode 
          assetNumber={row.original.assetnumber} 
          assetDescription={row.original.toolDescription}
          assetType="Tool" 
        />
      )
    },
    {
      id: 'actions',
      header: () => <span className={backgroundStyles.textColor}>Actions</span>,
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          {isAdmin && (
            <>
              <button
                onClick={() => setEditingTool(row.original)}
                className={`${backgroundStyles.actionEdit} transition-colors`}
                title="Edit tool"
                aria-label="Edit tool"
              >
                <Edit className="h-4 w-4" />
              </button>
              <button
                onClick={() => handleDeleteTool(row.original.assetnumber)}
                className={`${backgroundStyles.actionDelete} transition-colors`}
                title="Delete tool"
                aria-label="Delete tool"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="app-page flex min-h-screen items-center justify-center gap-4">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-accent-teal border-t-transparent" />
        <p className="sr-only">Loading tools…</p>
      </div>
    );
  }

  return (
    <div className="app-page">
      <div className="app-page-container">
        <PageHeader
          eyebrow="Inventory workspace"
          title="Tools Management"
          description="Keep tool records, costs, locations, and QR identification in one clear operational view."
          icon={Wrench}
          meta={<span className="app-badge">{data.length} of {pagination.total || data.length} {pagination.total === 1 ? 'tool' : 'tools'}</span>}
          actions={isAdmin ? (
            <button type="button" onClick={() => setShowAddForm(true)} className="app-btn-primary">
              <Plus className="h-4 w-4" />
              Add Tool
            </button>
          ) : undefined}
        />

        <section className="app-surface mb-6 p-4 md:p-5" aria-label="Tool filters">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-text-primary">Find a tool</h2>
              <p className="mt-1 text-xs text-text-muted">Search the full inventory by ID, description, serial, or location.</p>
            </div>
            <label className="app-control flex w-full items-center gap-2 px-3.5 sm:max-w-sm">
              <Search className="h-4 w-4 shrink-0 text-text-muted" aria-hidden />
              <span className="sr-only">Search tools</span>
              <input
                type="search"
                value={globalFilter ?? ''}
                onChange={(e) => setGlobalFilter(e.target.value)}
                placeholder="ID, description, serial, location…"
                className="min-w-0 flex-1 border-0 bg-transparent py-2.5 text-sm text-text-primary outline-none placeholder:text-text-muted"
              />
            </label>
          </div>
        </section>

        <section className={`app-surface overflow-hidden transition-opacity ${searching ? 'opacity-70' : ''}`} aria-label="Tools inventory">
          <ResponsiveTanStackTable
            data={data}
            columns={columns}
            sorting={sorting}
            setSorting={setSorting}
            columnFilters={columnFilters}
            setColumnFilters={setColumnFilters}
            globalFilter={appliedGlobalFilter}
            setGlobalFilter={setGlobalFilter}
            getRowId={(row) => row._id || row.assetnumber}
            variant={theme === 'light' ? 'light' : theme === 'glassmorphic' ? 'glassmorphic' : 'default'}
          />
          {data.length > 0 && (
            <div className="flex flex-col gap-3 border-t border-primary-light px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-text-muted">
                Showing {data.length} of {pagination.total || data.length} tools
              </p>
              {pagination.page < pagination.totalPages && (
                <button
                  type="button"
                  onClick={() => void fetchTools(undefined, pagination.page + 1, true)}
                  disabled={loadingMore || searching}
                  className="app-btn-secondary min-w-28"
                >
                  {loadingMore ? <EpcoraSpinner size="sm" label="Loading more tools…" /> : 'More'}
                </button>
              )}
            </div>
          )}
        </section>
      </div>

      {showAddForm && (
        <AddToolForm
          onClose={() => setShowAddForm(false)}
          onSubmit={handleAddTool}
        />
      )}

      {editingTool && (
        <EditToolForm
          tool={editingTool}
          onClose={() => setEditingTool(null)}
          onSubmit={(toolData) => handleEditTool(editingTool.assetnumber, toolData)}
        />
      )}
    </div>
  );
}

// Add Tool Form Component
function AddToolForm({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (data: Partial<ToolData>) => Promise<string | null>;
}) {
  const modalStyles = {
    overlay: 'bg-slate-950/55 backdrop-blur-[3px]',
    bg: 'app-surface',
    title: 'text-text-primary',
    input: 'app-control',
    select: 'app-control',
    textarea: 'app-control',
    buttonCancel: 'app-btn-secondary',
    buttonSubmit: 'app-btn-primary',
    buttonDisabled: 'app-control cursor-not-allowed opacity-60',
  };
  const { isRequired, getMissingFields } = useFormFieldRules('tool');
  const {
    existingElements,
    sections: customSections,
    getElementsForCustomSection,
    validateValues: validateCustomElements,
    validateSections: validateCustomSections,
  } = useFormCustomElements('tool');
  const [activeSection, setActiveSection] = useState<string>('main');
  const [formError, setFormError] = useState<string | null>(null);
  const [customFieldErrors, setCustomFieldErrors] = useState<Record<string, string>>({});
  const [customSectionErrors, setCustomSectionErrors] = useState<
    Record<string, Record<string, string>>
  >({});
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState<Partial<ToolData>>({
    toolDescription: '',
    serialNumber: '',
    manufacturer: '',
    modelNumber: '',
    toolCost: undefined,
    purchasedDate: new Date(),
    purchasePONumber: '',
    purchaseSupplier: '',
    toolCategory: '',
    toolSubcategory: '',
    toolStatus: '',
    toolLocation: '',
    toolCondition: '',
    toolNotes: '',
    accessories: '',
    customFields: {},
    customSections: {},
  });

  const ph = (key: string, optionalText: string, requiredText?: string) => {
    if (!isRequired(key)) return optionalText;
    if (requiredText) return requiredText;
    const lowered = optionalText.charAt(0).toLowerCase() + optionalText.slice(1);
    return `Required — ${lowered}`;
  };

  const selectPrompt = (key: string, label: string) =>
    isRequired(key) ? `Required — select ${label}...` : `Select ${label}...`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setCustomFieldErrors({});
    setCustomSectionErrors({});
    const missing = getMissingFields(formData as unknown as Record<string, unknown>);
    if (missing.length > 0) {
      setActiveSection('main');
      setFormError(
        `Please fill in all mandatory fields: ${missing.map((field) => field.label).join(', ')}`
      );
      return;
    }
    const customCheck = validateCustomElements(formData.customFields, true);
    if (customCheck.error) {
      setActiveSection('main');
      setCustomFieldErrors(customCheck.fieldErrors);
      setFormError(customCheck.error);
      return;
    }
    const sectionsCheck = validateCustomSections(formData.customSections, true);
    if (sectionsCheck.error) {
      setCustomSectionErrors(sectionsCheck.sectionErrors);
      setFormError(sectionsCheck.error);
      const firstErrSec = Object.keys(sectionsCheck.sectionErrors)[0];
      if (firstErrSec) setActiveSection(firstErrSec);
      return;
    }
    setSubmitting(true);
    try {
      const errorMessage = await onSubmit({
        ...formData,
        customFields: customCheck.sanitized,
        customSections: sectionsCheck.sanitized,
      });
      if (errorMessage) {
        setFormError(errorMessage);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activeCustomSection = customSections.find((s) => s.sectionKey === activeSection);

  return (
    <div className={`fixed inset-0 ${modalStyles.overlay} flex items-center justify-center z-50 p-4`}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-tool-title"
        className={`${modalStyles.bg} rounded-3xl p-8 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl`}
      >
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 id="add-tool-title" className={`text-2xl font-bold ${modalStyles.title}`}>Add New Tool</h2>
          <div className="flex flex-wrap items-center gap-2">
            <FormMandatoryFieldsButton formKey="tool" />
            <FormAdditionalElementsButton formKey="tool" />
          </div>
        </div>
        {formError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300"
          >
            {formError}
          </div>
        )}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormSectionTabs
            mainLabel="Tool Details"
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
              enforceRequired={true}
              fieldErrors={customSectionErrors[activeCustomSection.sectionKey]}
            />
          ) : (
            <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label="Tool Description" htmlFor="add-tool-description" required>
              <input
                id="add-tool-description"
                type="text"
                required
                placeholder="Required — enter tool description"
                value={formData.toolDescription ?? ''}
                onChange={(e) => {
                  setFormError(null);
                  setFormData({ ...formData, toolDescription: e.target.value });
                }}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Serial Number" htmlFor="add-tool-serial" required={isRequired('serialNumber')}>
              <input
                id="add-tool-serial"
                type="text"
                required={isRequired('serialNumber')}
                placeholder={ph('serialNumber', 'e.g. SN-2026-0014', 'Required — enter serial number')}
                autoCorrect="off"
                spellCheck={false}
                value={formData.serialNumber ?? ''}
                onChange={(e) => setFormData({ ...formData, serialNumber: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Manufacturer" htmlFor="add-tool-manufacturer" required={isRequired('manufacturer')}>
              <input
                id="add-tool-manufacturer"
                type="text"
                required={isRequired('manufacturer')}
                placeholder={ph('manufacturer', 'e.g. Bosch, Makita, Hilti', 'Required — enter manufacturer')}
                value={formData.manufacturer ?? ''}
                onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Model Number" htmlFor="add-tool-model" required={isRequired('modelNumber')}>
              <input
                id="add-tool-model"
                type="text"
                required={isRequired('modelNumber')}
                placeholder={ph('modelNumber', 'e.g. GBH 2-26 DRE', 'Required — enter model number')}
                autoCorrect="off"
                spellCheck={false}
                value={formData.modelNumber ?? ''}
                onChange={(e) => setFormData({ ...formData, modelNumber: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Tool Cost (SAR)" htmlFor="add-tool-cost" required={isRequired('toolCost')}>
              <input
                id="add-tool-cost"
                type="number"
                step="0.01"
                min="0"
                required={isRequired('toolCost')}
                placeholder={ph('toolCost', 'e.g. 450.00', 'Required — enter tool cost')}
                value={formData.toolCost ?? ''}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    toolCost: e.target.value === '' ? undefined : parseFloat(e.target.value),
                  })
                }
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Purchase Date" htmlFor="add-tool-purchase-date" required={isRequired('purchasedDate')}>
              <input
                id="add-tool-purchase-date"
                type="date"
                required={isRequired('purchasedDate')}
                data-required={isRequired('purchasedDate') ? 'true' : undefined}
                data-empty={!formData.purchasedDate ? 'true' : undefined}
                value={formData.purchasedDate ? (formData.purchasedDate instanceof Date ? formData.purchasedDate.toISOString().split('T')[0] : formData.purchasedDate) : ''}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    purchasedDate: e.target.value ? new Date(e.target.value) : undefined,
                  })
                }
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Purchase PO Number" htmlFor="add-tool-po" required={isRequired('purchasePONumber')}>
              <input
                id="add-tool-po"
                type="text"
                required={isRequired('purchasePONumber')}
                placeholder={ph('purchasePONumber', 'e.g. PO-2026-0142', 'Required — enter PO number')}
                autoCorrect="off"
                spellCheck={false}
                value={formData.purchasePONumber ?? ''}
                onChange={(e) => setFormData({ ...formData, purchasePONumber: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Purchase Supplier" htmlFor="add-tool-supplier" required={isRequired('purchaseSupplier')}>
              <input
                id="add-tool-supplier"
                type="text"
                required={isRequired('purchaseSupplier')}
                placeholder={ph('purchaseSupplier', 'Enter supplier name')}
                value={formData.purchaseSupplier ?? ''}
                onChange={(e) => setFormData({ ...formData, purchaseSupplier: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Tool Status" htmlFor="add-tool-status" required={isRequired('toolStatus')}>
              <select
                id="add-tool-status"
                required={isRequired('toolStatus')}
                data-required={isRequired('toolStatus') ? 'true' : undefined}
                value={formData.toolStatus ?? ''}
                onChange={(e) => setFormData({ ...formData, toolStatus: e.target.value })}
                data-empty={!formData.toolStatus ? 'true' : undefined}
                className={`w-full px-4 py-2 ${modalStyles.select} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              >
                <option value="">{selectPrompt('toolStatus', 'tool status')}</option>
                <option value="Available">Available</option>
                <option value="In Use">In Use</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Retired">Retired</option>
              </select>
            </FormField>
            <FormField label="Tool Location" htmlFor="add-tool-location" required={isRequired('toolLocation')}>
              <select
                id="add-tool-location"
                required={isRequired('toolLocation')}
                data-required={isRequired('toolLocation') ? 'true' : undefined}
                value={formData.toolLocation ?? ''}
                onChange={(e) => setFormData({ ...formData, toolLocation: e.target.value })}
                data-empty={!formData.toolLocation ? 'true' : undefined}
                className={`w-full px-4 py-2 ${modalStyles.select} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              >
                <option value="">{selectPrompt('toolLocation', 'tool location')}</option>
                <option value="Warehouse">Warehouse</option>
                <option value="Project Site">Project Site</option>
                <option value="Maintenance">Maintenance</option>
              </select>
            </FormField>
            <FormField label="Tool Condition" htmlFor="add-tool-condition" required={isRequired('toolCondition')}>
              <select
                id="add-tool-condition"
                required={isRequired('toolCondition')}
                data-required={isRequired('toolCondition') ? 'true' : undefined}
                value={formData.toolCondition ?? ''}
                onChange={(e) => setFormData({ ...formData, toolCondition: e.target.value })}
                data-empty={!formData.toolCondition ? 'true' : undefined}
                className={`w-full px-4 py-2 ${modalStyles.select} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              >
                <option value="">{selectPrompt('toolCondition', 'tool condition')}</option>
                <option value="Excellent">Excellent</option>
                <option value="Good">Good</option>
                <option value="Fair">Fair</option>
                <option value="Poor">Poor</option>
                <option value="Damaged">Damaged</option>
              </select>
            </FormField>
            <FormField label="Accessories" htmlFor="add-tool-accessories" required={isRequired('accessories')} className="md:col-span-2">
              <input
                id="add-tool-accessories"
                type="text"
                required={isRequired('accessories')}
                placeholder={ph('accessories', 'e.g. Carry case, 2x battery packs, charger', 'Required — enter included accessories')}
                value={formData.accessories ?? ''}
                onChange={(e) => setFormData({ ...formData, accessories: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Notes" htmlFor="add-tool-notes" required={isRequired('toolNotes')} className="md:col-span-2">
              <textarea
                id="add-tool-notes"
                required={isRequired('toolNotes')}
                placeholder={ph('toolNotes', 'Additional notes, calibration details, or remarks...', 'Required — enter tool notes')}
                value={formData.toolNotes ?? ''}
                onChange={(e) => setFormData({ ...formData, toolNotes: e.target.value })}
                rows={3}
                className={`w-full px-4 py-2 ${modalStyles.textarea} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
          </div>
          <DynamicFormElements
            elements={existingElements}
            values={formData.customFields ?? {}}
            onChange={(next) => {
              setCustomFieldErrors({});
              setFormError(null);
              setFormData({ ...formData, customFields: next });
            }}
            enforceRequired={true}
            fieldErrors={customFieldErrors}
          />
            </>
          )}
          <div className="flex justify-end gap-4 pt-6">
            <button
              type="button"
              onClick={onClose}
              className={`px-6 py-3 ${modalStyles.buttonCancel} rounded-xl transition-all duration-300 font-medium`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-6 py-3 ${modalStyles.buttonSubmit} rounded-xl font-semibold transition-all duration-300`}
            >
              {submitting ? 'Adding…' : 'Add Tool'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Edit Tool Form Component
function EditToolForm({
  tool,
  onClose,
  onSubmit,
}: {
  tool: ToolData;
  onClose: () => void;
  onSubmit: (data: Partial<ToolData>) => Promise<string | null>;
}) {
  const [formData, setFormData] = useState<Partial<ToolData>>({
    ...tool,
    customFields: tool.customFields ?? {},
    customSections: tool.customSections ?? {},
  });
  const {
    existingElements,
    sections: customSections,
    getElementsForCustomSection,
    validateValues: validateCustomElements,
    validateSections: validateCustomSections,
  } = useFormCustomElements('tool');
  const [activeSection, setActiveSection] = useState<string>('main');
  const [formError, setFormError] = useState<string | null>(null);
  const [customFieldErrors, setCustomFieldErrors] = useState<Record<string, string>>({});
  const [customSectionErrors, setCustomSectionErrors] = useState<
    Record<string, Record<string, string>>
  >({});
  const [submitting, setSubmitting] = useState(false);

  const modalStyles = {
    overlay: 'bg-slate-950/55 backdrop-blur-[3px]',
    bg: 'app-surface',
    title: 'text-text-primary',
    input: 'app-control',
    select: 'app-control',
    textarea: 'app-control',
    buttonCancel: 'app-btn-secondary',
    buttonSubmit: 'app-btn-primary',
    buttonDisabled: 'app-control cursor-not-allowed opacity-60',
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setCustomFieldErrors({});
    setCustomSectionErrors({});
    const customCheck = validateCustomElements(formData.customFields, false);
    if (customCheck.error) {
      setActiveSection('main');
      setCustomFieldErrors(customCheck.fieldErrors);
      setFormError(customCheck.error);
      return;
    }
    const sectionsCheck = validateCustomSections(formData.customSections, false);
    if (sectionsCheck.error) {
      setCustomSectionErrors(sectionsCheck.sectionErrors);
      setFormError(sectionsCheck.error);
      const firstErrSec = Object.keys(sectionsCheck.sectionErrors)[0];
      if (firstErrSec) setActiveSection(firstErrSec);
      return;
    }
    setSubmitting(true);
    try {
      const errorMessage = await onSubmit({
        ...formData,
        customFields: customCheck.sanitized,
        customSections: sectionsCheck.sanitized,
      });
      if (errorMessage) {
        setFormError(errorMessage);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activeCustomSection = customSections.find((s) => s.sectionKey === activeSection);

  return (
    <div className={`fixed inset-0 ${modalStyles.overlay} flex items-center justify-center z-50 p-4`}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-tool-title"
        className={`${modalStyles.bg} rounded-3xl p-8 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl`}
      >
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 id="edit-tool-title" className={`text-2xl font-bold ${modalStyles.title}`}>Edit Tool</h2>
          <FormAdditionalElementsButton formKey="tool" />
        </div>
        {formError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300"
          >
            {formError}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormSectionTabs
            mainLabel="Tool Details"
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
              enforceRequired={false}
              fieldErrors={customSectionErrors[activeCustomSection.sectionKey]}
            />
          ) : (
            <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label="Tool ID" htmlFor="edit-tool-id">
              <input
                id="edit-tool-id"
                type="text"
                value={formData.assetnumber ?? ''}
                disabled
                className={`w-full px-4 py-2 ${modalStyles.buttonDisabled} rounded-xl`}
              />
            </FormField>
            <FormField label="Tool Description" htmlFor="edit-tool-description" required>
              <input
                id="edit-tool-description"
                type="text"
                required
                placeholder="Required — enter tool description"
                value={formData.toolDescription ?? ''}
                onChange={(e) => setFormData({ ...formData, toolDescription: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Serial Number" htmlFor="edit-tool-serial">
              <input
                id="edit-tool-serial"
                type="text"
                placeholder="e.g. SN-2026-0014"
                autoCorrect="off"
                spellCheck={false}
                value={formData.serialNumber ?? ''}
                onChange={(e) => setFormData({ ...formData, serialNumber: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Manufacturer" htmlFor="edit-tool-manufacturer">
              <input
                id="edit-tool-manufacturer"
                type="text"
                placeholder="e.g. Bosch, Makita, Hilti"
                value={formData.manufacturer ?? ''}
                onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Model Number" htmlFor="edit-tool-model">
              <input
                id="edit-tool-model"
                type="text"
                placeholder="e.g. GBH 2-26 DRE"
                autoCorrect="off"
                spellCheck={false}
                value={formData.modelNumber ?? ''}
                onChange={(e) => setFormData({ ...formData, modelNumber: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Tool Cost (SAR)" htmlFor="edit-tool-cost">
              <input
                id="edit-tool-cost"
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 450.00"
                value={formData.toolCost ?? ''}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    toolCost: e.target.value === '' ? undefined : parseFloat(e.target.value),
                  })
                }
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Purchase Date" htmlFor="edit-tool-purchase-date">
              <input
                id="edit-tool-purchase-date"
                type="date"
                value={formData.purchasedDate ? new Date(formData.purchasedDate).toISOString().split('T')[0] : ''}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    purchasedDate: e.target.value ? new Date(e.target.value) : undefined,
                  })
                }
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Purchase PO Number" htmlFor="edit-tool-po">
              <input
                id="edit-tool-po"
                type="text"
                placeholder="e.g. PO-2026-0142"
                autoCorrect="off"
                spellCheck={false}
                value={formData.purchasePONumber ?? ''}
                onChange={(e) => setFormData({ ...formData, purchasePONumber: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Purchase Supplier" htmlFor="edit-tool-supplier">
              <input
                id="edit-tool-supplier"
                type="text"
                placeholder="Enter supplier name"
                value={formData.purchaseSupplier ?? ''}
                onChange={(e) => setFormData({ ...formData, purchaseSupplier: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Tool Status" htmlFor="edit-tool-status">
              <select
                id="edit-tool-status"
                value={formData.toolStatus ?? ''}
                onChange={(e) => setFormData({ ...formData, toolStatus: e.target.value })}
                data-empty={!formData.toolStatus ? 'true' : undefined}
                className={`w-full px-4 py-2 ${modalStyles.select} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              >
                <option value="">Select tool status...</option>
                <option value="Available">Available</option>
                <option value="In Use">In Use</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Retired">Retired</option>
              </select>
            </FormField>
            <FormField label="Tool Location" htmlFor="edit-tool-location">
              <select
                id="edit-tool-location"
                value={formData.toolLocation ?? ''}
                onChange={(e) => setFormData({ ...formData, toolLocation: e.target.value })}
                data-empty={!formData.toolLocation ? 'true' : undefined}
                className={`w-full px-4 py-2 ${modalStyles.select} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              >
                <option value="">Select tool location...</option>
                <option value="Warehouse">Warehouse</option>
                <option value="Project Site">Project Site</option>
                <option value="Maintenance">Maintenance</option>
              </select>
            </FormField>
            <FormField label="Tool Condition" htmlFor="edit-tool-condition">
              <select
                id="edit-tool-condition"
                value={formData.toolCondition ?? ''}
                onChange={(e) => setFormData({ ...formData, toolCondition: e.target.value })}
                data-empty={!formData.toolCondition ? 'true' : undefined}
                className={`w-full px-4 py-2 ${modalStyles.select} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              >
                <option value="">Select tool condition...</option>
                <option value="Excellent">Excellent</option>
                <option value="Good">Good</option>
                <option value="Fair">Fair</option>
                <option value="Poor">Poor</option>
                <option value="Damaged">Damaged</option>
              </select>
            </FormField>
            <FormField label="Accessories" htmlFor="edit-tool-accessories" className="md:col-span-2">
              <input
                id="edit-tool-accessories"
                type="text"
                placeholder="e.g. Carry case, 2x battery packs, charger"
                value={formData.accessories ?? ''}
                onChange={(e) => setFormData({ ...formData, accessories: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
            <FormField label="Notes" htmlFor="edit-tool-notes" className="md:col-span-2">
              <textarea
                id="edit-tool-notes"
                placeholder="Additional notes, calibration details, or remarks..."
                value={formData.toolNotes ?? ''}
                onChange={(e) => setFormData({ ...formData, toolNotes: e.target.value })}
                rows={3}
                className={`w-full px-4 py-2 ${modalStyles.textarea} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </FormField>
          </div>
          <DynamicFormElements
            elements={existingElements}
            values={formData.customFields ?? {}}
            onChange={(next) => {
              setCustomFieldErrors({});
              setFormError(null);
              setFormData({ ...formData, customFields: next });
            }}
            enforceRequired={false}
            fieldErrors={customFieldErrors}
          />
            </>
          )}
          <div className="flex justify-end gap-4 pt-6">
            <button
              type="button"
              onClick={onClose}
              className={`px-6 py-3 ${modalStyles.buttonCancel} rounded-xl transition-all duration-300 font-medium`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-6 py-3 ${modalStyles.buttonSubmit} rounded-xl font-semibold transition-all duration-300`}
            >
              {submitting ? 'Updating…' : 'Update Tool'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
