import { Db, ObjectId } from 'mongodb';
import { resolveCategory } from '@/lib/asset-categories';
import {
  normalizeIncomingCustomFields,
  normalizeIncomingCustomSections,
} from '@/lib/form-custom-elements';
import {
  ASSETS_COLLECTION,
  FUEL_TYPES,
  TOOL_VALUE_LIMIT_SAR,
  UNIFIED_ASSET_SCHEMA_VERSION,
  type AssetCurrentCalibration,
  type AssetCurrentCustody,
  type AssetKind,
  type AssetMaintenanceRecord,
  type AssetSpare,
  type PreventiveScheduleItem,
  type UnifiedAsset,
} from '@/types/unified-asset';

const TYPE_ATTRIBUTE_KEYS = [
  'plateNumber',
  'chassisNumber',
  'engineNumber',
  'vehicleModel',
  'modelYear',
  'fuelType',
  'portableType',
  'installationLocation',
  'trackerSerialNumber',
  'trackerMake',
  'trackerModel',
  'trackerInstalledDate',
  'simSubscriptionStartDate',
  'trackerDeinstallDate',
  'trackerRemarks',
  'amcStartDate',
  'amcEndDate',
  'amcCompanyName',
  'amcContactPhone',
  'amcContactPersonName',
  'amcTollFreeNumber',
  'licenseKey',
  'licenseExpiry',
  'vendor',
] as const;

export function kindFilter(kind: AssetKind): Record<string, unknown> {
  switch (kind) {
    case 'mme':
      return { isMme: true };
    case 'fixed':
      return { isMme: { $ne: true } };
    case 'facility':
      return { rootCategory: 'Facility' };
    case 'software':
      return { rootCategory: 'Software' };
    case 'portable':
      return { rootCategory: 'Portable Housing Unit' };
    case 'transport':
      return { rootCategory: 'Transport' };
    default:
      return {};
  }
}

export function normalizeText(value: unknown) {
  return String(value ?? '').trim();
}

export function parseOptionalDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function parseOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isNaN(num) ? null : num;
}

function newId() {
  return new ObjectId().toString();
}

function normalizeSpares(value: unknown): AssetSpare[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    const row = (item ?? {}) as Record<string, unknown>;
    return {
      id: normalizeText(row.id) || newId(),
      partNumber: normalizeText(row.partNumber),
      name: normalizeText(row.name),
      quantity: parseOptionalNumber(row.quantity) ?? 0,
      notes: normalizeText(row.notes),
    };
  });
}

export function normalizeCurrentCalibration(value: unknown): AssetCurrentCalibration | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const required = normalizeText(row.calibrationRequired) === 'Not Required' ? 'Not Required' : 'Required';
  return {
    calibrationRequired: required,
    idleCalibrationDuration: normalizeText(row.idleCalibrationDuration),
    idlePeriodFrom: (row.idlePeriodFrom as string | Date | null) ?? null,
    idlePeriodTo: (row.idlePeriodTo as string | Date | null) ?? null,
    calibratedby: normalizeText(row.calibratedby || row.calibrationcompany),
    calibrationdate: (row.calibrationdate || row.calibrationfromdate || null) as string | Date | null,
    calibrationtodate: (row.calibrationtodate as string | Date | null) ?? null,
    calibrationpo: normalizeText(row.calibrationpo),
    calibfile: normalizeText(row.calibfile),
    calibcertificate: normalizeText(row.calibcertificate || row.certificatenumber),
    createdby: row.createdby ? String(row.createdby) : undefined,
    createdat: (row.createdat as string | Date | null) ?? null,
    sourceId: row.sourceId ? String(row.sourceId) : undefined,
  };
}

