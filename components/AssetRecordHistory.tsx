'use client';

import { fap } from '@/lib/fixedAssetPageDesign';
import { recordDate } from '@/lib/use-asset-records';
import type { AssetCurrentCalibration, AssetCurrentCustody } from '@/types/unified-asset';

export function CustodyRecordDisplay({ value }: { value: AssetCurrentCustody }) {
  const fields: [string, unknown][] = [
    ['Custodian', [value.employeenumber, value.employeename || value.name].filter(Boolean).join(' · ')],
    ['Employee / actual user', [value.actualUserNo, value.actualUserName].filter(Boolean).join(' · ')],
    ['Location type', value.locationType],
    ['Location', value.premisesLabel || value.warehouseLocation || value.campOfficeLocation || value.location],
    ['City', value.warehouseCity || value.custodyCity],
    ['Project', [value.project, value.projectname].filter(Boolean).join(' · ')],
    ['Custody from', recordDate(value.custodyfrom)],
    ['Custody to', recordDate(value.custodyto) || 'Current'],
    ['Document number', value.documentnumber],
    ['Rack / bin / pallet', value.rackBinPallet],
    ['Shed / room', value.shedRoomNumber],
    ['Floor / room', value.floorRoom],
    ['Occupant', value.occupant],
    ['Container / rack', value.containerNumberRack],
    ['Remarks', value.custodyRemark],
  ];
  return <RecordFields fields={fields} />;
}

export function CalibrationRecordDisplay({ value }: { value: AssetCurrentCalibration }) {
  return <RecordFields fields={[
    ['Calibration required', value.calibrationRequired],
    ['Calibrated by', value.calibratedby],
    ['Calibration from', recordDate(value.calibrationdate)],
    ['Calibration to', recordDate(value.calibrationtodate)],
    ['Certificate number', value.calibcertificate],
    ['Certificate file / reference', value.calibfile],
    ['Purchase order', value.calibrationpo],
    ['Idle from', recordDate(value.idlePeriodFrom)],
    ['Idle to', recordDate(value.idlePeriodTo)],
  ]} />;
}

function RecordFields({ fields }: { fields: [string, unknown][] }) {
  return (
    <dl className={`${fap.surfaceBorder} grid grid-cols-1 gap-3 p-4 text-sm md:grid-cols-2`}>
      {fields.filter(([, value]) => value !== '' && value !== undefined && value !== null).map(([label, value]) => (
        <div key={label}>
          <dt className={fap.fieldLabel}>{label}</dt>
          <dd className={fap.textPrimary}>{String(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function AssetRecordHistory({ title, children, count }: { title: string; children: React.ReactNode; count: number }) {
  return (
    <section className="mt-6 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-700" aria-label={title}>
      <h3 className={`font-semibold ${fap.textPrimary}`}>{title}</h3>
      <p className={`text-xs ${fap.textMuted}`}>Read-only · {count ? 'Up to 5 most recent records' : 'No history records'}</p>
      {children}
    </section>
  );
}
