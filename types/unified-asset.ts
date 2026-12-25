export const UNIFIED_ASSET_SCHEMA_VERSION = 3;
export const ASSETS_COLLECTION = 'assets';
export const ASSET_CATEGORIES_COLLECTION = 'assetcategories';
export const TOOL_VALUE_LIMIT_SAR = 500;

export const FUEL_TYPES = ['gas', 'diesel', 'hybrid', 'electric'] as const;
export type FuelType = (typeof FUEL_TYPES)[number];

export const ROOT_CATEGORIES = [
  'Facility',
  'Software',
  'Portable Housing Unit',
  'Equipment',
  'Transport',
  'IT Asset',
] as const;

export type AssetKind = 'all' | 'mme' | 'fixed' | 'facility' | 'software' | 'portable' | 'transport';

export interface AssetCategoryNode {
  _id: string;
  name: string;
  nameKey: string;
  parentId: string | null;
  parentName: string | null;
  ancestors: string[];
  path: string[];
  level: number;
  childCount?: number;
}

export interface AssetCategoryTreeNode extends AssetCategoryNode {
  children: AssetCategoryTreeNode[];
}

export interface AssetSpare {
  id: string;
  partNumber: string;
  name: string;
  quantity: number;
  notes: string;
}

export interface PreventiveScheduleItem {
  id: string;
  name: string;
  intervalDays: number | null;
  lastDone: string | null;
  nextDue: string | null;
  notes: string;
}

export interface AssetCalibrationState {
  required: boolean;
  idlePeriodFrom: string | null;
  idlePeriodTo: string | null;
  idleCalibrationDuration: string;
}

export interface AssetCurrentCalibration {
  calibrationRequired: string;
  idleCalibrationDuration: string;
  idlePeriodFrom: string | Date | null;
  idlePeriodTo: string | Date | null;
  calibratedby: string;
  calibrationdate: string | Date | null;
  calibrationtodate: string | Date | null;
  calibrationpo: string;
  calibfile: string;
  calibcertificate: string;
  createdby?: string;
  createdat?: string | Date | null;
  sourceId?: string;
}

export interface AssetCurrentCustody {
  employeenumber: string;
  employeename: string;
  name: string;
  locationType: string;
  custodyCity: string;
  premisesId: string;
  premisesLabel: string;
  floorRoom: string;
  occupant: string;
  custodyRemark: string;
  rackBinPallet: string;
  shedRoomNumber: string;
  custodianDetail: string;
  containerNumberRack: string;
  warehouseCity: string;
  warehouseLocation: string;
  departmentLocation: string;
  campOfficeLocation: string;
  location: string;
  project: string;
  projectname: string;
  custodyfrom: string | Date | null;
  custodyto: string | Date | null;
  documentnumber: string;
  createdat?: string | Date | null;
  createdby?: string;
  employeeDepartment: string;
  projectDepartment: string;
  actualUserIdNumber: string;
  actualUserName: string;
  actualUserNo: string;
  actualUserType: string;
  sourceId?: string;
}

import type { CustomFieldsMap, CustomSectionsMap } from '@/lib/form-custom-elements';

export interface UnifiedAsset {
  _id?: string;
  assetnumber: string;
  assetdescription: string;
  assetstatus: string;
  acquireddate: string | Date | null;
  acquiredvalue: number | null;
  assetmanufacturer: string;
  assetmodel: string;
  assetserialnumber: string;
  legacyassetnumber: string;
  accessories: string;
  assetnotes: string;
  anyotheridentifier: string;
  location: string;
  department: string;
  assetcategory: string;
  assetsubcategory: string;
  isMme: boolean;
  isTool: boolean;
  isRental: boolean;
  rootCategory: string;
  categoryId: string | null;
  categoryPath: string[];
  categoryIds: string[];
  attributes: Record<string, unknown>;
  customFields?: CustomFieldsMap;
  customSections?: CustomSectionsMap;
  calibration: AssetCalibrationState;
  currentCalibration: AssetCurrentCalibration | null;
  currentCustody: AssetCurrentCustody | null;
  spares: AssetSpare[];
  preventiveSchedule: PreventiveScheduleItem[];
  maintenanceRecords: AssetMaintenanceRecord[];
  schemaVersion: number;
  sourceCollection?: string;
  createdAt?: string | Date;
  updatedAt?: string | Date;
  createdBy?: string;
  updatedBy?: string;
  plateNumber?: string;
  chassisNumber?: string;
  engineNumber?: string;
  vehicleModel?: string;
  modelYear?: number | null;
  fuelType?: string;
  portableType?: string;
  installationLocation?: string;
}

export interface AssetMaintenanceRecord {
  id: string;
  _id?: string;
  assetnumber: string;
  kind: 'preventive' | 'breakdown' | 'oncall' | 'modification';
  maintenanceTypeId?: string;
  maintenanceTypeName: string;
  scheduledDate?: string | Date | null;
  actualDate?: string | Date | null;
  remarks?: string;
  recordType?: string;
  entryKind?: string;
  category?: string;
  description?: string;
  workDate?: string | Date | null;
  createdAt?: string | Date;
  createdBy?: string;
}
