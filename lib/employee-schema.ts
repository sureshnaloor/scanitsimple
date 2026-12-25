import {
  EMPLOYEE_GENDERS,
  EMPLOYEE_SCHEMA_VERSION,
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_TYPES,
  IDENTITY_DOCUMENT_TYPES,
  ISSUED_ITEM_KINDS,
  ISSUED_ITEM_STATUSES,
  type Employee,
  type EmployeeFormValues,
  type EmployeeGender,
  type EmployeeIssuedItem,
  type EmploymentStatus,
  type EmploymentType,
  type IdentityDocument,
  type IdentityDocumentType,
  type IssuedItemKind,
  type IssuedItemStatus,
} from '@/types/employee';
import { isRentalIdentifier } from '@/lib/rental-identity';
import {
  normalizeIncomingCustomFields,
  normalizeIncomingCustomSections,
} from '@/lib/form-custom-elements';

type AnyRecord = Record<string, unknown>;

export function emptyEmployeeFormValues(): EmployeeFormValues {
  return {
    empno: '',
    empname: '',
    arabicName: '',
    firstName: '',
    middleName: '',
    lastName: '',
    identityType: '',
    identityNumber: '',
    identityCountry: '',
    identityIssueDate: '',
    identityExpiryDate: '',
    passportNumber: '',
    passportCountry: '',
    passportExpiryDate: '',
    dob: '',
    gender: '',
    nationality: '',
    maritalStatus: '',
    bloodGroup: '',
    email: '',
    phone: '',
    personalEmail: '',
    emergencyContactName: '',
    emergencyContactRelation: '',
    emergencyContactPhone: '',
    currentAddress: '',
    homeCountryAddress: '',
    department: '',
    designation: '',
    grade: '',
    trade: '',
    position: '',
    managerEmpno: '',
    location: '',
    locationType: '',
    costCenter: '',
    employmentType: 'own',
    vendor: '',
    joinDate: '',
    confirmationDate: '',
    exitDate: '',
    status: 'active',
    active: 'Y',
    gosiNumber: '',
    iqamaProfession: '',
    sponsorName: '',
    qiwaContractRef: '',
    medicalInsurancePolicy: '',
    medicalInsuranceExpiry: '',
    medicalFitnessExpiry: '',
    safetyInductionExpiry: '',
    customFields: {},
    customSections: {},
  };
}

export function normalizeText(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value).trim();
}

export function normalizeDate(value: unknown): string {
  const text = normalizeText(value);
  if (!text) {
    return '';
  }
  return text.length >= 10 ? text.slice(0, 10) : text;
}

function asRecord(value: unknown): AnyRecord {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as AnyRecord)
    : {};
}

function isIdentityType(value: string): value is IdentityDocumentType {
  return (IDENTITY_DOCUMENT_TYPES as readonly string[]).includes(value);
}

function isGender(value: string): value is EmployeeGender {
  return (EMPLOYEE_GENDERS as readonly string[]).includes(value);
}

function isEmploymentStatus(value: string): value is EmploymentStatus {
  return (EMPLOYMENT_STATUSES as readonly string[]).includes(value);
}

function isEmploymentType(value: string): value is EmploymentType {
  return (EMPLOYMENT_TYPES as readonly string[]).includes(value);
}

function isIssuedItemKind(value: string): value is IssuedItemKind {
  return (ISSUED_ITEM_KINDS as readonly string[]).includes(value);
}

function isIssuedItemStatus(value: string): value is IssuedItemStatus {
  return (ISSUED_ITEM_STATUSES as readonly string[]).includes(value);
}

export function workforceTypeFromEmpno(empno: string): 'own' | 'rental' {
  return isRentalIdentifier(empno) ? 'rental' : 'own';
}