export function normalizeCurrentCustody(value: unknown): AssetCurrentCustody | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const employeename = normalizeText(row.employeename || row.name);
  return {
    employeenumber: normalizeText(row.employeenumber),
    employeename,
    name: employeename,
    locationType: normalizeText(row.locationType),
    custodyCity: normalizeText(row.custodyCity),
    premisesId: normalizeText(row.premisesId),
    premisesLabel: normalizeText(row.premisesLabel),
    floorRoom: normalizeText(row.floorRoom),
    occupant: normalizeText(row.occupant),
    custodyRemark: normalizeText(row.custodyRemark),
    rackBinPallet: normalizeText(row.rackBinPallet),
    shedRoomNumber: normalizeText(row.shedRoomNumber),
    custodianDetail: normalizeText(row.custodianDetail),
    containerNumberRack: normalizeText(row.containerNumberRack),
    warehouseCity: normalizeText(row.warehouseCity),
    warehouseLocation: normalizeText(row.warehouseLocation),
    departmentLocation: normalizeText(row.departmentLocation),
    campOfficeLocation: normalizeText(row.campOfficeLocation),
    location: normalizeText(row.location),
    project: normalizeText(row.project),
    projectname: normalizeText(row.projectname),
    custodyfrom: (row.custodyfrom as string | Date | null) ?? null,
    custodyto: (row.custodyto as string | Date | null) ?? null,
    documentnumber: normalizeText(row.documentnumber),
    createdat: (row.createdat as string | Date | null) ?? null,
    createdby: row.createdby ? String(row.createdby) : undefined,
    employeeDepartment: normalizeText(row.employeeDepartment),
    projectDepartment: normalizeText(row.projectDepartment),
    actualUserIdNumber: normalizeText(row.actualUserIdNumber),
    actualUserName: normalizeText(row.actualUserName),
    actualUserNo: normalizeText(row.actualUserNo),
    actualUserType: normalizeText(row.actualUserType),
    sourceId: row.sourceId ? String(row.sourceId) : undefined,
  };
}

function normalizeSchedule(value: unknown): PreventiveScheduleItem[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    const row = (item ?? {}) as Record<string, unknown>;
    return {
      id: normalizeText(row.id) || newId(),
      name: normalizeText(row.name),
      intervalDays: parseOptionalNumber(row.intervalDays),
      lastDone: row.lastDone ? String(row.lastDone) : null,
      nextDue: row.nextDue ? String(row.nextDue) : null,
      notes: normalizeText(row.notes),
    };
  });
}

export function serializeAsset(doc: Record<string, unknown> | null): UnifiedAsset | null {
  if (!doc) return null;
  const attributes = {
    ...((doc.attributes as Record<string, unknown>) || {}),
  };
  for (const key of TYPE_ATTRIBUTE_KEYS) {
    if (doc[key] !== undefined && attributes[key] === undefined) {
      attributes[key] = doc[key];
    }
  }

  const categoryPath = Array.isArray(doc.categoryPath) ? doc.categoryPath.map((item) => String(item)) : [];
  const calibration = (doc.calibration as Record<string, unknown>) || {};
  const isMme = doc.isMme === true;
  const assetnumber = normalizeText(doc.assetnumber);
  const acquiredvalue = parseOptionalNumber(doc.acquiredvalue);
  const isTool = doc.isTool === true || (acquiredvalue !== null && acquiredvalue < TOOL_VALUE_LIMIT_SAR);
  const isRental = doc.isRental === true || /^R/i.test(assetnumber);

  return {
    _id: doc._id ? String(doc._id) : undefined,
    assetnumber,
    assetdescription: normalizeText(doc.assetdescription),
    assetstatus: normalizeText(doc.assetstatus),
    acquireddate: (doc.acquireddate as string | Date | null) ?? null,
    acquiredvalue,
    assetmanufacturer: normalizeText(doc.assetmanufacturer),
    assetmodel: normalizeText(doc.assetmodel),
    assetserialnumber: normalizeText(doc.assetserialnumber),
    legacyassetnumber: normalizeText(doc.legacyassetnumber),
    accessories: String(doc.accessories ?? ''),
    assetnotes: String(doc.assetnotes ?? ''),
    anyotheridentifier: normalizeText(doc.anyotheridentifier),
    location: normalizeText(doc.location),
    department: normalizeText(doc.department),
    assetcategory: normalizeText(doc.assetcategory) || categoryPath[0] || '',
    assetsubcategory: normalizeText(doc.assetsubcategory) || categoryPath[categoryPath.length - 1] || '',
    isMme,
    isTool,
    isRental,
    rootCategory: normalizeText(doc.rootCategory) || categoryPath[0] || '',
    categoryId: doc.categoryId ? String(doc.categoryId) : null,
    categoryPath,
    categoryIds: Array.isArray(doc.categoryIds) ? doc.categoryIds.map((item) => String(item)) : [],
    attributes,
    customFields: normalizeIncomingCustomFields(doc.customFields),
    customSections: normalizeIncomingCustomSections(doc.customSections),
    calibration: {
      required: isMme ? calibration.required !== false : false,
      idlePeriodFrom: calibration.idlePeriodFrom ? String(calibration.idlePeriodFrom) : null,
      idlePeriodTo: calibration.idlePeriodTo ? String(calibration.idlePeriodTo) : null,
      idleCalibrationDuration: normalizeText(calibration.idleCalibrationDuration),
    },
    currentCalibration: normalizeCurrentCalibration(doc.currentCalibration),
    currentCustody: normalizeCurrentCustody(doc.currentCustody),
    spares: normalizeSpares(doc.spares),
    preventiveSchedule: normalizeSchedule(doc.preventiveSchedule),
    maintenanceRecords: normalizeMaintenance(doc.maintenanceRecords),
    schemaVersion: typeof doc.schemaVersion === 'number' ? doc.schemaVersion : UNIFIED_ASSET_SCHEMA_VERSION,
    sourceCollection: doc.sourceCollection ? String(doc.sourceCollection) : undefined,
    createdAt: doc.createdAt as string | Date | undefined,
    updatedAt: doc.updatedAt as string | Date | undefined,
    createdBy: doc.createdBy ? String(doc.createdBy) : undefined,
    updatedBy: doc.updatedBy ? String(doc.updatedBy) : undefined,
    plateNumber: normalizeText(attributes.plateNumber ?? doc.plateNumber),
    chassisNumber: normalizeText(attributes.chassisNumber ?? doc.chassisNumber),
    engineNumber: normalizeText(attributes.engineNumber ?? doc.engineNumber),
    vehicleModel: normalizeText(attributes.vehicleModel ?? doc.vehicleModel),
    modelYear: parseOptionalNumber(attributes.modelYear ?? doc.modelYear),
    fuelType: normalizeText(attributes.fuelType ?? doc.fuelType),
    portableType: normalizeText(attributes.portableType ?? doc.portableType),
    installationLocation: normalizeText(attributes.installationLocation ?? doc.installationLocation),
  };
}

