import type { CustomFieldsMap, CustomSectionsMap } from '@/lib/form-custom-elements';

export type NonUserCategory = 'Visitor' | 'Rental Employee' | 'Client' | 'Contractor' | 'Other';

export interface NonUser {
  _id?: string;
  fullName: string;
  nationalId?: string;
  serialNumber?: string;
  passportNumber?: string;
  address?: string;
  phone?: string;
  email?: string;
  category?: NonUserCategory | string;
  active?: 'Y' | 'N';
  customFields?: CustomFieldsMap;
  customSections?: CustomSectionsMap;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export interface NonUserFormData {
  fullName: string;
  nationalId: string;
  serialNumber: string;
  passportNumber: string;
  address: string;
  phone: string;
  email: string;
  category: NonUserCategory | string;
  active: 'Y' | 'N';
  customFields?: CustomFieldsMap;
  customSections?: CustomSectionsMap;
}