export function normalizeIssuedItems(value: unknown): EmployeeIssuedItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      const record = asRecord(item);
      const kind = normalizeText(record.kind).toLowerCase();
      const name = normalizeText(record.name);
      const startDate = normalizeDate(record.startDate);
      if (!isIssuedItemKind(kind) || !name || !startDate) {
        return null;
      }
      const endDate = normalizeDate(record.endDate);
      const statusText = normalizeText(record.status).toLowerCase();
      const status: IssuedItemStatus = endDate
        ? 'returned'
        : isIssuedItemStatus(statusText)
          ? statusText
          : 'issued';
      const issued: EmployeeIssuedItem = {
        id: normalizeText(record.id) || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        kind,
        name,
        identifier: normalizeText(record.identifier) || undefined,
        serialNumber: normalizeText(record.serialNumber) || undefined,
        startDate,
        endDate: endDate || undefined,
        status,
        notes: normalizeText(record.notes) || undefined,
      };
      return issued;
    })
    .filter((item): item is EmployeeIssuedItem => item !== null);
}

function splitFullName(fullName: string): { first: string; middle: string; last: string } {
  const parts = fullName.split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return { first: '', middle: '', last: '' };
  }
  if (parts.length === 1) {
    return { first: parts[0], middle: '', last: '' };
  }
  return {
    first: parts[0],
    middle: parts.slice(1, -1).join(' '),
    last: parts[parts.length - 1],
  };
}

function statusFromActive(active: unknown, fallback: EmploymentStatus = 'active'): EmploymentStatus {
  const text = normalizeText(active).toUpperCase();
  if (text === 'N') {
    return 'inactive';
  }
  if (text === 'Y') {
    return 'active';
  }
  return fallback;
}

function activeFromStatus(status: EmploymentStatus): 'Y' | 'N' {
  return status === 'active' || status === 'on_leave' ? 'Y' : 'N';
}

function normalizeIdentityDocuments(value: unknown): IdentityDocument[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      const record = asRecord(item);
      const type = normalizeText(record.type).toLowerCase();
      const number = normalizeText(record.number);
      if (!isIdentityType(type) || !number) {
        return null;
      }
      const document: IdentityDocument = {
        type,
        number,
        country: normalizeText(record.country) || undefined,
        issueDate: normalizeDate(record.issueDate) || undefined,
        expiryDate: normalizeDate(record.expiryDate) || undefined,
      };
      return document;
    })
    .filter((item): item is IdentityDocument => item !== null);
}