export function inferRootCategory(source: string, doc: Record<string, unknown>) {
  if (source === 'facilityasset') return 'Facility';
  if (source === 'softwareasset') return 'Software';
  if (source === 'portableasset') return 'Portable Housing Unit';
  if (source === 'transportasset') return 'Transport';
  if (source === 'equipmentandtools') return 'Equipment';
  const category = normalizeText(doc.assetcategory).toLowerCase();
  if (category.includes('software')) return 'Software';
  if (category.includes('portable')) return 'Portable Housing Unit';
  if (category.includes('facility')) return 'Facility';
  if (category.includes('transport') || category.includes('vehicle')) return 'Transport';
  if (category.includes('it')) return 'IT Asset';
  return normalizeText(doc.assetcategory) || 'Equipment';
}

export async function buildAssetDocument(
  db: Db,
  input: Record<string, unknown>,
  options: { sourceCollection?: string; actorEmail?: string; existing?: Record<string, unknown> | null } = {}
) {
  const existing = options.existing ?? null;
  const assetnumber = normalizeText(input.assetnumber ?? existing?.assetnumber);
  const assetdescription = normalizeText(input.assetdescription ?? existing?.assetdescription);
  if (!assetnumber || !assetdescription) {
    return { error: 'Asset Number and Asset Description are required.' };
  }

  const categoryId = input.categoryId ?? existing?.categoryId ?? null;
  const resolved = await resolveCategory(db, categoryId);
  if ('error' in resolved && resolved.error) {
    return { error: resolved.error };
  }

  const categoryPath =
    resolved.categoryPath && resolved.categoryPath.length > 0
      ? resolved.categoryPath
      : Array.isArray(input.categoryPath)
        ? input.categoryPath.map((item) => String(item))
        : Array.isArray(existing?.categoryPath)
          ? (existing?.categoryPath as unknown[]).map((item) => String(item))
          : [];

  const rootCategory =
    resolved.rootCategory ||
    normalizeText(input.rootCategory) ||
    normalizeText(existing?.rootCategory) ||
    inferRootCategory(options.sourceCollection || '', { ...existing, ...input });

  const isMme = input.isMme !== undefined ? Boolean(input.isMme) : existing?.isMme === true;
  const incomingCalibration = (input.calibration as Record<string, unknown>) || {};
  const existingCalibration = (existing?.calibration as Record<string, unknown>) || {};
  const calibrationRequired =
    input.calibrationRequired !== undefined
      ? String(input.calibrationRequired) !== 'Not Required' && input.calibrationRequired !== false
      : incomingCalibration.required !== undefined
        ? Boolean(incomingCalibration.required)
        : existingCalibration.required !== undefined
          ? Boolean(existingCalibration.required)
          : isMme;

  const attributes = {
    ...((existing?.attributes as Record<string, unknown>) || {}),
    ...((input.attributes as Record<string, unknown>) || {}),
  };
  for (const key of TYPE_ATTRIBUTE_KEYS) {
    if (input[key] !== undefined) attributes[key] = input[key];
    else if (existing?.[key] !== undefined && attributes[key] === undefined) attributes[key] = existing[key];
  }
  if (attributes.fuelType) {
    const fuel = normalizeText(attributes.fuelType).toLowerCase();
    if (fuel && !FUEL_TYPES.includes(fuel as (typeof FUEL_TYPES)[number])) {
      return { error: 'Fuel type must be gas, diesel, hybrid, or electric.' };
    }
    attributes.fuelType = fuel;
  }

  const now = new Date();
  const doc: Record<string, unknown> = {
    assetnumber,
    assetdescription,
    assetstatus: normalizeText(input.assetstatus ?? existing?.assetstatus),
    acquireddate: parseOptionalDate(input.acquireddate ?? existing?.acquireddate),
    acquiredvalue: parseOptionalNumber(input.acquiredvalue ?? existing?.acquiredvalue),
    assetmanufacturer: normalizeText(input.assetmanufacturer ?? existing?.assetmanufacturer),
    assetmodel: normalizeText(input.assetmodel ?? existing?.assetmodel),
    assetserialnumber: normalizeText(input.assetserialnumber ?? existing?.assetserialnumber),
    legacyassetnumber: normalizeText(input.legacyassetnumber ?? existing?.legacyassetnumber),
    accessories: String(input.accessories ?? existing?.accessories ?? ''),
    assetnotes: String(input.assetnotes ?? existing?.assetnotes ?? ''),
    anyotheridentifier: normalizeText(input.anyotheridentifier ?? existing?.anyotheridentifier),
    location: normalizeText(input.location ?? existing?.location),
    department: normalizeText(input.department ?? existing?.department),
    assetcategory: normalizeText(input.assetcategory) || categoryPath[0] || rootCategory,
    assetsubcategory:
      normalizeText(input.assetsubcategory) || categoryPath[categoryPath.length - 1] || '',
    isMme,
    isTool:
      input.isTool !== undefined
        ? Boolean(input.isTool)
        : existing?.isTool === true ||
          ((parseOptionalNumber(input.acquiredvalue ?? existing?.acquiredvalue) ?? Number.POSITIVE_INFINITY) <
            TOOL_VALUE_LIMIT_SAR),
    isRental: /^R/i.test(assetnumber),
    rootCategory,
    categoryId: resolved.categoryId ?? (existing?.categoryId ? String(existing.categoryId) : null),
    categoryPath,
    categoryIds: resolved.categoryIds?.length
      ? resolved.categoryIds
      : Array.isArray(existing?.categoryIds)
        ? existing?.categoryIds
        : [],
    attributes,
    customFields:
      input.customFields !== undefined
        ? normalizeIncomingCustomFields(input.customFields)
        : normalizeIncomingCustomFields(existing?.customFields),
    customSections:
      input.customSections !== undefined
        ? normalizeIncomingCustomSections(input.customSections)
        : normalizeIncomingCustomSections(existing?.customSections),
    calibration: {
      required: isMme ? calibrationRequired : false,
      idlePeriodFrom: parseOptionalDate(
        incomingCalibration.idlePeriodFrom ?? input.idlePeriodFrom ?? existingCalibration.idlePeriodFrom
      ),
      idlePeriodTo: parseOptionalDate(
        incomingCalibration.idlePeriodTo ?? input.idlePeriodTo ?? existingCalibration.idlePeriodTo
      ),
      idleCalibrationDuration: normalizeText(
        incomingCalibration.idleCalibrationDuration ??
          input.idleCalibrationDuration ??
          existingCalibration.idleCalibrationDuration
      ),
    },
    spares: input.spares !== undefined ? normalizeSpares(input.spares) : normalizeSpares(existing?.spares),
    preventiveSchedule:
      input.preventiveSchedule !== undefined
        ? normalizeSchedule(input.preventiveSchedule)
        : normalizeSchedule(existing?.preventiveSchedule),
    maintenanceRecords:
      input.maintenanceRecords !== undefined
        ? normalizeMaintenance(input.maintenanceRecords)
        : normalizeMaintenance(existing?.maintenanceRecords),
    currentCalibration:
      input.currentCalibration !== undefined
        ? normalizeCurrentCalibration(input.currentCalibration)
        : normalizeCurrentCalibration(existing?.currentCalibration),
    currentCustody:
      input.currentCustody !== undefined
        ? normalizeCurrentCustody(input.currentCustody)
        : normalizeCurrentCustody(existing?.currentCustody),
    schemaVersion: UNIFIED_ASSET_SCHEMA_VERSION,
    sourceCollection: options.sourceCollection || existing?.sourceCollection || 'assets',
    updatedAt: now,
    updatedBy: options.actorEmail || existing?.updatedBy || '',
  };

  for (const key of TYPE_ATTRIBUTE_KEYS) {
    if (attributes[key] !== undefined) doc[key] = attributes[key];
  }

  if (!existing) {
    doc.createdAt = now;
    doc.createdBy = options.actorEmail || '';
  }

  return { doc };
}

