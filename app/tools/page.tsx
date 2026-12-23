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

  const handleAddTool = async (toolData: Partial<ToolData>) => {
    try {
      const response = await fetch('/api/tools', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(toolData),
      });

      if (!response.ok) throw new Error('Failed to add tool');
      
      await fetchTools();
      setShowAddForm(false);
    } catch (error) {
      console.error('Error adding tool:', error);
    }
  };

  const handleEditTool = async (toolId: string, toolData: Partial<ToolData>) => {
    try {
      const response = await fetch(`/api/tools/${toolId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(toolData),
      });

      if (!response.ok) throw new Error('Failed to update tool');
      
      await fetchTools();
      setEditingTool(null);
    } catch (error) {
      console.error('Error updating tool:', error);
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
function AddToolForm({ onClose, onSubmit }: { onClose: () => void; onSubmit: (data: Partial<ToolData>) => void }) {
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
    label: 'text-text-secondary'
  };
  const [formData, setFormData] = useState<Partial<ToolData>>({
    toolDescription: '',
    serialNumber: '',
    manufacturer: '',
    modelNumber: '',
    toolCost: 0,
    purchasedDate: new Date(),
    purchasePONumber: '',
    purchaseSupplier: '',
    toolCategory: '',
    toolSubcategory: '',
    toolStatus: 'Available',
    toolLocation: 'Warehouse',
    toolCondition: 'Good',
    toolNotes: '',
    accessories: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <div className={`fixed inset-0 ${modalStyles.overlay} flex items-center justify-center z-50 p-4`}>
      <div className={`${modalStyles.bg} rounded-3xl p-8 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl`}>
        <h2 className={`text-2xl font-bold mb-6 ${modalStyles.title}`}>Add New Tool</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Tool Description *
              </label>
              <input
                type="text"
                required
                value={formData.toolDescription}
                onChange={(e) => setFormData({ ...formData, toolDescription: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Serial Number
              </label>
              <input
                type="text"
                value={formData.serialNumber}
                onChange={(e) => setFormData({ ...formData, serialNumber: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Manufacturer
              </label>
              <input
                type="text"
                value={formData.manufacturer}
                onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Model Number
              </label>
              <input
                type="text"
                value={formData.modelNumber}
                onChange={(e) => setFormData({ ...formData, modelNumber: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Tool Cost
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.toolCost}
                onChange={(e) => setFormData({ ...formData, toolCost: parseFloat(e.target.value) || 0 })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Purchase Date
              </label>
              <input
                type="date"
                value={formData.purchasedDate ? (formData.purchasedDate instanceof Date ? formData.purchasedDate.toISOString().split('T')[0] : formData.purchasedDate) : ''}
                onChange={(e) => setFormData({ ...formData, purchasedDate: new Date(e.target.value) })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Purchase PO Number
              </label>
              <input
                type="text"
                value={formData.purchasePONumber}
                onChange={(e) => setFormData({ ...formData, purchasePONumber: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Purchase Supplier
              </label>
              <input
                type="text"
                value={formData.purchaseSupplier}
                onChange={(e) => setFormData({ ...formData, purchaseSupplier: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Tool Status
              </label>
              <select
                value={formData.toolStatus}
                onChange={(e) => setFormData({ ...formData, toolStatus: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.select} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              >
                <option value="Available">Available</option>
                <option value="In Use">In Use</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Retired">Retired</option>
              </select>
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Tool Location
              </label>
              <select
                value={formData.toolLocation}
                onChange={(e) => setFormData({ ...formData, toolLocation: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.select} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              >
                <option value="Warehouse">Warehouse</option>
                <option value="Project Site">Project Site</option>
                <option value="Maintenance">Maintenance</option>
              </select>
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Tool Condition
              </label>
              <select
                value={formData.toolCondition}
                onChange={(e) => setFormData({ ...formData, toolCondition: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.select} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              >
                <option value="Excellent">Excellent</option>
                <option value="Good">Good</option>
                <option value="Fair">Fair</option>
                <option value="Poor">Poor</option>
                <option value="Damaged">Damaged</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Accessories
              </label>
              <input
                type="text"
                value={formData.accessories}
                onChange={(e) => setFormData({ ...formData, accessories: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div className="md:col-span-2">
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Notes
              </label>
              <textarea
                value={formData.toolNotes}
                onChange={(e) => setFormData({ ...formData, toolNotes: e.target.value })}
                rows={3}
                className={`w-full px-4 py-2 ${modalStyles.textarea} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
          </div>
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
              className={`px-6 py-3 ${modalStyles.buttonSubmit} rounded-xl font-semibold transition-all duration-300`}
            >
              Add Tool
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Edit Tool Form Component
function EditToolForm({ tool, onClose, onSubmit }: { tool: ToolData; onClose: () => void; onSubmit: (data: Partial<ToolData>) => void }) {
  const [formData, setFormData] = useState<Partial<ToolData>>(tool);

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
    label: 'text-text-secondary'
  };
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <div className={`fixed inset-0 ${modalStyles.overlay} flex items-center justify-center z-50 p-4`}>
      <div className={`${modalStyles.bg} rounded-3xl p-8 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl`}>
        <h2 className={`text-2xl font-bold mb-6 ${modalStyles.title}`}>Edit Tool</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Tool ID
              </label>
              <input
                type="text"
                value={formData.assetnumber}
                disabled
                className={`w-full px-4 py-2 ${modalStyles.buttonDisabled} rounded-xl`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Tool Description *
              </label>
              <input
                type="text"
                required
                value={formData.toolDescription}
                onChange={(e) => setFormData({ ...formData, toolDescription: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Serial Number
              </label>
              <input
                type="text"
                value={formData.serialNumber}
                onChange={(e) => setFormData({ ...formData, serialNumber: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Manufacturer
              </label>
              <input
                type="text"
                value={formData.manufacturer}
                onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Model Number
              </label>
              <input
                type="text"
                value={formData.modelNumber}
                onChange={(e) => setFormData({ ...formData, modelNumber: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Tool Cost
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.toolCost}
                onChange={(e) => setFormData({ ...formData, toolCost: parseFloat(e.target.value) || 0 })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Purchase Date
              </label>
              <input
                type="date"
                value={formData.purchasedDate ? new Date(formData.purchasedDate).toISOString().split('T')[0] : ''}
                onChange={(e) => setFormData({ ...formData, purchasedDate: new Date(e.target.value) })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Purchase PO Number
              </label>
              <input
                type="text"
                value={formData.purchasePONumber}
                onChange={(e) => setFormData({ ...formData, purchasePONumber: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Purchase Supplier
              </label>
              <input
                type="text"
                value={formData.purchaseSupplier}
                onChange={(e) => setFormData({ ...formData, purchaseSupplier: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Tool Status
              </label>
              <select
                value={formData.toolStatus}
                onChange={(e) => setFormData({ ...formData, toolStatus: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.select} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              >
                <option value="Available">Available</option>
                <option value="In Use">In Use</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Retired">Retired</option>
              </select>
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Tool Location
              </label>
              <select
                value={formData.toolLocation}
                onChange={(e) => setFormData({ ...formData, toolLocation: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.select} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              >
                <option value="Warehouse">Warehouse</option>
                <option value="Project Site">Project Site</option>
                <option value="Maintenance">Maintenance</option>
              </select>
            </div>
            <div>
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Tool Condition
              </label>
              <select
                value={formData.toolCondition}
                onChange={(e) => setFormData({ ...formData, toolCondition: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.select} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              >
                <option value="Excellent">Excellent</option>
                <option value="Good">Good</option>
                <option value="Fair">Fair</option>
                <option value="Poor">Poor</option>
                <option value="Damaged">Damaged</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Accessories
              </label>
              <input
                type="text"
                value={formData.accessories}
                onChange={(e) => setFormData({ ...formData, accessories: e.target.value })}
                className={`w-full px-4 py-2 ${modalStyles.input} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
            <div className="md:col-span-2">
              <label className={`block text-sm font-medium ${modalStyles.label} mb-2`}>
                Notes
              </label>
              <textarea
                value={formData.toolNotes}
                onChange={(e) => setFormData({ ...formData, toolNotes: e.target.value })}
                rows={3}
                className={`w-full px-4 py-2 ${modalStyles.textarea} rounded-xl focus:outline-none focus:ring-2 transition-all`}
              />
            </div>
          </div>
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
              className={`px-6 py-3 ${modalStyles.buttonSubmit} rounded-xl font-semibold transition-all duration-300`}
            >
              Update Tool
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
