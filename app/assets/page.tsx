'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useAccess } from '@/lib/use-access';
import { fap, statusBadgeClass } from '@/lib/fixedAssetPageDesign';
import PageHeader from '@/app/components/PageHeader';
import { BuildingOffice2Icon, MagnifyingGlassIcon, PlusIcon } from '@heroicons/react/24/outline';
import type { AssetCategoryNode, UnifiedAsset } from '@/types/unified-asset';
import EpcoraSpinner from '@/app/components/EpcoraSpinner';

const emptyForm = {
  assetnumber: '',
  assetdescription: '',
  assetstatus: 'Active',
  categoryId: '',
  isMme: false,
  assetmanufacturer: '',
  assetmodel: '',
  assetserialnumber: '',
  location: '',
  department: '',
};

function UnifiedAssetsPageInner() {
  const { isAdmin } = useAccess();
  const searchParams = useSearchParams();
  const [assets, setAssets] = useState<UnifiedAsset[]>([]);
  const [categories, setCategories] = useState<AssetCategoryNode[]>([]);
  const [search, setSearch] = useState('');
  const [rootCategory, setRootCategory] = useState('');
  const [isMme, setIsMme] = useState(searchParams?.get('isMme') || '');
  const [isTool, setIsTool] = useState(searchParams?.get('isTool') || '');
  const [ownership, setOwnership] = useState(searchParams?.get('ownership') || '');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [error, setError] = useState('');
  const request = useRef<{ id: number; controller: AbortController | null; pending: boolean }>({
    id: 0, controller: null, pending: false,
  });
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const roots = useMemo(
    () => categories.filter((category) => !category.parentId),
    [categories]
  );

  const query = useMemo(() => {
    const params = new URLSearchParams({ limit: '100' });
    if (search.trim()) params.set('search', search.trim());
    if (rootCategory) params.set('rootCategory', rootCategory);
    if (isMme) params.set('isMme', isMme);
    if (isTool) params.set('isTool', isTool);
    if (ownership) params.set('ownership', ownership);
    return params.toString();
  }, [search, rootCategory, isMme, isTool, ownership]);
  const currentQuery = useRef(query);
  currentQuery.current = query;

  const load = useCallback(async (offset = 0) => {
    if (currentQuery.current !== query) return;
    const append = offset > 0;
    if (append && request.current.pending) return;
    request.current.controller?.abort();
    const controller = new AbortController();
    const id = request.current.id + 1;
    request.current = { id, controller, pending: true };
    const isCurrent = () => request.current.id === id && currentQuery.current === query && !controller.signal.aborted;
    setError('');
    setLoading(!append);
    setLoadingMore(append);
    if (!append) {
      setAssets([]);
      setNextOffset(null);
    }
    try {
      const response = await fetch(`/api/unified-assets?${query}&offset=${offset}`, {
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok || !result.success || !Array.isArray(result.data)) {
        throw new Error(result.error || 'Failed to fetch assets');
      }
      if (!isCurrent()) return;
      const page = result.data as UnifiedAsset[];
      setAssets((previous) => {
        const unique = new Map((append ? previous : []).map((asset) => [asset.assetnumber, asset]));
        page.forEach((asset) => unique.set(asset.assetnumber, asset));
        return Array.from(unique.values());
      });
      setNextOffset(result.pagination?.hasMore ? result.pagination.nextOffset : null);
    } catch (cause) {
      if (isCurrent()) setError(cause instanceof Error ? cause.message : 'Failed to fetch assets');
    } finally {
      if (isCurrent()) {
        request.current.pending = false;
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [query]);

  useEffect(() => {
    void load();
    return () => request.current.controller?.abort();
  }, [load]);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/asset-categories', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Failed to fetch asset categories');
        const result = await response.json();
        if (!controller.signal.aborted) {
          setCategories(Array.isArray(result.data) ? result.data : []);
        }
      })
      .catch((cause) => {
        if (!controller.signal.aborted) console.error('Error fetching asset categories:', cause);
      });
    return () => controller.abort();
  }, []);

  const createAsset = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch('/api/unified-assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!result.success) {
        alert(result.error || 'Failed to create asset');
        return;
      }
      setForm(emptyForm);
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={fap.page}>
      <div className={fap.listContainer}>
        <PageHeader
          eyebrow="Asset intelligence"
          title={isMme === 'true' ? 'MME Asset Register' : 'Asset Register'}
          description="A unified operational view of every asset, with ownership, calibration, and custody context kept close at hand."
          icon={BuildingOffice2Icon}
          meta={
            <>
              <span className="app-badge">{loading ? <EpcoraSpinner size="sm" label="Loading asset records…" /> : `${assets.length} records loaded`}</span>
              {isMme === 'true' && <span className="app-badge border-accent-teal/25 bg-accent-teal/10 text-accent-teal">MME view</span>}
            </>
          }
        />

        <section className={`${fap.card} ${fap.cardPadding} mb-6`} aria-label="Asset filters">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <h2 className={fap.sectionTitle}>Find an asset</h2>
              <p className={fap.sectionDesc}>Search by identifier or narrow the register by classification.</p>
            </div>
            <MagnifyingGlassIcon className="hidden h-5 w-5 text-text-muted sm:block" aria-hidden />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input
            className={fap.input}
            placeholder="Search number, name, or serial"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className={fap.select} value={rootCategory} onChange={(e) => setRootCategory(e.target.value)}>
            <option value="">All root categories</option>
            {roots.map((category) => (
              <option key={category._id} value={category.name}>{category.name}</option>
            ))}
          </select>
          <select className={fap.select} value={isMme} onChange={(e) => setIsMme(e.target.value)}>
            <option value="">All assets</option>
            <option value="true">MME only</option>
            <option value="false">Non-MME only</option>
          </select>
          <select className={fap.select} value={isTool} onChange={(e) => setIsTool(e.target.value)}>
            <option value="">Assets and tools</option>
            <option value="true">Tools under 500 SR</option>
            <option value="false">Assets 500 SR and above</option>
          </select>
          <select className={fap.select} value={ownership} onChange={(e) => setOwnership(e.target.value)}>
            <option value="">Own and rental</option>
            <option value="own">Own equipment</option>
            <option value="rental">Rental equipment</option>
          </select>
          <button type="button" className={fap.btnPrimary} onClick={() => void load()}>
            <MagnifyingGlassIcon className="h-4 w-4" /> Search
          </button>
          </div>
        </section>

        {isAdmin && (
          <details className={`${fap.card} mb-6 overflow-hidden`}>
            <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-5 py-4 text-sm font-semibold text-text-primary transition-colors hover:bg-primary-slate md:px-6">
              <span className="app-icon-box !h-9 !w-9 !rounded-[10px]"><PlusIcon className="h-4 w-4" /></span>
              <span><span className="block">Add a new asset</span><span className="mt-0.5 block text-xs font-normal text-text-muted">Create a register entry and assign its core classification.</span></span>
            </summary>
            <form onSubmit={createAsset} className="grid grid-cols-1 gap-4 border-t border-primary-light p-5 md:grid-cols-3 md:p-6">
            <input className={fap.input} required placeholder="Asset number (R... for rental)" value={form.assetnumber} onChange={(e) => setForm({ ...form, assetnumber: e.target.value })} />
            <input className={fap.input} required placeholder="Description" value={form.assetdescription} onChange={(e) => setForm({ ...form, assetdescription: e.target.value })} />
            <select className={fap.select} value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
              <option value="">Select category</option>
              {categories.map((category) => (
                <option key={category._id} value={category._id}>{category.path.join(' / ')}</option>
              ))}
            </select>
            <input className={fap.input} placeholder="Manufacturer" value={form.assetmanufacturer} onChange={(e) => setForm({ ...form, assetmanufacturer: e.target.value })} />
            <input className={fap.input} placeholder="Model" value={form.assetmodel} onChange={(e) => setForm({ ...form, assetmodel: e.target.value })} />
            <input className={fap.input} placeholder="Serial number" value={form.assetserialnumber} onChange={(e) => setForm({ ...form, assetserialnumber: e.target.value })} />
            <label className="flex items-center gap-3 text-sm text-[#0F172A] dark:text-[#F8F9FA]">
              <input type="checkbox" checked={form.isMme} onChange={(e) => setForm({ ...form, isMme: e.target.checked })} />
              This asset is MME
            </label>
            <button type="submit" className={fap.btnPrimary} disabled={saving}>{saving ? 'Saving...' : 'Add Asset'}</button>
            </form>
          </details>
        )}

        {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}
        <div className={`${fap.card} overflow-x-auto`}>
          {loading ? (
            <div className="flex justify-center p-8"><EpcoraSpinner size="lg" label="Loading assets…" /></div>
          ) : assets.length === 0 ? (
            <div className="p-8 text-sm text-[#64748B]">No assets in the unified register yet.</div>
          ) : (
            <table className="app-data-table min-w-[900px]">
              <thead>
                <tr>
                  <th className="px-4 py-3">Asset Number</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">MME</th>
                  <th className="px-4 py-3">Ownership</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {assets.map((asset) => (
                  <tr key={asset.assetnumber}>
                    <td className="px-4 py-3">
                      <Link className={fap.link} href={`/assets/${encodeURIComponent(asset.assetnumber)}`}>{asset.assetnumber}</Link>
                    </td>
                    <td className="px-4 py-3">{asset.assetdescription}</td>
                    <td className="px-4 py-3">{asset.categoryPath.join(' / ') || asset.rootCategory || '—'}</td>
                    <td className="px-4 py-3">{asset.isTool ? 'Tool' : 'Asset'}</td>
                    <td className="px-4 py-3">{asset.isMme ? 'Yes' : 'No'}</td>
                    <td className="px-4 py-3">{asset.isRental ? 'Rental' : 'Own'}</td>
                    <td className="px-4 py-3"><span className={statusBadgeClass(asset.assetstatus || '')}>{asset.assetstatus || '—'}</span></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Link className={fap.link} href={`/assets/${encodeURIComponent(asset.assetnumber)}`}>View</Link>
                        {isAdmin && (
                          <Link className={fap.link} href={`/assets/${encodeURIComponent(asset.assetnumber)}/edit`}>Edit</Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {!loading && nextOffset !== null && (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              className={fap.btnPrimary}
              disabled={loadingMore}
              onClick={() => void load(nextOffset)}
            >
              {loadingMore ? <EpcoraSpinner size="sm" label="Loading more assets…" /> : 'More'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function UnifiedAssetsPage() {
  return (
    <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center p-8"><EpcoraSpinner size="lg" label="Loading asset register…" /></div>}>
      <UnifiedAssetsPageInner />
    </Suspense>
  );
}