export function serializeEmployee(doc: AnyRecord | null | undefined): Employee | null {
  if (!doc) {
    return null;
  }

  const legalName = asRecord(doc.legalName);
  const contact = asRecord(doc.contact);
  const employment = asRecord(doc.employment);
  const compliance = asRecord(doc.compliance);
  const fullName = normalizeText(legalName.full) || normalizeText(doc.empname);
  const split = splitFullName(fullName);
  const status = isEmploymentStatus(normalizeText(employment.status))
    ? (normalizeText(employment.status) as EmploymentStatus)
    : statusFromActive(doc.active);
  const department = normalizeText(employment.department) || normalizeText(doc.department);
  const designation = normalizeText(employment.designation) || normalizeText(doc.designation);
  const email = normalizeText(contact.email) || normalizeText(doc.email);
  const phone = normalizeText(contact.mobile) || normalizeText(doc.phone);
  const genderText = normalizeText(doc.gender).toUpperCase();
  const empno = normalizeText(doc.empno);
  const workforceType = workforceTypeFromEmpno(empno);
  const employmentType = workforceType === 'rental'
    ? 'rental'
    : isEmploymentType(normalizeText(employment.employmentType))
      ? (normalizeText(employment.employmentType) as EmploymentType)
      : undefined;

  return {
    _id: doc._id ? String(doc._id) : undefined,
    schemaVersion: Number(doc.schemaVersion) || EMPLOYEE_SCHEMA_VERSION,
    empno,
    empname: fullName,
    legalName: {
      first: normalizeText(legalName.first) || split.first || undefined,
      middle: normalizeText(legalName.middle) || split.middle || undefined,
      last: normalizeText(legalName.last) || split.last || undefined,
      full: fullName,
      arabic: normalizeText(legalName.arabic) || undefined,
    },
    identityDocuments: normalizeIdentityDocuments(doc.identityDocuments),
    dob: normalizeDate(doc.dob) || undefined,
    gender: isGender(genderText) ? genderText : '',
    nationality: normalizeText(doc.nationality) || undefined,
    maritalStatus: normalizeText(doc.maritalStatus) || undefined,
    bloodGroup: normalizeText(doc.bloodGroup) || undefined,
    photoUrl: normalizeText(doc.photoUrl) || undefined,
    contact: {
      mobile: phone || undefined,
      email: email || undefined,
      personalEmail: normalizeText(contact.personalEmail) || undefined,
      emergencyContactName: normalizeText(contact.emergencyContactName) || undefined,
      emergencyContactRelation: normalizeText(contact.emergencyContactRelation) || undefined,
      emergencyContactPhone: normalizeText(contact.emergencyContactPhone) || undefined,
      currentAddress: normalizeText(contact.currentAddress) || undefined,
      homeCountryAddress: normalizeText(contact.homeCountryAddress) || undefined,
    },
    employment: {
      department: department || undefined,
      designation: designation || undefined,
      grade: normalizeText(employment.grade) || undefined,
      trade: normalizeText(employment.trade) || undefined,
      position: normalizeText(employment.position) || undefined,
      managerEmpno: normalizeText(employment.managerEmpno) || undefined,
      location: normalizeText(employment.location ?? doc.location) || undefined,
      locationType: normalizeText(employment.locationType ?? doc.locationType) || undefined,
      costCenter: normalizeText(employment.costCenter) || undefined,
      employmentType,
      vendor: normalizeText(employment.vendor) || undefined,
      joinDate: normalizeDate(employment.joinDate) || undefined,
      confirmationDate: normalizeDate(employment.confirmationDate) || undefined,
      exitDate: normalizeDate(employment.exitDate) || undefined,
      status,
    },
    workforceType,
    issuedItems: normalizeIssuedItems(doc.issuedItems),
    compliance: {
      gosiNumber: normalizeText(compliance.gosiNumber) || undefined,
      iqamaProfession: normalizeText(compliance.iqamaProfession) || undefined,
      sponsorName: normalizeText(compliance.sponsorName) || undefined,
      qiwaContractRef: normalizeText(compliance.qiwaContractRef) || undefined,
      medicalInsurancePolicy: normalizeText(compliance.medicalInsurancePolicy) || undefined,
      medicalInsuranceExpiry: normalizeDate(compliance.medicalInsuranceExpiry) || undefined,
      medicalFitnessExpiry: normalizeDate(compliance.medicalFitnessExpiry) || undefined,
      safetyInductionExpiry: normalizeDate(compliance.safetyInductionExpiry) || undefined,
    },
    department: department || undefined,
    designation: designation || undefined,
    email: email || undefined,
    phone: phone || undefined,
    active: activeFromStatus(status),
    customFields: normalizeIncomingCustomFields(doc.customFields),
    customSections: normalizeIncomingCustomSections(doc.customSections),
    createdAt: (doc.createdAt as Date | string) ?? new Date().toISOString(),
    createdBy: normalizeText(doc.createdBy),
    updatedAt: (doc.updatedAt as Date | string | undefined) ?? undefined,
    updatedBy: normalizeText(doc.updatedBy) || undefined,
  };
}

