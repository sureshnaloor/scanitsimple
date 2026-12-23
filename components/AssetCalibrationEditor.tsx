'use client';

import { useEffect, useState } from 'react';
import { fap } from '@/lib/fixedAssetPageDesign';
import type { AssetCurrentCalibration } from '@/types/unified-asset';
import { isHistoricalRecord, useAssetRecords } from '@/lib/use-asset-records';
import AssetRecordHistory, { CalibrationRecordDisplay } from '@/components/AssetRecordHistory';
import { validateCalibrationRecord } from '@/lib/asset-record-validation';
import EpcoraSpinner from '@/app/components/EpcoraSpinner';

function toDateInput(value: string | Date | null | undefined): string {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toISOString().slice(0, 10);
}

const emptyCalibration = (required: boolean): AssetCurrentCalibration => ({
  calibrationRequired: required ? 'Required' : 'Not Required',
  idleCalibrationDuration: '',
  idlePeriodFrom: null,
  idlePeriodTo: null,
  calibratedby: '',
  calibrationdate: null,
  calibrationtodate: null,
  calibrationpo: '',
  calibfile: '',
  calibcertificate: '',
});

export default function AssetCalibrationEditor({
  assetnumber,
  value,
  required,
  canEdit,
  onSaved,
}: {
  assetnumber: string;
  value: AssetCurrentCalibration | null;
  required: boolean;
  canEdit: boolean;
  onSaved: (next: AssetCurrentCalibration | null) => void;
}) {
  const { current, history, loading, error: loadError, save: saveRecord } = useAssetRecords('calibrations', assetnumber, value, onSaved);
  const [form, setForm] = useState<AssetCurrentCalibration>(emptyCalibration(required));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setForm(current ?? emptyCalibration(required));
  }, [current, required]);

  const save = async () => {
    const validation = validateCalibrationRecord({ ...form });
    if (validation) { setMessage(validation); return; }
    setSaving(true);
    setMessage(null);
    try {
      await saveRecord(form);
      if (isHistoricalRecord('calibrations', form)) setForm(emptyCalibration(required));
      setMessage(isHistoricalRecord('calibrations', form) ? 'Expired calibration saved to read-only history.' : 'Calibration details saved.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to save calibration');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {loadError && <p role="alert" className={fap.errorBox}>{loadError}</p>}
      {loading ? <EpcoraSpinner label="Loading calibration…" /> : !canEdit ? (
        current ? <CalibrationRecordDisplay value={current} /> : <p className={fap.textMuted}>No current calibration.</p>
      ) : <form onSubmit={(event) => { event.preventDefault(); void save(); }} className="space-y-4">
      <p className={`text-xs ${fap.textMuted}`}>Fields marked * are required. Expired certificates appear in read-only history; add a new certificate here.</p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label>
          <span className={fap.label}>Calibration required</span>
          <select
            className={fap.select}
            value={form.calibrationRequired}
            onChange={(e) => setForm(e.target.value === 'Not Required'
              ? { ...form, ...emptyCalibration(false) }
              : { ...form, calibrationRequired: 'Required' })}
          >
            <option value="Required">Required</option>
            <option value="Not Required">Not Required</option>
          </select>
        </label>
        {form.calibrationRequired !== 'Not Required' && <>
        <label>
          <span className={fap.label}>Calibrated by *</span>
          <input required className={fap.input} value={form.calibratedby} onChange={(e) => setForm({ ...form, calibratedby: e.target.value })} />
        </label>
        <label>
          <span className={fap.label}>Calibration from *</span>
          <input
            type="date"
            required
            className={fap.input}
            value={toDateInput(form.calibrationdate)}
            onChange={(e) => setForm({ ...form, calibrationdate: e.target.value || null })}
          />
        </label>
        <label>
          <span className={fap.label}>Calibration to *</span>
          <input
            type="date"
            required
            min={toDateInput(form.calibrationdate)}
            className={fap.input}
            value={toDateInput(form.calibrationtodate)}
            onChange={(e) => setForm({ ...form, calibrationtodate: e.target.value || null })}
          />
        </label>
        <label>
          <span className={fap.label}>Certificate number *</span>
          <input required className={fap.input} value={form.calibcertificate} onChange={(e) => setForm({ ...form, calibcertificate: e.target.value })} />
        </label>
        <label>
          <span className={fap.label}>Certificate file / ref</span>
          <input className={fap.input} value={form.calibfile} onChange={(e) => setForm({ ...form, calibfile: e.target.value })} />
        </label>
        <label>
          <span className={fap.label}>Idle from</span>
          <input
            type="date"
            className={fap.input}
            value={toDateInput(form.idlePeriodFrom)}
            onChange={(e) => setForm({ ...form, idlePeriodFrom: e.target.value || null })}
          />
        </label>
        <label>
          <span className={fap.label}>Idle to</span>
          <input
            type="date"
            className={fap.input}
            value={toDateInput(form.idlePeriodTo)}
            min={toDateInput(form.idlePeriodFrom)}
            onChange={(e) => setForm({ ...form, idlePeriodTo: e.target.value || null })}
          />
        </label>
        </>}
      </div>
      <button type="submit" className={fap.btnPrimary} disabled={saving || !!loadError}>
        {saving ? 'Saving...' : 'Save calibration'}
      </button>
      {message ? <p role="status" className={`text-sm ${fap.textSecondary}`}>{message}</p> : null}
      </form>}
      <AssetRecordHistory title="Calibration history" count={history.length}>
        {history.map((record, index) => <CalibrationRecordDisplay key={`${String(record.calibrationtodate)}-${index}`} value={record} />)}
      </AssetRecordHistory>
    </div>
  );
}
