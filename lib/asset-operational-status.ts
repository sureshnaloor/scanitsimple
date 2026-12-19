import {
  calibrationIsRequired,
  isCustodyClosed,
  normalizeCalibrationRecord,
  parseRecordDate,
  riyadhDay,
  type AssetRecordInput,
} from './asset-record-validation';

/** Non-sensitive flags can also be returned to QR/public visitors. */
export interface AssetOperationalStatus {
  hasCurrentCustody: boolean;
  hasCurrentCalibration: boolean;
}

export function hasCurrentCustody(record: AssetRecordInput | null): boolean {
  return !!record && Object.keys(record).length > 0 && record.isHistory !== true && !isCustodyClosed(record);
}

export function hasCurrentCalibration(record: AssetRecordInput | null, now = new Date()): boolean {
  if (!record || record.isHistory === true || !calibrationIsRequired(record)) return false;
  const row = normalizeCalibrationRecord(record);
  const end = parseRecordDate(row.calibrationtodate);
  if (!end || riyadhDay(end) < riyadhDay(now)) return false;
  const start = parseRecordDate(row.calibrationdate);
  return !start || riyadhDay(start) <= riyadhDay(now);
}

export function assetAlertConditions(
  asset: { isMme: boolean; calibration: { required: boolean } },
  status: AssetOperationalStatus,
) {
  return {
    custody: !status.hasCurrentCustody,
    calibration: asset.isMme && asset.calibration.required === true && !status.hasCurrentCalibration,
  };
}