export function employeeToFormValues(employee: Employee): EmployeeFormValues {
  const identityDocuments = employee.identityDocuments ?? [];
  const identity = identityDocuments.find((doc) => doc.type !== 'passport');
  const passport = identityDocuments.find((doc) => doc.type === 'passport');
  const empty = emptyEmployeeFormValues();
  const legalName = employee.legalName ?? { full: employee.empname };
  const contact = employee.contact ?? {};
  const employment = employee.employment ?? { status: employee.active === 'N' ? 'inactive' : 'active' };
  const compliance = employee.compliance ?? {};

  return {
    ...empty,
    empno: employee.empno,
    empname: employee.empname,
    arabicName: legalName.arabic ?? '',
    firstName: legalName.first ?? '',
    middleName: legalName.middle ?? '',
    lastName: legalName.last ?? '',
    identityType: identity?.type ?? '',
    identityNumber: identity?.number ?? '',
    identityCountry: identity?.country ?? '',
    identityIssueDate: identity?.issueDate ?? '',
    identityExpiryDate: identity?.expiryDate ?? '',
    passportNumber: passport?.number ?? '',
    passportCountry: passport?.country ?? '',
    passportExpiryDate: passport?.expiryDate ?? '',
    dob: employee.dob ?? '',
    gender: employee.gender ?? '',
    nationality: employee.nationality ?? '',
    maritalStatus: employee.maritalStatus ?? '',
    bloodGroup: employee.bloodGroup ?? '',
    email: contact.email ?? employee.email ?? '',
    phone: contact.mobile ?? employee.phone ?? '',
    personalEmail: contact.personalEmail ?? '',
    emergencyContactName: contact.emergencyContactName ?? '',
    emergencyContactRelation: contact.emergencyContactRelation ?? '',
    emergencyContactPhone: contact.emergencyContactPhone ?? '',
    currentAddress: contact.currentAddress ?? '',
    homeCountryAddress: contact.homeCountryAddress ?? '',
    department: employment.department ?? employee.department ?? '',
    designation: employment.designation ?? employee.designation ?? '',
    grade: employment.grade ?? '',
    trade: employment.trade ?? '',
    position: employment.position ?? '',
    managerEmpno: employment.managerEmpno ?? '',
    location: employment.location ?? '',
    locationType: employment.locationType ?? '',
    costCenter: employment.costCenter ?? '',
    employmentType: workforceTypeFromEmpno(employee.empno) === 'rental'
      ? 'rental'
      : employment.employmentType ?? 'own',
    vendor: employment.vendor ?? '',
    joinDate: employment.joinDate ?? '',
    confirmationDate: employment.confirmationDate ?? '',
    exitDate: employment.exitDate ?? '',
    status: employment.status,
    active: employee.active === 'N' ? 'N' : 'Y',
    gosiNumber: compliance.gosiNumber ?? '',
    iqamaProfession: compliance.iqamaProfession ?? '',
    sponsorName: compliance.sponsorName ?? '',
    qiwaContractRef: compliance.qiwaContractRef ?? '',
    medicalInsurancePolicy: compliance.medicalInsurancePolicy ?? '',
    medicalInsuranceExpiry: compliance.medicalInsuranceExpiry ?? '',
    medicalFitnessExpiry: compliance.medicalFitnessExpiry ?? '',
    safetyInductionExpiry: compliance.safetyInductionExpiry ?? '',
    customFields: normalizeIncomingCustomFields(employee.customFields),
    customSections: normalizeIncomingCustomSections(employee.customSections),
  };
}

