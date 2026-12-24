/**
 * Central registry for admin-configurable mandatory form fields.
 *
 * Admins can toggle any non-locked field on a registered form between
 * Optional and Mandatory. Enforcement is create-only so legacy records
 * remain editable without unexpected blocks.
 */

export type ConfigurableFormKey =
  | 'employee'
  | 'tool'
  | 'asset'
  | 'project'
  | 'non-user'
  | 'material'
  | 'ppe';

export interface ConfigurableFieldDef {
  key: string;
  label: string;
  section: string;
  sectionId?: string;
  lockedRequired?: boolean;
}

export interface ConfigurableFormDef {
  key: ConfigurableFormKey;
  label: string;
  description: string;
  fields: ConfigurableFieldDef[];
}

export const CONFIGURABLE_FORMS: ConfigurableFormDef[] = [
  {
    key: 'employee',
    label: 'Employee Form',
    description: 'Employee Master creation form across Identity, Personal, Contact, Employment, and Compliance sections.',
    fields: [
      // Identity
      { key: 'empno', label: 'Employee Number', section: 'Identity', sectionId: 'identity', lockedRequired: true },
      { key: 'empname', label: 'Employee Name', section: 'Identity', sectionId: 'identity', lockedRequired: true },
      { key: 'arabicName', label: 'Arabic Name', section: 'Identity', sectionId: 'identity' },
      { key: 'nationality', label: 'Nationality', section: 'Identity', sectionId: 'identity' },
      { key: 'identityType', label: 'Identity Type', section: 'Identity', sectionId: 'identity' },
      { key: 'identityNumber', label: 'National ID / Iqama / Aadhaar', section: 'Identity', sectionId: 'identity' },
      { key: 'identityCountry', label: 'Identity Country', section: 'Identity', sectionId: 'identity' },
      { key: 'identityExpiryDate', label: 'Identity Expiry Date', section: 'Identity', sectionId: 'identity' },
      { key: 'passportNumber', label: 'Passport Number', section: 'Identity', sectionId: 'identity' },
      { key: 'passportExpiryDate', label: 'Passport Expiry Date', section: 'Identity', sectionId: 'identity' },
      // Personal
      { key: 'dob', label: 'Date of Birth', section: 'Personal', sectionId: 'personal' },
      { key: 'gender', label: 'Gender', section: 'Personal', sectionId: 'personal' },
      { key: 'maritalStatus', label: 'Marital Status', section: 'Personal', sectionId: 'personal' },
      { key: 'bloodGroup', label: 'Blood Group', section: 'Personal', sectionId: 'personal' },
      // Contact
      { key: 'email', label: 'Email', section: 'Contact', sectionId: 'contact' },
      { key: 'phone', label: 'Phone', section: 'Contact', sectionId: 'contact' },
      { key: 'personalEmail', label: 'Personal Email', section: 'Contact', sectionId: 'contact' },
      { key: 'emergencyContactName', label: 'Emergency Contact Name', section: 'Contact', sectionId: 'contact' },
      { key: 'emergencyContactRelation', label: 'Emergency Contact Relation', section: 'Contact', sectionId: 'contact' },
      { key: 'emergencyContactPhone', label: 'Emergency Contact Phone', section: 'Contact', sectionId: 'contact' },
      { key: 'currentAddress', label: 'Current Address', section: 'Contact', sectionId: 'contact' },
      { key: 'homeCountryAddress', label: 'Home Country Address', section: 'Contact', sectionId: 'contact' },
      // Employment
      { key: 'department', label: 'Department', section: 'Employment', sectionId: 'employment' },
      { key: 'designation', label: 'Designation', section: 'Employment', sectionId: 'employment' },
      { key: 'grade', label: 'Grade', section: 'Employment', sectionId: 'employment' },
      { key: 'trade', label: 'Trade', section: 'Employment', sectionId: 'employment' },
      { key: 'position', label: 'Position', section: 'Employment', sectionId: 'employment' },
      { key: 'managerEmpno', label: 'Manager Employee Number', section: 'Employment', sectionId: 'employment' },
      { key: 'locationType', label: 'Location Type', section: 'Employment', sectionId: 'employment' },
      { key: 'location', label: 'Location', section: 'Employment', sectionId: 'employment' },
      { key: 'employmentType', label: 'Employment Type', section: 'Employment', sectionId: 'employment' },
      { key: 'joinDate', label: 'Join Date', section: 'Employment', sectionId: 'employment' },
      // Compliance
      { key: 'gosiNumber', label: 'GOSI Number', section: 'Compliance', sectionId: 'compliance' },
      { key: 'iqamaProfession', label: 'Iqama Profession', section: 'Compliance', sectionId: 'compliance' },
      { key: 'sponsorName', label: 'Sponsor Name', section: 'Compliance', sectionId: 'compliance' },
      { key: 'medicalFitnessExpiry', label: 'Medical Fitness Expiry', section: 'Compliance', sectionId: 'compliance' },
    ],
  },
  {
    key: 'tool',
    label: 'Tool Form',
    description: 'Tools Management creation form for tool identification, purchase details, status, and location.',
    fields: [
      // Details
      { key: 'toolDescription', label: 'Tool Description', section: 'Tool Details', lockedRequired: true },
      { key: 'serialNumber', label: 'Serial Number', section: 'Tool Details' },
      { key: 'manufacturer', label: 'Manufacturer', section: 'Tool Details' },
      { key: 'modelNumber', label: 'Model Number', section: 'Tool Details' },
      // Purchase
      { key: 'toolCost', label: 'Tool Cost (SAR)', section: 'Purchase Info' },
      { key: 'purchasedDate', label: 'Purchase Date', section: 'Purchase Info' },
      { key: 'purchasePONumber', label: 'Purchase PO Number', section: 'Purchase Info' },
      { key: 'purchaseSupplier', label: 'Purchase Supplier', section: 'Purchase Info' },
      // Status & Location
      { key: 'toolStatus', label: 'Tool Status', section: 'Status & Location' },
      { key: 'toolLocation', label: 'Tool Location', section: 'Status & Location' },
      { key: 'toolCondition', label: 'Tool Condition', section: 'Status & Location' },
      // Additional
      { key: 'accessories', label: 'Accessories', section: 'Additional Details' },
      { key: 'toolNotes', label: 'Notes', section: 'Additional Details' },
    ],
  },
  {
    key: 'asset',
    label: 'Asset Form',
    description: 'Unified Asset Register creation form for fixed assets, MME, and rental equipment.',
    fields: [
      { key: 'assetnumber', label: 'Asset Number', section: 'Asset Details', lockedRequired: true },
      { key: 'assetdescription', label: 'Asset Description', section: 'Asset Details', lockedRequired: true },
      { key: 'categoryId', label: 'Category', section: 'Asset Details' },
      { key: 'assetmanufacturer', label: 'Manufacturer', section: 'Specifications' },
      { key: 'assetmodel', label: 'Model', section: 'Specifications' },
      { key: 'assetserialnumber', label: 'Serial Number', section: 'Specifications' },
    ],
  },
  {
    key: 'project',
    label: 'Project Form',
    description: 'Project master creation form for WBS codes, managers, departments, cities, and schedules.',
    fields: [
      { key: 'projectname', label: 'Project Name', section: 'Core Details', lockedRequired: true },
      { key: 'wbs', label: 'WBS Code', section: 'Core Details', lockedRequired: true },
      { key: 'status', label: 'Status', section: 'Core Details', lockedRequired: true },
      { key: 'projectManagerEmpNo', label: 'Project Manager', section: 'Ownership & Location' },
      { key: 'department', label: 'Department', section: 'Ownership & Location' },
      { key: 'locationCity', label: 'Location City', section: 'Ownership & Location' },
      { key: 'startDate', label: 'Start Date', section: 'Schedule & Notes' },
      { key: 'endDate', label: 'End Date', section: 'Schedule & Notes' },
      { key: 'description', label: 'Description', section: 'Schedule & Notes' },
    ],
  },
  {
    key: 'non-user',
    label: 'Non-User Form',
    description: 'Non-employee master creation form for visitors, rental staff, clients, and contractors.',
    fields: [
      { key: 'fullName', label: 'Full Name', section: 'Identity', lockedRequired: true },
      { key: 'category', label: 'Category', section: 'Identity' },
      { key: 'nationalId', label: 'National ID / Iqama', section: 'Identity' },
      { key: 'serialNumber', label: 'Company Serial Number', section: 'Identity' },
      { key: 'passportNumber', label: 'Passport Number', section: 'Identity' },
      { key: 'phone', label: 'Phone Number', section: 'Contact & Address' },
      { key: 'email', label: 'Email Address', section: 'Contact & Address' },
      { key: 'address', label: 'Address & Details', section: 'Contact & Address' },
    ],
  },
  {
    key: 'material',
    label: 'Material Master Form',
    description: 'Material Master creation form for item codes, units of measure, classification, and notes.',
    fields: [
      { key: 'code', label: 'Material Code', section: 'Identification', lockedRequired: true },
      { key: 'description', label: 'Description', section: 'Identification', lockedRequired: true },
      { key: 'materialType', label: 'Material Type', section: 'Identification' },
      { key: 'materialGroup', label: 'Material Group', section: 'Identification' },
      { key: 'status', label: 'Status', section: 'Identification' },
      { key: 'baseUOM', label: 'Base UOM', section: 'Units of Measure' },
      { key: 'orderUOM', label: 'Order UOM', section: 'Units of Measure' },
      { key: 'skuUOM', label: 'SKU UOM', section: 'Units of Measure' },
      { key: 'longText', label: 'Long Text', section: 'Notes' },
      { key: 'remarks', label: 'Remarks', section: 'Notes' },
    ],
  },
  {
    key: 'ppe',
    label: 'PPE Master Form',
    description: 'Personal Protective Equipment master creation form for IDs, service life, and stock.',
    fields: [
      { key: 'ppeId', label: 'PPE ID', section: 'Identification', lockedRequired: true },
      { key: 'ppeName', label: 'PPE Name', section: 'Identification', lockedRequired: true },
      { key: 'materialCode', label: 'Material Code', section: 'Identification', lockedRequired: true },
      { key: 'category', label: 'Category', section: 'Identification' },
      { key: 'life', label: 'Life', section: 'Lifecycle & Stock', lockedRequired: true },
      { key: 'lifeUOM', label: 'Life UOM', section: 'Lifecycle & Stock', lockedRequired: true },
      { key: 'initialStock', label: 'Initial Stock', section: 'Lifecycle & Stock', lockedRequired: true },
      { key: 'description', label: 'Description', section: 'Additional Details' },
    ],
  },
];