export async function ensureAssetIndexes(db: Db) {
  const collection = db.collection(ASSETS_COLLECTION);
  await collection.createIndex({ assetnumber: 1 }, { unique: true, name: 'assetnumber_unique' });
  await collection.createIndex({ isMme: 1 }, { name: 'isMme_1' });
  await collection.createIndex({ isTool: 1 }, { name: 'isTool_1' });
  await collection.createIndex({ acquiredvalue: 1 }, { name: 'acquiredvalue_1' });
  await collection.createIndex({ isRental: 1 }, { name: 'isRental_1' });
  await collection.createIndex({ rootCategory: 1 }, { name: 'rootCategory_1' });
  await collection.createIndex({ categoryIds: 1 }, { name: 'categoryIds_1' });
  await collection.createIndex({ assetdescription: 1 }, { name: 'assetdescription_1' });
}

export async function findAssets(db: Db, kind: AssetKind, query: Record<string, unknown> = {}) {
  const docs = await db
    .collection(ASSETS_COLLECTION)
    .find({ ...kindFilter(kind), ...query })
    .sort({ assetnumber: 1 })
    .toArray();
  return docs.map((doc) => serializeAsset(doc as Record<string, unknown>)).filter(Boolean);
}

// Opt-in pagination: legacy callers of findAssets still receive the full register.
export async function findAssetsPage(
  db: Db,
  query: Record<string, unknown>,
  offset: number,
  limit: number
) {
  const docs = await db
    .collection(ASSETS_COLLECTION)
    .find(query, { projection: {
      assetnumber: 1, assetdescription: 1, assetstatus: 1, rootCategory: 1,
      categoryPath: 1, categoryId: 1, categoryIds: 1, assetcategory: 1, assetsubcategory: 1,
      isMme: 1, isTool: 1, isRental: 1, acquiredvalue: 1, acquireddate: 1,
      assetmanufacturer: 1, assetmodel: 1, assetserialnumber: 1, location: 1, department: 1,
      createdAt: 1, updatedAt: 1,
    } })
    .sort({ createdAt: -1, _id: -1 })
    .skip(offset)
    .limit(limit + 1)
    .toArray();
  const hasMore = docs.length > limit;
  const data = docs.slice(0, limit)
    .map((doc) => serializeAsset(doc as Record<string, unknown>))
    .filter((asset): asset is UnifiedAsset => asset !== null);
  return {
    data,
    pagination: { hasMore, nextOffset: hasMore ? offset + limit : null },
  };
}