export function buildEmployeeDocument(
  input: AnyRecord,
  options: { createdBy?: string; existing?: AnyRecord | null } = {}
): { employee?: Employee; error?: string } {
  const existing = options.existing ? serializeEmployee(options.existing) : null;
  const legalNameInput = asRecord(input.legalName);
  const contactInput = asRecord(input.contact);
  const employmentInput = asRecord(input.employment);
  const complianceInput = asRecord(input.compliance);

  const empno = normalizeText(input.empno) || existing?.empno || '';
  const fullName =
    normalizeText(input.empname) ||
    normalizeText(legalNameInput.full) ||
    existing?.empname ||
    '';

  if (!empno) {
    return { error: 'Employee number is required' };
  }
  if (!fullName) {
    return { error: 'Employee name is required' };
  }

  const workforceType = workforceTypeFromEmpno(empno);

  const split = splitFullName(fullName);
  const genderText = normalizeText(input.gender).toUpperCase();
  if (genderText && !isGender(genderText)) {
    return { error: 'Gender must be M, F, or O' };
  }

  const statusText = normalizeText(employmentInput.status || input.status).toLowerCase();
  const status: EmploymentStatus = isEmploymentStatus(statusText)
    ? statusText
    : input.active !== undefined
      ? statusFromActive(input.active, existing?.employment?.status ?? 'active')
      : existing?.employment?.status ?? 'active';

  const employmentTypeText = normalizeText(
    employmentInput.employmentType || input.employmentType
  ).toLowerCase();
  if (employmentTypeText && !isEmploymentType(employmentTypeText)) {
    return { error: 'Employment type must be own, rental, or contractor' };
  }
  if (workforceType === 'rental' && employmentTypeText && employmentTypeText !== 'rental') {
    return { error: 'Employee numbers starting with R are rental employees' };
  }
  if (workforceType === 'own' && employmentTypeText === 'rental') {
    return { error: 'Rental employees must use an employee number starting with R' };
  }
  const employmentType: EmploymentType | undefined =
    workforceType === 'rental'
      ? 'rental'
      : isEmploymentType(employmentTypeText)
        ? employmentTypeText
        : existing?.employment?.employmentType;

  const identityDocuments = collectIdentityDocuments(input, existing);
  const identityError = validateIdentityDocuments(identityDocuments);
  if (identityError) {
    return { error: identityError };
  }

  const department =
    normalizeText(employmentInput.department) ||
    normalizeText(input.department) ||
    existing?.department ||
    '';
  const designation =
    normalizeText(employmentInput.designation) ||
    normalizeText(input.designation) ||
    existing?.designation ||
    '';
  const email =
    normalizeText(contactInput.email) ||
    normalizeText(input.email) ||
    existing?.email ||
    '';
  const phone =
    normalizeText(contactInput.mobile) ||
    normalizeText(input.phone) ||
    existing?.phone ||
    '';

  const employee: Employee = {
    schemaVersion: EMPLOYEE_SCHEMA_VERSION,
    empno,
    empname: fullName,
    legalName: {
      first: normalizeText(legalNameInput.first) || split.first || undefined,
      middle: normalizeText(legalNameInput.middle) || split.middle || undefined,
      last: normalizeText(legalNameInput.last) || split.last || undefined,
      full: fullName,
      arabic: normalizeText(legalNameInput.arabic || input.arabicName) || undefined,
    },
    identityDocuments,
    dob: normalizeDate(input.dob) || undefined,
    gender: isGender(genderText) ? genderText : '',
    nationality: normalizeText(input.nationality) || undefined,
    maritalStatus: normalizeText(input.maritalStatus) || undefined,
    bloodGroup: normalizeText(input.bloodGroup) || undefined,
    photoUrl: normalizeText(input.photoUrl) || undefined,
    contact: {
      mobile: phone || undefined,
      email: email || undefined,
      personalEmail: normalizeText(contactInput.personalEmail || input.personalEmail) || undefined,
      emergencyContactName:
        normalizeText(contactInput.emergencyContactName || input.emergencyContactName) || undefined,
      emergencyContactRelation:
        normalizeText(contactInput.emergencyContactRelation || input.emergencyContactRelation) ||
        undefined,
      emergencyContactPhone:
        normalizeText(contactInput.emergencyContactPhone || input.emergencyContactPhone) || undefined,
      currentAddress: normalizeText(contactInput.currentAddress || input.currentAddress) || undefined,
      homeCountryAddress:
        normalizeText(contactInput.homeCountryAddress || input.homeCountryAddress) || undefined,
    },
    employment: {
      department: department || undefined,
      designation: designation || undefined,
      grade: normalizeText(employmentInput.grade || input.grade) || undefined,
      trade: normalizeText(employmentInput.trade || input.trade) || undefined,
      position: normalizeText(employmentInput.position || input.position) || undefined,
      managerEmpno: normalizeText(employmentInput.managerEmpno || input.managerEmpno) || undefined,
      location: normalizeText(
        employmentInput.location !== undefined ? employmentInput.location :
          input.location !== undefined ? input.location : existing?.employment?.location
      ),
      locationType: normalizeText(
        employmentInput.locationType !== undefined ? employmentInput.locationType :
          input.locationType !== undefined ? input.locationType : existing?.employment?.locationType
      ),
      costCenter: normalizeText(employmentInput.costCenter || input.costCenter) || undefined,
      employmentType,
      vendor: normalizeText(employmentInput.vendor || input.vendor) || undefined,
      joinDate: normalizeDate(employmentInput.joinDate || input.joinDate) || undefined,
      confirmationDate:
        normalizeDate(employmentInput.confirmationDate || input.confirmationDate) || undefined,
      exitDate: normalizeDate(employmentInput.exitDate || input.exitDate) || undefined,
      status,
    },
    workforceType,
    issuedItems:
      input.issuedItems !== undefined
        ? normalizeIssuedItems(input.issuedItems)
        : existing?.issuedItems ?? [],
    compliance: {
      gosiNumber: normalizeText(complianceInput.gosiNumber || input.gosiNumber) || undefined,
      iqamaProfession:
        normalizeText(complianceInput.iqamaProfession || input.iqamaProfession) || undefined,
      sponsorName: normalizeText(complianceInput.sponsorName || input.sponsorName) || undefined,
      qiwaContractRef:
        normalizeText(complianceInput.qiwaContractRef || input.qiwaContractRef) || undefined,
      medicalInsurancePolicy:
        normalizeText(complianceInput.medicalInsurancePolicy || input.medicalInsurancePolicy) ||
        undefined,
      medicalInsuranceExpiry:
        normalizeDate(complianceInput.medicalInsuranceExpiry || input.medicalInsuranceExpiry) ||
        undefined,
      medicalFitnessExpiry:
        normalizeDate(complianceInput.medicalFitnessExpiry || input.medicalFitnessExpiry) ||
        undefined,
      safetyInductionExpiry:
        normalizeDate(complianceInput.safetyInductionExpiry || input.safetyInductionExpiry) ||
        undefined,
    },
    department: department || undefined,
    designation: designation || undefined,
    email: email || undefined,
    phone: phone || undefined,
    active: activeFromStatus(status),
    customFields:
      input.customFields !== undefined
        ? normalizeIncomingCustomFields(input.customFields)
        : existing?.customFields ?? {},
    customSections:
      input.customSections !== undefined
        ? normalizeIncomingCustomSections(input.customSections)
        : existing?.customSections ?? {},
    createdAt: existing?.createdAt ?? new Date(),
    createdBy: existing?.createdBy || options.createdBy || '',
    updatedAt: existing ? new Date() : undefined,
    updatedBy: existing ? options.createdBy : undefined,
  };

  return { employee };
}