const FORM_DEF_MAP = new Map<ConfigurableFormKey, ConfigurableFormDef>(
  CONFIGURABLE_FORMS.map((def) => [def.key, def])
);

export function isConfigurableFormKey(value: string): value is ConfigurableFormKey {
  return FORM_DEF_MAP.has(value as ConfigurableFormKey);
}

export function getFormDefinition(formKey: ConfigurableFormKey): ConfigurableFormDef {
  const def = FORM_DEF_MAP.get(formKey);
  if (!def) {
    throw new Error(`Unknown configurable form key: ${formKey}`);
  }
  return def;
}

export function getLockedRequiredFieldKeys(formKey: ConfigurableFormKey): string[] {
  return getFormDefinition(formKey)
    .fields.filter((f) => f.lockedRequired)
    .map((f) => f.key);
}

/**
 * Filter keys to valid fields for this form and always include locked system-required keys.
 */
export function normalizeRequiredFieldKeys(
  formKey: ConfigurableFormKey,
  keys: unknown
): string[] {
  const def = getFormDefinition(formKey);
  const inputSet = new Set(
    Array.isArray(keys) ? keys.map((item) => String(item).trim()).filter(Boolean) : []
  );

  return def.fields
    .filter((field) => field.lockedRequired || inputSet.has(field.key))
    .map((field) => field.key);
}

export function isFieldValueFilled(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'number') return !Number.isNaN(value);
  if (value instanceof Date) return !Number.isNaN(value.getTime());
  return Boolean(value);
}

export function findMissingRequiredFields(
  formKey: ConfigurableFormKey,
  requiredKeys: Iterable<string>,
  values: Record<string, unknown>
): ConfigurableFieldDef[] {
  const def = getFormDefinition(formKey);
  const requiredSet = new Set(requiredKeys);

  return def.fields.filter((field) => {
    const mustFill = Boolean(field.lockedRequired) || requiredSet.has(field.key);
    if (!mustFill) return false;
    return !isFieldValueFilled(values[field.key]);
  });
}
