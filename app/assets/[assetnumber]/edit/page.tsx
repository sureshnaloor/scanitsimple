'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useAccess } from '@/lib/use-access';
import { fap } from '@/lib/fixedAssetPageDesign';
import AssetCalibrationEditor from '@/components/AssetCalibrationEditor';
import AssetCustodyEditor from '@/components/AssetCustodyEditor';
import AssetOperationalAlerts from '@/components/AssetOperationalAlerts';
import { hasCurrentCalibration, hasCurrentCustody, type AssetOperationalStatus } from '@/lib/asset-operational-status';
import { FUEL_TYPES, type AssetCategoryNode, type AssetCurrentCalibration, type AssetCurrentCustody, type AssetMaintenanceRecord, type UnifiedAsset } from '@/types/unified-asset';
import EpcoraSpinner from '@/app/components/EpcoraSpinner';

export default function UnifiedAssetDetailPage() {
  const params = useParams();
  const assetnumber = typeof params?.assetnumber === 'string' ? decodeURIComponent(params.assetnumber) : '';
  const { isAdmin, canEditCustodyCalibration } = useAccess();
  const [asset, setAsset] = useState<UnifiedAsset | null>(null);
  const [categories, setCategories] = useState<AssetCategoryNode[]>([]);
  const [records, setRecords] = useState<AssetMaintenanceRecord[]>([]);
  const [operationalStatus, setOperationalStatus] = useState<AssetOperationalStatus | null>(null);
  const [saving, setSaving] = useState(false);
  const [maintForm, setMaintForm] = useState({ kind: 'preventive', maintenanceTypeName: '', actualDate: '', remarks: '' });
  const [spareForm, setSpareForm] = useState({ partNumber: '', name: '', quantity: '1', notes: '' });
  const [scheduleForm, setScheduleForm] = useState({ name: '', intervalDays: '', nextDue: '', notes: '' });

  const load = async () => {
    const [assetRes, categoryRes, maintRes] = await Promise.all([
      fetch(`/api/unified-assets/${encodeURIComponent(assetnumber)}`),
      fetch('/api/asset-categories'),
      fetch(`/api/unified-assets/${encodeURIComponent(assetnumber)}/maintenance`),
    ]);
    const assetJson = await assetRes.json();
    const categoryJson = await categoryRes.json();
    const maintJson = await maintRes.json();
    setAsset(assetJson.data ?? null);
    setOperationalStatus(assetJson.operationalStatus ?? null);
    setCategories(Array.isArray(categoryJson.data) ? categoryJson.data : []);
    setRecords(Array.isArray(maintJson.data) ? maintJson.data : []);
  };

  useEffect(() => {
    if (assetnumber) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assetnumber]);

  const isTransport = useMemo(
    () => asset?.rootCategory === 'Transport' || asset?.categoryPath[0] === 'Transport',
    [asset]
  );
  const isLightVehicle = useMemo(
    () => asset?.categoryPath.includes('Light Vehicle') || asset?.categoryPath.includes('Pick-up') || asset?.categoryPath.includes('Sedan') || asset?.categoryPath.includes('SUV'),
    [asset]
  );

  const saveAsset = async () => {
    if (!asset) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/unified-assets/${encodeURIComponent(asset.assetnumber)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(asset),
      });
      const result = await response.json();
      if (!result.success) {
        alert(result.error || 'Failed to update asset');
        return;
      }
      setAsset(result.data);
    } finally {
      setSaving(false);
    }
  };

  const addSpare = () => {
    if (!asset || !spareForm.name.trim()) return;
    setAsset({
      ...asset,
      spares: [
        ...asset.spares,
        {
          id: `${Date.now()}`,
          partNumber: spareForm.partNumber,
          name: spareForm.name,
          quantity: Number(spareForm.quantity) || 0,
          notes: spareForm.notes,
        },
      ],
    });
    setSpareForm({ partNumber: '', name: '', quantity: '1', notes: '' });
  };

  const addSchedule = () => {
    if (!asset || !scheduleForm.name.trim()) return;
    setAsset({
      ...asset,
      preventiveSchedule: [
        ...asset.preventiveSchedule,
        {
          id: `${Date.now()}`,
          name: scheduleForm.name,
          intervalDays: scheduleForm.intervalDays ? Number(scheduleForm.intervalDays) : null,
          lastDone: null,
          nextDue: scheduleForm.nextDue || null,
          notes: scheduleForm.notes,
        },
      ],
    });
    setScheduleForm({ name: '', intervalDays: '', nextDue: '', notes: '' });
  };

  const addMaintenance = async (event: React.FormEvent) => {
    event.preventDefault();
    const response = await fetch(`/api/unified-assets/${encodeURIComponent(assetnumber)}/maintenance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(maintForm),
    });
    const result = await response.json();
    if (!result.success) {
      alert(result.error || 'Failed to add maintenance record');
      return;
    }
    setMaintForm({ kind: 'preventive', maintenanceTypeName: '', actualDate: '', remarks: '' });
    await load();
  };

  if (!asset) {
    return (
      <div className={fap.page}>
        <div className={fap.detailContainer}>
          <div className="flex justify-center py-8"><EpcoraSpinner size="lg" label="Loading asset…" /></div>
        </div>
      </div>
    );
  }

  return (
    <div className={fap.page}>
      <div className={fap.detailContainer}>
        <AssetOperationalAlerts assetnumber={asset.assetnumber} isMme={asset.isMme}
          calibrationRequired={asset.calibration.required} status={operationalStatus} />
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <Link href="/assets" className={fap.breadcrumbLink}>Asset Register</Link>
            {' · '}
            <Link href={`/assets/${encodeURIComponent(asset.assetnumber)}`} className={fap.breadcrumbLink}>View public page</Link>
            <h1 className={fap.title}>{asset.assetnumber}</h1>
            <p className={fap.subtitle}>
              {asset.assetdescription}
              {asset.isTool ? ' · Tool' : ' · Asset'}
              {asset.isRental ? ' · Rental equipment' : ' · Own equipment'}
            </p>
          </div>
          {isAdmin && (
            <button type="button" className={fap.btnPrimary} onClick={saveAsset} disabled={saving}>
              {saving ? 'Saving...' : 'Save Asset'}
            </button>
          )}
        </div>

        <section className={`${fap.card} ${fap.cardPadding} mb-6 grid grid-cols-1 gap-4 md:grid-cols-2`}>
          <label>
            <span className={fap.label}>Description</span>
            <input className={fap.input} value={asset.assetdescription} disabled={!isAdmin} onChange={(e) => setAsset({ ...asset, assetdescription: e.target.value })} />
          </label>
          <label>
            <span className={fap.label}>Status</span>
            <input className={fap.input} value={asset.assetstatus} disabled={!isAdmin} onChange={(e) => setAsset({ ...asset, assetstatus: e.target.value })} />
          </label>
          <label>
            <span className={fap.label}>Category</span>
            <select
              className={fap.select}
              value={asset.categoryId || ''}
              disabled={!isAdmin}
              onChange={(e) => {
                const selected = categories.find((category) => category._id === e.target.value);
                setAsset({
                  ...asset,
                  categoryId: e.target.value || null,
                  categoryPath: selected?.path || [],
                  rootCategory: selected?.path[0] || asset.rootCategory,
                });
              }}
            >
              <option value="">Select category</option>
              {categories.map((category) => (
                <option key={category._id} value={category._id}>{category.path.join(' / ')}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-3 pt-6 text-sm">
            <input
              type="checkbox"
              checked={asset.isMme}
              disabled={!isAdmin}
              onChange={(e) => setAsset({
                ...asset,
                isMme: e.target.checked,
                calibration: { ...asset.calibration, required: e.target.checked },
              })}
            />
            This asset is MME
          </label>
        </section>

        {asset.isMme && (
          <section className={`${fap.card} ${fap.cardPadding} mb-6`}>
            <h2 className={`${fap.sectionTitle} mb-4`}>Calibration Details</h2>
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
          </section>
        )}

        <section className={`${fap.card} ${fap.cardPadding} mb-6`}>
          <h2 className={`${fap.sectionTitle} mb-4`}>Custody Details</h2>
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
        </section>

        {isTransport && (
          <section className={`${fap.card} ${fap.cardPadding} mb-6 grid grid-cols-1 gap-4 md:grid-cols-3`}>
            <label>
              <span className={fap.label}>Plate number</span>
              <input className={fap.input} disabled={!isAdmin} value={asset.plateNumber || ''} onChange={(e) => setAsset({ ...asset, plateNumber: e.target.value, attributes: { ...asset.attributes, plateNumber: e.target.value } })} />
            </label>
            <label>
              <span className={fap.label}>Chassis number</span>
              <input className={fap.input} disabled={!isAdmin} value={asset.chassisNumber || ''} onChange={(e) => setAsset({ ...asset, chassisNumber: e.target.value, attributes: { ...asset.attributes, chassisNumber: e.target.value } })} />
            </label>
            {isLightVehicle && (
              <label>
                <span className={fap.label}>Fuel type</span>
                <select
                  className={fap.select}
                  disabled={!isAdmin}
                  value={asset.fuelType || ''}
                  onChange={(e) => setAsset({ ...asset, fuelType: e.target.value, attributes: { ...asset.attributes, fuelType: e.target.value } })}
                >
                  <option value="">Select fuel type</option>
                  {FUEL_TYPES.map((fuel) => (
                    <option key={fuel} value={fuel}>{fuel}</option>
                  ))}
                </select>
              </label>
            )}
          </section>
        )}

        <section className={`${fap.card} ${fap.cardPadding} mb-6`}>
          <h2 className={fap.sectionTitle}>Spares</h2>
          <div className="mt-4 space-y-2">
            {asset.spares.map((spare) => (
              <div key={spare.id} className={fap.surfaceBorder + ' px-3 py-2 text-sm'}>
                {spare.name} {spare.partNumber ? `(${spare.partNumber})` : ''} · Qty {spare.quantity}
              </div>
            ))}
          </div>
          {isAdmin && (
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
              <input className={fap.input} placeholder="Part number" value={spareForm.partNumber} onChange={(e) => setSpareForm({ ...spareForm, partNumber: e.target.value })} />
              <input className={fap.input} placeholder="Spare name" value={spareForm.name} onChange={(e) => setSpareForm({ ...spareForm, name: e.target.value })} />
              <input className={fap.input} placeholder="Quantity" value={spareForm.quantity} onChange={(e) => setSpareForm({ ...spareForm, quantity: e.target.value })} />
              <button type="button" className={fap.btnSecondary} onClick={addSpare}>Add Spare</button>
            </div>
          )}
        </section>

        <section className={`${fap.card} ${fap.cardPadding} mb-6`}>
          <h2 className={fap.sectionTitle}>Preventive Maintenance Schedule</h2>
          <div className="mt-4 space-y-2">
            {asset.preventiveSchedule.map((item) => (
              <div key={item.id} className={fap.surfaceBorder + ' px-3 py-2 text-sm'}>
                {item.name} {item.nextDue ? `· Next due ${item.nextDue}` : ''}
              </div>
            ))}
          </div>
          {isAdmin && (
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
              <input className={fap.input} placeholder="Schedule name" value={scheduleForm.name} onChange={(e) => setScheduleForm({ ...scheduleForm, name: e.target.value })} />
              <input className={fap.input} placeholder="Interval days" value={scheduleForm.intervalDays} onChange={(e) => setScheduleForm({ ...scheduleForm, intervalDays: e.target.value })} />
              <input type="date" className={fap.input} value={scheduleForm.nextDue} onChange={(e) => setScheduleForm({ ...scheduleForm, nextDue: e.target.value })} />
              <button type="button" className={fap.btnSecondary} onClick={addSchedule}>Add Schedule</button>
            </div>
          )}
        </section>

        <section className={`${fap.card} ${fap.cardPadding}`}>
          <h2 className={fap.sectionTitle}>Maintenance Records</h2>
          <div className="mt-4 space-y-2">
            {records.map((record) => (
              <div key={record.id || record._id} className={fap.surfaceBorder + ' px-3 py-2 text-sm'}>
                {record.kind} · {record.maintenanceTypeName || record.description || 'Record'} {record.remarks ? `· ${record.remarks}` : ''}
              </div>
            ))}
          </div>
          {isAdmin && (
            <form onSubmit={addMaintenance} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
              <select className={fap.select} value={maintForm.kind} onChange={(e) => setMaintForm({ ...maintForm, kind: e.target.value })}>
                <option value="preventive">Preventive done</option>
                <option value="breakdown">Breakdown done</option>
                <option value="oncall">On-call</option>
                <option value="modification">Modification</option>
              </select>
              <input className={fap.input} required placeholder="Work done" value={maintForm.maintenanceTypeName} onChange={(e) => setMaintForm({ ...maintForm, maintenanceTypeName: e.target.value })} />
              <input type="date" className={fap.input} value={maintForm.actualDate} onChange={(e) => setMaintForm({ ...maintForm, actualDate: e.target.value })} />
              <button type="submit" className={fap.btnPrimary}>Add Record</button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
