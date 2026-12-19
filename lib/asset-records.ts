import { createHash } from 'node:crypto';
import { ObjectId, type ClientSession, type Db, type Document, type MongoClient } from 'mongodb';
import { buildEmployeeLocationOptions, resolveEmployeeLocation } from './employee-locations';
import {
  ASSET_RECORD_ERRORS,
  calibrationIsRequired,
  isCalibrationExpired,
  isCustodyClosed,
  normalizeCalibrationRecord,
  normalizeCustodyRecord,
  normalizeLocationType,
  parseRecordDate,
  recordText,
  validateCalibrationRecord,
  validateCustodyRecord,
} from './asset-record-validation';

export type AssetRecordKind = 'custody' | 'calibration';
export type AssetLifecycleRecord = Document & { _id: string; _version: string; isHistory: boolean };
export type AssetRecordState = { current: AssetLifecycleRecord | null; history: AssetLifecycleRecord[] };

const config = {
  custody: { field: 'currentCustody', collection: 'equipmentcustody', managed: 'custodyLifecycleManaged' },
  calibration: { field: 'currentCalibration', collection: 'equipmentcalibcertificates', managed: 'calibrationLifecycleManaged' },
} as const;

export class AssetRecordError extends Error {
  constructor(message: string, public readonly status = 400) {
    super(message);
    this.name = 'AssetRecordError';
  }
}