export async function findAsset(db: Db, assetnumber: string, kind: AssetKind = 'all') {
  let decoded = String(assetnumber ?? '').trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep the raw value when the path segment is not valid URI encoding.
  }
  const doc = await db.collection(ASSETS_COLLECTION).findOne({ assetnumber: decoded, ...kindFilter(kind) });
  return serializeAsset(doc as Record<string, unknown> | null);
}

export async function createAsset(
  db: Db,
  input: Record<string, unknown>,
  options: { sourceCollection?: string; actorEmail?: string; kind?: AssetKind } = {}
) {
  await ensureAssetIndexes(db);
  const built = await buildAssetDocument(db, input, options);
  if ('error' in built && built.error) return { error: built.error, status: 400 };
  const doc = built.doc!;
  if (options.kind === 'mme') doc.isMme = true;
  if (options.kind && options.kind !== 'all' && options.kind !== 'mme' && options.kind !== 'fixed') {
    const root =
      options.kind === 'facility'
        ? 'Facility'
        : options.kind === 'software'
          ? 'Software'
          : options.kind === 'portable'
            ? 'Portable Housing Unit'
            : 'Transport';
    doc.rootCategory = doc.rootCategory || root;
    doc.isMme = false;
  }
  const existing = await db.collection(ASSETS_COLLECTION).findOne({ assetnumber: doc.assetnumber });
  if (existing) return { error: `Asset ${doc.assetnumber} already exists`, status: 409 };
  const result = await db.collection(ASSETS_COLLECTION).insertOne(doc);
  const created = await db.collection(ASSETS_COLLECTION).findOne({ _id: result.insertedId });
  return { data: serializeAsset(created as Record<string, unknown>), status: 201 };
}

