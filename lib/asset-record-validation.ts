/** Browser-safe lifecycle rules shared by the API and custody/calibration editors. */
export type AssetRecordInput = Record<string, unknown>;

export const ASSET_RECORD_ERRORS = {
  employee: 'Select an employee',
  actualUser: 'Select the employee / actual user',
  locationType: 'Select a location type',
  custodyFrom: 'Custody from date is required',
  document: 'Document number is required',
  project: 'Select a project / WBS',
  projectLocation: 'Select a project location',
  warehouse: 'Select a warehouse location',
  office: 'Select a camp / office location',
  warehouseEmployee: 'Selected employee must be assigned to the selected warehouse',
  warehouseCustodian: 'Selected custodian must be assigned to the selected warehouse',
  calibratedBy: 'Calibrated by is required',
  calibrationFrom: 'Calibration from date is required',
  calibrationTo: 'Calibration to date is required',
  certificate: 'Calibration certificate number is required',
} as const;

export function recordText(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}

export function hasRecordValue(value: unknown): boolean {
  return value !== undefined && value !== null && (typeof value !== 'string' || value.trim() !== '');
}

export function normalizeLocationType(value: unknown): string {
  const type = recordText(value).toLowerCase().replace(/\s*\/\s*/g, '/').replace(/[\s-]+/g, '_');
  if (['camp/office', 'office/camp', 'camp_office', 'office', 'camp'].includes(type)) return 'camp/office';
  if (['project', 'project_site', 'site', 'department'].includes(type)) return 'project_site';
  return type;
}

/** Reject rollover dates (e.g. February 31), numeric timestamps, and non-ISO input. */
export function parseRecordDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value : null;
  const text = recordText(value);
  if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(text)) return null;
  const day = text.slice(0, 10);
  const date = new Date(`${day}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) return null;
  const parsed = new Date(text);
  return Number.isFinite(parsed.getTime()) ? parsed : null;
}

export function riyadhDay(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find((item) => item.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function isCustodyClosed(record: AssetRecordInput): boolean {
  // Even an invalid legacy closing date is filled and must never reopen a record.
  return hasRecordValue(record.custodyto ?? record.custodyTo);
}

export function calibrationIsRequired(record: AssetRecordInput): boolean {
  return record.calibrationRequired !== false &&
    recordText(record.calibrationRequired).toLowerCase() !== 'not required';
}

export function isCalibrationExpired(record: AssetRecordInput, now = new Date()): boolean {
  if (!calibrationIsRequired(record)) return false;
  const date = parseRecordDate(record.calibrationtodate ?? record.calibrationToDate);
  return date !== null && riyadhDay(date) < riyadhDay(now);
}

export function normalizeCustodyRecord(input: AssetRecordInput): AssetRecordInput {
  const name = recordText(input.employeename || input.name || input.empname);
  return {
    ...input,
    employeenumber: recordText(input.employeenumber || input.empno || input.employeeNumber),
    employeename: name,
    name,
    locationType: normalizeLocationType(input.locationType || input.locationtype),
    custodyfrom: input.custodyfrom ?? input.custodyFrom ?? null,
    custodyto: input.custodyto ?? input.custodyTo ?? null,
    documentnumber: recordText(input.documentnumber ?? input.documentNumber),
    project: recordText(input.project || input.projectId || input.wbs),
    projectname: recordText(input.projectname || input.projectName),
    location: recordText(input.location),
    warehouseLocation: recordText(input.warehouseLocation || input.warehouselocation),
    campOfficeLocation: recordText(input.campOfficeLocation || input.campofficelocation || input.departmentLocation),
    actualUserNo: recordText(input.actualUserNo || input.userEmpNo),
    actualUserName: recordText(input.actualUserName || input.userName),
  };
}

export function normalizeCalibrationRecord(input: AssetRecordInput): AssetRecordInput {
  const calibratedby = recordText(input.calibratedby || input.calibrationcompany);
  const certificate = recordText(input.calibcertificate || input.certificatenumber || input.certificateNumber);
  const from = input.calibrationdate ?? input.calibrationfromdate ?? input.calibrationFromDate ?? null;
  return {
    ...input,
    calibrationRequired: calibrationIsRequired(input) ? 'Required' : 'Not Required',
    calibratedby,
    calibrationcompany: calibratedby,
    calibrationdate: from,
    calibrationfromdate: from,
    calibrationtodate: input.calibrationtodate ?? input.calibrationToDate ?? null,
    calibcertificate: certificate,
    certificatenumber: certificate,
  };
}

function dateRangeError(from: unknown, to: unknown, label: string): string | null {
  const start = parseRecordDate(from);
  const end = parseRecordDate(to);
  if (hasRecordValue(from) && !start) return `${label} from date is invalid`;
  if (hasRecordValue(to) && !end) return `${label} to date is invalid`;
  if (start && end && riyadhDay(end) < riyadhDay(start)) return `${label} to date must be on or after from date`;
  return null;
}

export function validateCustodyRecord(input: AssetRecordInput): string | null {
  const row = normalizeCustodyRecord(input);
  if (!row.employeenumber) return ASSET_RECORD_ERRORS.employee;
  if (!row.actualUserNo) return ASSET_RECORD_ERRORS.actualUser;
  if (!['warehouse', 'project_site', 'camp/office'].includes(String(row.locationType))) return ASSET_RECORD_ERRORS.locationType;
  if (!hasRecordValue(row.custodyfrom)) return ASSET_RECORD_ERRORS.custodyFrom;
  if (!row.documentnumber) return ASSET_RECORD_ERRORS.document;
  if (row.locationType === 'warehouse' && !row.warehouseLocation) return ASSET_RECORD_ERRORS.warehouse;
  if (row.locationType === 'camp/office' && !row.campOfficeLocation) return ASSET_RECORD_ERRORS.office;
  if (row.locationType === 'project_site') {
    if (!row.project) return ASSET_RECORD_ERRORS.project;
    if (!row.location) return ASSET_RECORD_ERRORS.projectLocation;
  }
  return dateRangeError(row.custodyfrom, row.custodyto, 'Custody');
}

export function validateCalibrationRecord(input: AssetRecordInput): string | null {
  const row = normalizeCalibrationRecord(input);
  if (hasRecordValue(input.calibrationRequired) &&
      !['Required', 'Not Required', true, false].includes(input.calibrationRequired as string | boolean)) {
    return 'Calibration required must be Required or Not Required';
  }
  if (!calibrationIsRequired(row)) return null;
  if (!row.calibratedby) return ASSET_RECORD_ERRORS.calibratedBy;
  if (!hasRecordValue(row.calibrationdate)) return ASSET_RECORD_ERRORS.calibrationFrom;
  if (!hasRecordValue(row.calibrationtodate)) return ASSET_RECORD_ERRORS.calibrationTo;
  if (!row.calibcertificate) return ASSET_RECORD_ERRORS.certificate;
  const error = dateRangeError(row.calibrationdate, row.calibrationtodate, 'Calibration');
  if (error) return error;
  return dateRangeError(row.idlePeriodFrom, row.idlePeriodTo, 'Idle period');
}