function stable(value: unknown): string {
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (value instanceof ObjectId) return JSON.stringify(value.toHexString());
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.entries(value).filter(([, v]) => v !== undefined).sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function digest(value: unknown): string {
  return createHash('sha256').update(stable(value)).digest('hex');
}

function normalize(row: Document, kind: AssetRecordKind): Document {
  return kind === 'custody' ? normalizeCustodyRecord(row) : normalizeCalibrationRecord(row);
}

function idText(value: unknown): string {
  return value instanceof ObjectId ? value.toHexString() : recordText(value);
}

function semanticKey(row: Document, kind: AssetRecordKind): string {
  const normalized = normalize(row, kind);
  const keys = kind === 'custody'
    ? ['employeenumber', 'custodyfrom', 'documentnumber']
    : ['calibrationdate', 'calibrationtodate', 'calibcertificate', 'calibratedby', 'calibrationRequired'];
  return digest(Object.fromEntries(keys.map((key) => {
    const value = normalized[key];
    const date = key.includes('date') || key === 'custodyfrom' ? parseRecordDate(value) : null;
    return [key, date ? date.toISOString() : value];
  })));
}

function identity(row: Document, kind: AssetRecordKind, assetnumber: string): string {
  return idText(row.recordId || row.sourceId || row._id || row.id) ||
    `${kind}:${digest([assetnumber, semanticKey(row, kind)])}`;
}

function isHistory(row: Document, kind: AssetRecordKind, now: Date): boolean {
  return row.isHistory === true || (kind === 'custody' ? isCustodyClosed(row) : isCalibrationExpired(row, now));
}

function serialize(row: Document, kind: AssetRecordKind, assetnumber: string, history: boolean): AssetLifecycleRecord {
  const normalized = normalize(row, kind);
  const id = identity(row, kind, assetnumber);
  // Fingerprint original data, not a mutable global clock or history presentation flag.
  const versionData = { ...normalized };
  delete versionData._version;
  delete versionData.isHistory;
  return {
    ...normalized,
    _id: id,
    recordId: id,
    assetnumber,
    isHistory: history,
    _version: digest(versionData),
  };
}

function sortTime(row: Document, kind: AssetRecordKind): number {
  const fields = kind === 'custody'
    ? ['custodyto', 'custodyfrom', 'createdat', 'createdAt']
    : ['calibrationtodate', 'calibrationdate', 'createdat', 'createdAt'];
  for (const field of fields) {
    const date = parseRecordDate(row[field]);
    if (date) return date.getTime();
  }
  return 0;
}

type LoadedState = AssetRecordState & {
  asset: Document | null;
  embedded: Document | null;
  all: AssetLifecycleRecord[];
};

async function loadState(
  db: Db, assetnumber: string, kind: AssetRecordKind,
  options: { session?: ClientSession; now?: Date } = {}
): Promise<LoadedState> {
  const cfg = config[kind];
  const now = options.now ?? new Date();
  // Operations in a transaction must be sequential, not Promise.all.
  const asset = await db.collection('assets').findOne({ assetnumber }, { session: options.session });
  const legacy = await db.collection(cfg.collection).find({ assetnumber }, { session: options.session }).toArray();
  const rawEmbedded = asset?.[cfg.field];
  let embedded = rawEmbedded && typeof rawEmbedded === 'object' && !Array.isArray(rawEmbedded)
    ? rawEmbedded as Document : null;
  if (embedded && !idText(embedded.recordId || embedded.sourceId || embedded._id || embedded.id)) {
    const matches = legacy.filter((row) => semanticKey(row, kind) === semanticKey(embedded!, kind));
    if (matches.length === 1) embedded = { ...embedded, sourceId: idText(matches[0]._id) };
  }
  const candidates = [
    ...legacy.map((row) => ({ row: row as Document, embedded: false })),
    ...(embedded ? [{ row: embedded, embedded: true }] : []),
  ];
  // Managed snapshots win over legacy copies; closed copies win over stale open copies.
  candidates.sort((a, b) =>
    Number(a.row._recordManaged === true) - Number(b.row._recordManaged === true) ||
    Number(isHistory(a.row, kind, now)) - Number(isHistory(b.row, kind, now)) ||
    Number(a.embedded) - Number(b.embedded));
  const unique = new Map<string, { row: Document; embedded: boolean }>();
  for (const candidate of candidates) {
    const id = identity(candidate.row, kind, assetnumber);
    unique.set(id, candidate);
  }
  const ordered = Array.from(unique.values()).sort((a, b) =>
    sortTime(b.row, kind) - sortTime(a.row, kind) ||
    identity(b.row, kind, assetnumber).localeCompare(identity(a.row, kind, assetnumber)));
  let selected: typeof ordered[number] | undefined;
  if (embedded) {
    const embeddedId = identity(embedded, kind, assetnumber);
    selected = ordered.find(({ row }) =>
      identity(row, kind, assetnumber) === embeddedId &&
      !isHistory(row, kind, now));
  } else if (asset?.[cfg.managed] !== true) {
    selected = ordered.find(({ row }) => !isHistory(row, kind, now));
  }
  const all = ordered.map(({ row }) => serialize(row, kind, assetnumber, row !== selected?.row));
  const current = all.find((row) => !row.isHistory) ?? null;
  return {
    asset, embedded, all, current,
    history: all.filter((row) => row.isHistory).slice(0, 5),
  };
}

/** No writes or migration required. History is newest first, bounded to five rows. */
export async function getAssetRecordState(
  db: Db, assetnumber: string, kind: AssetRecordKind,
  options: { session?: ClientSession; now?: Date } = {}
): Promise<AssetRecordState> {
  const { current, history } = await loadState(db, assetnumber, kind, options);
  return { current, history };
}

function asDocument(value: unknown): Document {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Document : {};
}

function sameText(a: unknown, b: unknown): boolean {
  return !!recordText(a) && recordText(a).toLowerCase() === recordText(b).toLowerCase();
}

async function warehouseAliases(db: Db, location: string, session: ClientSession): Promise<string[]> {
  const cities = await db.collection('locationcities').find({}, { session }).toArray();
  const premises = await db.collection('locations').find({}, { session }).toArray();
  const selected = resolveEmployeeLocation(buildEmployeeLocationOptions(cities, premises, []), location, 'warehouse');
  if (!selected) throw new AssetRecordError('Select an existing warehouse location');
  return selected.aliases;
}

function employeeWarehouseMatches(employee: Document, aliases: string[]): boolean {
  const employment = asDocument(employee.employment);
  const type = normalizeLocationType(employment.locationType ?? employee.locationType);
  const location = employment.location ?? employee.location;
  return type === 'warehouse' && aliases.some((alias) => sameText(location, alias));
}

function employeeIsActive(employee: Document | null): employee is Document {
  return !!employee && employee.active !== 'N' &&
    !['inactive', 'terminated'].includes(recordText(asDocument(employee.employment).status));
}

async function validateCustodySelection(db: Db, row: Document, session: ClientSession): Promise<Document> {
  const empno = recordText(row.employeenumber);
  const findEmployee = async (number: string) => {
    const identities: Document[] = [{ empno: number }];
    if (/^\d+$/.test(number) && Number.isSafeInteger(Number(number))) identities.push({ empno: Number(number) });
    return db.collection('employees').findOne({ $or: identities }, { session });
  };
  const employee = await findEmployee(empno);
  if (!employeeIsActive(employee)) {
    throw new AssetRecordError('Select an active employee');
  }
  const actualUser = await findEmployee(recordText(row.actualUserNo));
  if (!employeeIsActive(actualUser)) {
    throw new AssetRecordError('Select an active employee / actual user');
  }
  if (row.locationType === 'warehouse') {
    const aliases = await warehouseAliases(db, recordText(row.premisesId || row.warehouseLocation), session);
    if (!employeeWarehouseMatches(employee, aliases)) throw new AssetRecordError(ASSET_RECORD_ERRORS.warehouseCustodian);
    if (!employeeWarehouseMatches(actualUser, aliases)) throw new AssetRecordError(ASSET_RECORD_ERRORS.warehouseEmployee);
    // The selected employee is the custodian unless a separate custodian employee is supplied.
    const custodian = recordText(row.custodianEmpno || row.custodianEmployeeNumber);
    if (custodian && custodian !== empno) {
      const selected = await findEmployee(custodian);
      if (!employeeIsActive(selected) || !employeeWarehouseMatches(selected, aliases)) {
        throw new AssetRecordError(ASSET_RECORD_ERRORS.warehouseCustodian);
      }
    }
  }
  const name = recordText(asDocument(employee.legalName).full || employee.empname);
  return { ...row, employeename: name, name,
    actualUserNo: recordText(actualUser.empno),
    actualUserName: recordText(asDocument(actualUser.legalName).full || actualUser.empname),
    actualUserType: 'employee',
  };
}

const custodyFields = [
  'employeenumber', 'employeename', 'name', 'locationType', 'custodyCity', 'premisesId', 'premisesLabel',
  'floorRoom', 'occupant', 'custodyRemark', 'rackBinPallet', 'shedRoomNumber', 'custodianDetail',
  'containerNumberRack', 'warehouseCity', 'warehouseLocation', 'departmentLocation', 'campOfficeLocation',
  'location', 'project', 'projectname', 'custodyfrom', 'custodyto', 'documentnumber', 'employeeDepartment',
  'projectDepartment', 'actualUserIdNumber', 'actualUserName', 'actualUserNo', 'actualUserType',
  'custodianEmpno', 'custodianEmployeeNumber',
] as const;
const calibrationFields = [
  'calibrationRequired', 'calibratedby', 'calibrationcompany', 'calibrationdate', 'calibrationfromdate',
  'calibrationtodate', 'calibrationpo', 'calibfile', 'calibcertificate', 'certificatenumber',
  'idleCalibrationDuration', 'idlePeriodFrom', 'idlePeriodTo', 'remarks',
] as const;

function writablePayload(input: Document, kind: AssetRecordKind): Document {
  const normalized = normalize(input, kind);
  const fields = kind === 'custody' ? custodyFields : calibrationFields;
  return Object.fromEntries(fields.filter((key) => normalized[key] !== undefined).map((key) => [key, normalized[key]]));
}

function prepareDates(row: Document, kind: AssetRecordKind): Document {
  const output = { ...row };
  const fields = kind === 'custody'
    ? ['custodyfrom', 'custodyto']
    : ['calibrationdate', 'calibrationfromdate', 'calibrationtodate', 'idlePeriodFrom', 'idlePeriodTo'];
  for (const key of fields) output[key] = parseRecordDate(row[key]);
  if (kind === 'calibration' && !calibrationIsRequired(row)) {
    for (const key of fields) output[key] = null;
    output.idleCalibrationDuration = '';
  }
  return output;
}

async function archive(
  db: Db, row: Document, assetnumber: string, kind: AssetRecordKind, session: ClientSession
) {
  const recordId = identity(row, kind, assetnumber);
  const originalId = row._id;
  const snapshot = { ...row };
  delete snapshot._id;
  delete snapshot._version;
  // Original legacy rows remain untouched. Stable snapshot IDs make transaction retries safe.
  const archiveId = `${kind}:history:${digest([assetnumber, recordId, snapshot])}`;
  await db.collection<Document & { _id: string }>(config[kind].collection).updateOne(
    { _id: archiveId },
    { $setOnInsert: {
      ...snapshot, _id: archiveId, recordId, assetnumber, isHistory: true, _recordManaged: true,
      sourceId: row.sourceId || idText(originalId) || recordId,
    } },
    { upsert: true, session }
  );
}

export type SaveAssetRecordOptions = {
  method: 'POST' | 'PUT' | 'DELETE';
  input?: Document;
  expectedVersion?: string | null;
  idempotencyKey?: string | null;
  actor?: string;
  now?: Date;
};

/**
 * All lifecycle writes must use this entrypoint: snapshot + current pointer + CAS
 * happen in one majority-committed transaction. No nontransactional fallback.
 */
export async function saveAssetRecord(
  db: Db, client: MongoClient, assetnumber: string, kind: AssetRecordKind, options: SaveAssetRecordOptions
): Promise<AssetLifecycleRecord> {
  const input = options.input ?? {};
  const cfg = config[kind];
  const expectedVersion = recordText(options.expectedVersion || input._version).replace(/^"|"$/g, '');
  const targetId = idText(input._id || input.recordId || input.id || input.sourceId);
  if (input.isHistory === true) throw new AssetRecordError('History records are read-only', 409);
  if (options.method !== 'POST' && !expectedVersion) {
    throw new AssetRecordError('Reload the record before saving; its version is required', 428);
  }
  const payload = writablePayload(input, kind);
  const validation = options.method === 'DELETE' ? null
    : kind === 'custody' ? validateCustodyRecord(input) : validateCalibrationRecord(input);
  if (validation) throw new AssetRecordError(validation);
  const fingerprint = digest([options.method, assetnumber, kind, payload, expectedVersion, targetId]);
  const commandId = recordText(options.idempotencyKey || input.requestId) || fingerprint;
  const mutationId = digest([assetnumber, kind, commandId]);
  const now = options.now ?? new Date();
  const session = client.startSession();
  try {
    const result = await session.withTransaction(async () => {
      const state = await loadState(db, assetnumber, kind, { session, now });
      if (!state.asset) throw new AssetRecordError('Asset not found', 404);
      const receiptField = `${kind}LastMutation`;
      const receipt = asDocument(state.asset[receiptField]);
      if (receipt.id === mutationId) {
        if (receipt.fingerprint !== fingerprint) throw new AssetRecordError('Idempotency key was already used for a different request', 409);
        const saved = asDocument(receipt.result);
        return { ...saved, isHistory: saved.isHistory === true || isHistory(saved, kind, now) } as AssetLifecycleRecord;
      }
      if (targetId && state.all.some((row) => row._id === targetId && row.isHistory)) {
        throw new AssetRecordError('History records are read-only', 409);
      }
      if (options.method === 'POST') {
        if (state.current) throw new AssetRecordError(`Asset already has an active ${kind} record`, 409);
        if (targetId) throw new AssetRecordError('Create a new record without a historical record ID', 409);
      } else {
        if (!state.current) throw new AssetRecordError(`No active ${kind} record; history is read-only`, 409);
        if ((targetId && targetId !== state.current._id) || expectedVersion !== state.current._version) {
          throw new AssetRecordError('This record changed. Reload before saving', 409);
        }
      }
      let prepared = prepareDates(payload, kind);
      if (kind === 'custody' && options.method !== 'DELETE') {
        prepared = await validateCustodySelection(db, prepared, session);
      }
      const recordId = options.method === 'POST'
        ? `${kind}:${mutationId}` : state.current!._id;
      if (options.method === 'POST' && state.all.some((row) => row._id === recordId)) {
        throw new AssetRecordError('This create request was already completed. Reload the records', 409);
      }
      const saved = {
        ...(options.method !== 'POST' ? state.current : {}),
        ...(options.method !== 'DELETE' ? prepared : {}),
        _id: recordId, recordId, assetnumber,
        createdat: state.current?.createdat ?? now,
        createdby: state.current?.createdby ?? options.actor ?? '',
        updatedat: now,
        updatedby: options.actor ?? '',
        _recordManaged: true,
        _mutationId: mutationId,
      };
      delete (saved as Document)._version;
      const closed = options.method === 'DELETE' || isHistory(prepared, kind, now);
      (saved as Document).isHistory = closed;
      const response = serialize(saved, kind, assetnumber, closed);
      // Preserve the actual embedded document in full, including legacy-only fields.
      if (state.embedded && !state.current) await archive(db, state.embedded, assetnumber, kind, session);
      if (closed) await archive(db, saved, assetnumber, kind, session);
      const sets: Document = {
        [cfg.field]: closed ? null : saved,
        [cfg.managed]: true,
        [receiptField]: { id: mutationId, fingerprint, result: response },
        updatedAt: now,
      };
      if (kind === 'calibration' && options.method !== 'DELETE') {
        sets['calibration.required'] = calibrationIsRequired(prepared);
        sets['calibration.idlePeriodFrom'] = prepared.idlePeriodFrom ?? null;
        sets['calibration.idlePeriodTo'] = prepared.idlePeriodTo ?? null;
        sets['calibration.idleCalibrationDuration'] = prepared.idleCalibrationDuration ?? '';
      }
      // Snapshot isolation handles cross-collection consistency; this compare-and-swap
      // also catches writers that do not yet participate in lifecycle transactions.
      const filter: Document = { _id: state.asset._id };
      filter[cfg.field] = state.asset[cfg.field] === undefined
        ? { $exists: false } : state.asset[cfg.field];
      const write = await db.collection('assets').updateOne(filter, { $set: sets }, { session });
      if (write.matchedCount !== 1) throw new AssetRecordError('This record changed. Reload before saving', 409);
      return response;
    }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
    if (!result) throw new AssetRecordError('Record could not be saved', 500);
    return result;
  } finally {
    await session.endSession();
  }
}