function collectIdentityDocuments(input: AnyRecord, existing: Employee | null): IdentityDocument[] {
  if (Array.isArray(input.identityDocuments)) {
    return normalizeIdentityDocuments(input.identityDocuments);
  }

  const documents: IdentityDocument[] = [];
  const identityType = normalizeText(input.identityType).toLowerCase();
  const identityNumber = normalizeText(input.identityNumber);
  if (identityNumber) {
    documents.push({
      type: isIdentityType(identityType) ? identityType : 'national_id',
      number: identityNumber,
      country: normalizeText(input.identityCountry) || undefined,
      issueDate: normalizeDate(input.identityIssueDate) || undefined,
      expiryDate: normalizeDate(input.identityExpiryDate) || undefined,
    });
  }

  const passportNumber = normalizeText(input.passportNumber);
  if (passportNumber) {
    documents.push({
      type: 'passport',
      number: passportNumber,
      country: normalizeText(input.passportCountry) || undefined,
      expiryDate: normalizeDate(input.passportExpiryDate) || undefined,
    });
  }

  if (documents.length > 0) {
    return documents;
  }

  return existing?.identityDocuments ?? [];
}

function validateIdentityDocuments(documents: IdentityDocument[]): string | null {
  const seen = new Set<string>();
  for (const document of documents) {
    const key = `${document.type}:${document.number.toLowerCase()}`;
    if (seen.has(key)) {
      return `Duplicate identity document ${document.type} ${document.number}`;
    }
    seen.add(key);
  }
  return null;
}

