export const EMPLOYEE_SCHEMA_VERSION = 3;

export const ISSUED_ITEM_KINDS = [
  'identity_card',
  'parking_card',
  'loyalty_card',
  'discount_card',
  'sim',
  'esim',
  'ssd',
  'usb',
  'software',
  'other',
] as const;

export const ISSUED_ITEM_STATUSES = ['issued', 'returned'] as const;

export const IDENTITY_DOCUMENT_TYPES = [
  'iqama',
  'national_id',
  'aadhaar',
  'ssn',
  'passport',
  'border_number',
] as const;

export const EMPLOYEE_GENDERS = ['M', 'F', 'O'] as const;
export const EMPLOYMENT_STATUSES = ['active', 'inactive', 'on_leave', 'terminated'] as const;
export const EMPLOYMENT_TYPES = ['own', 'rental', 'contractor'] as const;

export type IdentityDocumentType = (typeof IDENTITY_DOCUMENT_TYPES)[number];
export type EmployeeGender = (typeof EMPLOYEE_GENDERS)[number];
export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export type IssuedItemKind = (typeof ISSUED_ITEM_KINDS)[number];
export type IssuedItemStatus = (typeof ISSUED_ITEM_STATUSES)[number];
export type WorkforceType = 'own' | 'rental';

export interface IdentityDocument {
  type: IdentityDocumentType;
  number: string;
  country?: string;
  issueDate?: string;
  expiryDate?: string;
}

export interface EmployeeLegalName {
  first?: string;
  middle?: string;
  last?: string;
  full: string;
  arabic?: string;
}

export interface EmployeeContact {
  mobile?: string;
  email?: string;
  personalEmail?: string;
  emergencyContactName?: string;
  emergencyContactRelation?: string;
  emergencyContactPhone?: string;
  currentAddress?: string;
  homeCountryAddress?: string;
}

export interface EmployeeEmployment {
  department?: string;
  designation?: string;
  grade?: string;
  trade?: string;
  position?: string;
  managerEmpno?: string;
  location?: string;
  locationType?: string;
  costCenter?: string;
  employmentType?: EmploymentType;
  vendor?: string;
  joinDate?: string;
  confirmationDate?: string;
  exitDate?: string;
  status: EmploymentStatus;
}

export interface EmployeeIssuedItem {
  id: string;
  kind: IssuedItemKind;
  name: string;
  identifier?: string;
  serialNumber?: string;
  startDate: string;
  endDate?: string;
  status: IssuedItemStatus;
  notes?: string;
}

export interface EmployeeCompliance {
  gosiNumber?: string;
  iqamaProfession?: string;
  sponsorName?: string;
  qiwaContractRef?: string;
  medicalInsurancePolicy?: string;
  medicalInsuranceExpiry?: string;
  medicalFitnessExpiry?: string;
  safetyInductionExpiry?: string;
}

import type { CustomFieldsMap, CustomSectionsMap } from '@/lib/form-custom-elements';

export interface Employee {
  _id?: string;
  schemaVersion?: number;
  empno: string;
  empname: string;
  legalName?: EmployeeLegalName;
  identityDocuments?: IdentityDocument[];
  dob?: string;
  gender?: EmployeeGender | '';
  nationality?: string;
  maritalStatus?: string;
  bloodGroup?: string;
  photoUrl?: string;
  contact?: EmployeeContact;
  employment?: EmployeeEmployment;
  workforceType?: WorkforceType;
  issuedItems?: EmployeeIssuedItem[];
  compliance?: EmployeeCompliance;
  department?: string;
  designation?: string;
  email?: string;
  phone?: string;
  active?: 'Y' | 'N' | null;
  customFields?: CustomFieldsMap;
  customSections?: CustomSectionsMap;
  createdAt: Date | string;
  createdBy: string;
  updatedAt?: Date | string;
  updatedBy?: string;
}

export interface EmployeeInsert extends Omit<Employee, '_id'> {}

export interface EmployeeFormValues {
  empno: string;
  empname: string;
  arabicName: string;
  firstName: string;
  middleName: string;
  lastName: string;
  identityType: IdentityDocumentType | '';
  identityNumber: string;
  identityCountry: string;
  identityIssueDate: string;
  identityExpiryDate: string;
  passportNumber: string;
  passportCountry: string;
  passportExpiryDate: string;
  dob: string;
  gender: EmployeeGender | '';
  nationality: string;
  maritalStatus: string;
  bloodGroup: string;
  email: string;
  phone: string;
  personalEmail: string;
  emergencyContactName: string;
  emergencyContactRelation: string;
  emergencyContactPhone: string;
  currentAddress: string;
  homeCountryAddress: string;
  department: string;
  designation: string;
  grade: string;
  trade: string;
  position: string;
  managerEmpno: string;
  location: string;
  locationType: string;
  costCenter: string;
  employmentType: EmploymentType | '';
  vendor: string;
  joinDate: string;
  confirmationDate: string;
  exitDate: string;
  status: EmploymentStatus;
  active: 'Y' | 'N';
  gosiNumber: string;
  iqamaProfession: string;
  sponsorName: string;
  qiwaContractRef: string;
  medicalInsurancePolicy: string;
  medicalInsuranceExpiry: string;
  medicalFitnessExpiry: string;
  safetyInductionExpiry: string;
  customFields?: CustomFieldsMap;
  customSections?: CustomSectionsMap;
}
