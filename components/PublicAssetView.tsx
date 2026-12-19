'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Calendar, MapPin, Package, Tag, Wrench } from 'lucide-react';

import FixedAssetBreadcrumb from '@/app/components/fixedasset/FixedAssetBreadcrumb';
import FixedAssetDetailShell from '@/app/components/fixedasset/FixedAssetDetailShell';
import FixedAssetSection from '@/app/components/fixedasset/FixedAssetSection';
import FixedAssetStatusBadge from '@/app/components/fixedasset/FixedAssetStatusBadge';
import { AssetQRCode } from '@/components/AssetQRCode';
import AssetCalibrationEditor from '@/components/AssetCalibrationEditor';
import AssetCustodyEditor from '@/components/AssetCustodyEditor';
import AssetOperationalAlerts from '@/components/AssetOperationalAlerts';
import { hasCurrentCalibration, hasCurrentCustody, type AssetOperationalStatus } from '@/lib/asset-operational-status';
import { useAccess } from '@/lib/use-access';
import { fap, formatCurrency } from '@/lib/fixedAssetPageDesign';
import type { AssetCurrentCalibration, AssetCurrentCustody, AssetMaintenanceRecord, UnifiedAsset } from '@/types/unified-asset';

const MASK = '***';

function dOut(value: string | Date | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function textOrDash(value: unknown): string {
  if (value === MASK) return MASK;
  const text = String(value ?? '').trim();
  return text || '—';
}

function Field({ label, value }: { label: string; value: unknown }) {
  return (
    <div className={fap.surfaceBorder + ' px-4 py-3'}>
      <p className={fap.fieldLabel}>{label}</p>
      <p className={`text-sm ${fap.textPrimary}`}>{textOrDash(value)}</p>
    </div>
  );
}

export default function PublicAssetView({ assetnumber }: { assetnumber: string }) {
  const { isGuest, isSignedIn, status, canEditCustodyCalibration } = useAccess();
  const [asset, setAsset] = useState<UnifiedAsset | null>(null);
  const [records, setRecords] = useState<AssetMaintenanceRecord[]>([]);
  const [operationalStatus, setOperationalStatus] = useState<AssetOperationalStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hideSensitive = status === 'loading' || isGuest;

  useEffect(() => {
    if (!assetnumber) return;
    const load = async () => {
      try {
        setLoading(true);
        setOperationalStatus(null);
        setError(null);
        const encoded = encodeURIComponent(assetnumber);
        const [assetRes, maintRes] = await Promise.all([
          fetch(`/api/unified-assets/${encoded}`),
          fetch(`/api/unified-assets/${encoded}/maintenance`),
        ]);
        const assetJson = await assetRes.json();
        if (!assetRes.ok || !assetJson.data) {
          throw new Error(assetJson.error || 'Asset not found');
        }
        const maintJson = await maintRes.json();
        const nextAsset = assetJson.data as UnifiedAsset;
        setAsset(nextAsset);
        setOperationalStatus(assetJson.operationalStatus ?? null);
        setRecords(Array.isArray(maintJson.data) ? maintJson.data : []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load asset');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [assetnumber, isSignedIn]);

  useEffect(() => {
    if (loading) return;
    const hash = window.location.hash.replace('#', '');
    if (hash === 'calibration' || hash === 'custody' || hash === 'preventive' || hash === 'shutdown') {
      document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [loading]);

  const preventiveRecords = useMemo(
    () => records.filter((record) => record.kind === 'preventive'),
    [records]
  );
  const shutdownRecords = useMemo(
    () => records.filter((record) => record.kind === 'breakdown' || record.kind === 'oncall'),
    [records]
  );
  const listHref = asset?.isTool ? '/tools' : asset?.isMme ? '/mme' : '/assets';
  const qrType = asset?.isTool ? 'Tool' : asset?.isMme ? 'mme' : 'fixedasset';
  const acquisitionValue = hideSensitive ? MASK : formatCurrency(asset?.acquiredvalue);

  return (
    <FixedAssetDetailShell>
      <FixedAssetBreadcrumb
        items={[
          { label: asset?.isTool ? 'Tools' : asset?.isMme ? 'MME Equipment' : 'Assets', href: isSignedIn ? listHref : undefined },
          { label: assetnumber },
        ]}
      />

      {loading && (
        <div className="flex justify-center py-20">
          <div className={fap.spinner} />
        </div>
      )}

      {!loading && error && <div className={fap.errorBox}>{error}</div>}

      {!loading && asset && (
        <>
          <AssetOperationalAlerts assetnumber={asset.assetnumber} isMme={asset.isMme}
            calibrationRequired={asset.calibration.required} status={operationalStatus} />
          <div className={`${fap.card} ${fap.cardPadding} mb-8`}>
            <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
              <div className={fap.iconBox}>
                {asset.isMme ? (
                  <Wrench className="h-12 w-12 text-[#00B4D8]" strokeWidth={1.5} />
                ) : (
                  <Package className="h-12 w-12 text-[#00B4D8]" strokeWidth={1.5} />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <span className={fap.idBadge}>
                  <Tag className="h-3.5 w-3.5" />
                  {asset.assetnumber}
                </span>
                <h1 className="mt-3 text-2xl font-bold text-[#0F172A] dark:text-[#F8F9FA] md:text-4xl">
                  {asset.assetdescription || '—'}
                </h1>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {asset.assetcategory ? (
                    <span className="rounded-full bg-[rgba(0,180,216,0.15)] px-3 py-1 text-xs font-semibold text-[#00B4D8]">
                      {asset.assetcategory}
                    </span>
                  ) : null}
                  {asset.isTool ? (
                    <span className="rounded-full bg-[rgba(16,185,129,0.15)] px-3 py-1 text-xs font-semibold text-[#10B981]">
                      Tool
                    </span>
                  ) : null}
                  {asset.isMme ? (
                    <span className="rounded-full bg-[rgba(0,180,216,0.15)] px-3 py-1 text-xs font-semibold text-[#00B4D8]">
                      MME
                    </span>
                  ) : null}
                  <FixedAssetStatusBadge status={asset.assetstatus ?? ''} />
                  <span className="text-base font-bold text-[#0F172A] dark:text-[#F8F9FA]">
                    {acquisitionValue}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-6 text-sm">
                  <div className="flex items-start gap-2 text-[#475569] dark:text-[#94A3B8]">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">Location</p>
                      <p className="text-[#0F172A] dark:text-[#F8F9FA]">{textOrDash(asset.location)}</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">Department</p>
                    <p className="text-[#0F172A] dark:text-[#F8F9FA]">{textOrDash(asset.department)}</p>
                  </div>
                  <div className="flex items-start gap-2 text-[#475569] dark:text-[#94A3B8]">
                    <Calendar className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">Acquired</p>
                      <p className="text-[#0F172A] dark:text-[#F8F9FA]">{dOut(asset.acquireddate)}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-6">
              <FixedAssetSection title="Asset Details" defaultExpanded>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <Field label="Asset Number" value={asset.assetnumber} />
                  <Field label="Asset Description" value={asset.assetdescription} />
                  <Field label="Acquisition Date" value={dOut(asset.acquireddate)} />
                  <Field label="Acquisition Value" value={acquisitionValue} />
                  <Field label="Asset Category" value={asset.assetcategory} />
                  <Field label="Asset Subcategory" value={asset.assetsubcategory} />
                  <Field label="Asset Status" value={asset.assetstatus} />
                  <div className={`${fap.surfaceBorder} px-4 py-3 md:col-span-2`}>
                    <p className={fap.fieldLabel}>Asset Notes</p>
                    <p className={`min-h-[4rem] text-sm ${fap.textPrimary}`}>
                      {hideSensitive ? MASK : textOrDash(asset.assetnotes)}
                    </p>
                  </div>
                  <Field label="Model" value={asset.assetmodel} />
                  <Field label="Manufacturer" value={asset.assetmanufacturer} />
                  <Field label="Serial Number" value={asset.assetserialnumber} />
                  <Field label="Accessories" value={asset.accessories} />
                  <Field label="Legacy Asset Number" value={asset.legacyassetnumber} />
                  <Field label="Any Other Identifier" value={asset.anyotheridentifier} />
                </div>
              </FixedAssetSection>

              {asset.isMme && (
                <FixedAssetSection title="Calibration Details" sectionId="calibration" defaultExpanded>
                  {hideSensitive ? (
                    <p className={`text-sm ${fap.textPrimary}`}>{MASK}</p>
                  ) : (
                    <AssetCalibrationEditor
                      assetnumber={asset.assetnumber}
                      value={asset.currentCalibration}
                      required={asset.calibration.required}
                      canEdit={canEditCustodyCalibration}
                      onSaved={(next: AssetCurrentCalibration | null) => {
                        setOperationalStatus((previous) => previous ? {
                          ...previous, hasCurrentCalibration: hasCurrentCalibration(next ? { ...next } : null),
                        } : previous);
                        setAsset({
                          ...asset,
                          currentCalibration: next,
                          calibration: {
                            ...asset.calibration,
                            required: next?.calibrationRequired !== 'Not Required',
                            idlePeriodFrom: next?.idlePeriodFrom ? String(next.idlePeriodFrom).slice(0, 10) : null,
                            idlePeriodTo: next?.idlePeriodTo ? String(next.idlePeriodTo).slice(0, 10) : null,
                          },
                        });
                      }}
                    />
                  )}
                </FixedAssetSection>
              )}

              <FixedAssetSection title="Custody Details" sectionId="custody" defaultExpanded>
                {hideSensitive ? (
                  <p className={`text-sm ${fap.textPrimary}`}>{MASK}</p>
                ) : (
                  <AssetCustodyEditor
                    assetnumber={asset.assetnumber}
                    value={asset.currentCustody}
                    canEdit={canEditCustodyCalibration}
                    onSaved={(next: AssetCurrentCustody | null) => {
                      setOperationalStatus((previous) => previous ? {
                        ...previous, hasCurrentCustody: hasCurrentCustody(next ? { ...next } : null),
                      } : previous);
                      setAsset({ ...asset, currentCustody: next });
                    }}
                  />
                )}
              </FixedAssetSection>

              <FixedAssetSection title="Preventive Maintenance" sectionId="preventive" defaultExpanded>
                {hideSensitive ? (
                  <p className={`text-sm ${fap.textPrimary}`}>{MASK}</p>
                ) : asset.preventiveSchedule.length === 0 && preventiveRecords.length === 0 ? (
                  <p className={`text-sm ${fap.textMuted}`}>No preventive maintenance records.</p>
                ) : (
                  <div className="space-y-2">
                    {asset.preventiveSchedule.map((item) => (
                      <div key={item.id} className={`${fap.surfaceBorder} px-4 py-3 text-sm ${fap.textPrimary}`}>
                        {`${item.name}${item.nextDue ? ` · Next due ${item.nextDue}` : ''}`}
                      </div>
                    ))}
                    {preventiveRecords.map((record) => (
                      <div key={record.id || record._id} className={`${fap.surfaceBorder} px-4 py-3 text-sm ${fap.textPrimary}`}>
                        {`${record.maintenanceTypeName || record.description || 'Preventive work'} · ${dOut(record.actualDate || record.workDate)}${record.remarks ? ` · ${record.remarks}` : ''}`}
                      </div>
                    ))}
                  </div>
                )}
              </FixedAssetSection>

              <FixedAssetSection title="Shutdown Maintenance" sectionId="shutdown" defaultExpanded>
                {hideSensitive ? (
                  <p className={`text-sm ${fap.textPrimary}`}>{MASK}</p>
                ) : shutdownRecords.length === 0 ? (
                  <p className={`text-sm ${fap.textMuted}`}>No shutdown or breakdown maintenance records.</p>
                ) : (
                  <div className="space-y-2">
                    {shutdownRecords.map((record) => (
                      <div key={record.id || record._id} className={`${fap.surfaceBorder} px-4 py-3 text-sm ${fap.textPrimary}`}>
                        {`${record.maintenanceTypeName || record.description || 'Shutdown work'} · ${dOut(record.actualDate || record.workDate)}${record.remarks ? ` · ${record.remarks}` : ''}`}
                      </div>
                    ))}
                  </div>
                )}
              </FixedAssetSection>
            </div>

            <aside className={`${fap.sidebarSticky} space-y-4`}>
              <div className={`${fap.card} ${fap.cardPadding} text-center`}>
                <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-[#64748B]">QR Code</h2>
                <div className="mx-auto inline-flex rounded-xl bg-white p-4">
                  <AssetQRCode
                    assetNumber={asset.assetnumber}
                    assetDescription={asset.assetdescription}
                    assetType={qrType}
                  />
                </div>
                <p className="mt-4 font-mono text-sm text-[#00B4D8]">{asset.assetnumber}</p>
                <p className="mt-1 text-xs text-[#64748B]">Scan to view this asset</p>
              </div>

              <div className={`${fap.card} ${fap.cardPadding}`}>
                <h2 className="mb-3 text-sm font-semibold text-[#0F172A] dark:text-[#F8F9FA]">Quick info</h2>
                <dl className="space-y-3 text-sm">
                  <div>
                    <dt className={fap.fieldLabel}>Subcategory</dt>
                    <dd className="text-[#0F172A] dark:text-[#F8F9FA]">{textOrDash(asset.assetsubcategory)}</dd>
                  </div>
                  <div>
                    <dt className={fap.fieldLabel}>Model</dt>
                    <dd className="text-[#0F172A] dark:text-[#F8F9FA]">{textOrDash(asset.assetmodel)}</dd>
                  </div>
                  <div>
                    <dt className={fap.fieldLabel}>Manufacturer</dt>
                    <dd className="text-[#0F172A] dark:text-[#F8F9FA]">{textOrDash(asset.assetmanufacturer)}</dd>
                  </div>
                  <div>
                    <dt className={fap.fieldLabel}>Serial number</dt>
                    <dd className="text-[#0F172A] dark:text-[#F8F9FA]">{textOrDash(asset.assetserialnumber)}</dd>
                  </div>
                </dl>
                {isSignedIn && (
                  <Link href={`/assets/${encodeURIComponent(asset.assetnumber)}/edit`} className={`${fap.btnPrimary} mt-4 w-full`}>
                    Edit asset
                  </Link>
                )}
                {isSignedIn && (
                  <Link href={`/loglocation?asset=${encodeURIComponent(asset.assetnumber)}`} className={`${fap.btnPrimary} mt-3 w-full`}>
                    <MapPin className="h-4 w-4" />
                    Log Location
                  </Link>
                )}
                {isSignedIn && (
                  <Link href={listHref} className={`${fap.btnSecondary} mt-3 w-full`}>
                    Back to list
                  </Link>
                )}
              </div>
            </aside>
          </div>
        </>
      )}
    </FixedAssetDetailShell>
  );
}