export async function updateAsset(
  db: Db,
  assetnumber: string,
  input: Record<string, unknown>,
  options: { actorEmail?: string; kind?: AssetKind } = {}
) {
  const existing = await db.collection(ASSETS_COLLECTION).findOne({
    assetnumber,
    ...kindFilter(options.kind ?? 'all'),
  });
  if (!existing) return { error: `Asset ${assetnumber} not found`, status: 404 };
  const built = await buildAssetDocument(
    db,
    { ...input, assetnumber },
    { actorEmail: options.actorEmail, existing: existing as Record<string, unknown> }
  );
  if ('error' in built && built.error) return { error: built.error, status: 400 };
  // Operational records have their own validated, versioned lifecycle endpoints.
  // A stale "Save Asset" must neither overwrite a newer custody/certificate nor
  // restore an archived record from the edit page's snapshot.
  const changes = { ...built.doc };
  delete changes.currentCustody;
  delete changes.currentCalibration;
  await db.collection(ASSETS_COLLECTION).updateOne({ _id: existing._id }, { $set: changes });
  const updated = await db.collection(ASSETS_COLLECTION).findOne({ _id: existing._id });
  return { data: serializeAsset(updated as Record<string, unknown>), status: 200 };
}

export async function deleteAsset(db: Db, assetnumber: string, kind: AssetKind = 'all') {
  const result = await db.collection(ASSETS_COLLECTION).deleteOne({ assetnumber, ...kindFilter(kind) });
  if (result.deletedCount === 0) return { error: 'Asset not found', status: 404 };
  return { status: 200 };
}

export function normalizeMaintenance(value: unknown): AssetMaintenanceRecord[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => serializeMaintenance((item ?? {}) as Record<string, unknown>))
    .filter((item) => item.id && item.maintenanceTypeName);
}

export function serializeMaintenance(doc: Record<string, unknown>): AssetMaintenanceRecord {
  const id = normalizeText(doc.id || doc._id) || newId();
  return {
    id,
    _id: id,
    assetnumber: normalizeText(doc.assetnumber),
    kind: (doc.kind as AssetMaintenanceRecord['kind']) || 'preventive',
    maintenanceTypeId: doc.maintenanceTypeId ? String(doc.maintenanceTypeId) : undefined,
    maintenanceTypeName: normalizeText(doc.maintenanceTypeName || doc.name),
    scheduledDate: (doc.scheduledDate as string | Date | null) ?? null,
    actualDate: (doc.actualDate as string | Date | null) ?? null,
    remarks: normalizeText(doc.remarks),
    recordType: doc.recordType ? String(doc.recordType) : undefined,
    entryKind: doc.entryKind ? String(doc.entryKind) : undefined,
    category: doc.category ? String(doc.category) : undefined,
    description: doc.description ? String(doc.description) : undefined,
    workDate: (doc.workDate as string | Date | null) ?? null,
    createdAt: doc.createdAt as string | Date | undefined,
    createdBy: doc.createdBy ? String(doc.createdBy) : undefined,
  };
}