export function escapeEmployeeSearchRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Picker lookup: name fragments (including reordered words) or employee number. */
export function employeeLookupSearchFilter(search: string): AnyRecord {
  const term = search.trim();
  if (!term) return {};
  const regex = { $regex: escapeEmployeeSearchRegex(term), $options: 'i' };
  const nameFields = ['empname', 'legalName.full', 'legalName.arabic',
    'legalName.first', 'legalName.middle', 'legalName.last'];
  return {
    $or: [
      { empno: regex },
      ...(/^\d+$/.test(term) && Number.isSafeInteger(Number(term)) ? [{ empno: Number(term) }] : []),
      { $and: term.split(/\s+/).map((token) => ({
        $or: nameFields.map((field) => ({
          [field]: { $regex: escapeEmployeeSearchRegex(token), $options: 'i' },
        })),
      })) },
    ],
  };
}

export function employeeSearchFilter(search: string, empnoOnly = false): AnyRecord {
  if (empnoOnly) {
    return { empno: search };
  }

  const regex = { $regex: escapeEmployeeSearchRegex(search), $options: 'i' };
  return {
    $or: [
      { empname: regex },
      { empno: regex },
      { department: regex },
      { designation: regex },
      { nationality: regex },
      { email: regex },
      { phone: regex },
      { 'legalName.full': regex },
      { 'legalName.arabic': regex },
      { 'identityDocuments.number': regex },
      { 'contact.email': regex },
      { 'contact.mobile': regex },
      { 'employment.department': regex },
      { 'employment.designation': regex },
    ],
  };
}

export function employeeNameSearchFilter(search: string): AnyRecord {
  const tokens = search
    .trim()
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean);

  if (tokens.length === 0) {
    return {};
  }

  const tokenClauses = tokens.map((token) => {
    const regex = {
      $regex: `(^|[\\s.'\\-])${escapeEmployeeSearchRegex(token)}($|[\\s.'\\-])`,
      $options: 'i',
    };
    return {
      $or: [
        { empname: regex },
        { 'legalName.full': regex },
        { 'legalName.arabic': regex },
        { 'legalName.first': regex },
        { 'legalName.middle': regex },
        { 'legalName.last': regex },
      ],
    };
  });

  return tokenClauses.length === 1 ? tokenClauses[0] : { $and: tokenClauses };
}

export function employeeNameMatchRank(empname: string, search: string): number {
  const name = empname.trim().toLowerCase().replace(/\s+/g, ' ');
  const query = search.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!name || !query) {
    return 3;
  }
  if (name === query) {
    return 0;
  }
  if (name.startsWith(query)) {
    return 1;
  }

  const nameParts = name.split(' ');
  const queryParts = query.split(' ');
  const allTokensAreWholeWords = queryParts.every((token) =>
    nameParts.some((part) => part === token)
  );
  return allTokensAreWholeWords ? 2 : 3;
}

export function identityNumbers(documents: IdentityDocument[]): string[] {
  return documents.map((document) => document.number.trim().toLowerCase()).filter(Boolean);
}

export function primaryIdentityNumber(employee: Employee): string {
  const documents = employee.identityDocuments ?? [];
  const preferred = documents.find((document) => document.type !== 'passport');
  return preferred?.number || documents[0]?.number || '';
}

export function maskIdentityNumber(value: string): string {
  const text = normalizeText(value);
  if (text.length <= 4) {
    return text;
  }
  return `${'*'.repeat(Math.max(text.length - 4, 0))}${text.slice(-4)}`;
}
