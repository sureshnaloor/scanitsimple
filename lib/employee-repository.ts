import type { Collection, Db } from 'mongodb';
import {
  buildEmployeeDocument,
  identityNumbers,
  serializeEmployee,
} from '@/lib/employee-schema';
import type { Employee } from '@/types/employee';
import {
  buildEmployeeLocationOptions,
  normalizeEmployeeLocationType,
  resolveEmployeeLocation,
  type EmployeeLocationOption,
} from '@/lib/employee-locations';

/** Deliberately read-only: do not call the city endpoint's seed-on-read helper. */
export async function loadEmployeeLocationOptions(db: Db): Promise<EmployeeLocationOption[]> {
  const [cities, premises, projects] = await Promise.all([
    db.collection('locationcities').find({}, { projection: { name: 1, kind: 1 } }).toArray(),
    db.collection('locations').find({}, {
      projection: { locationName: 1, buildingTower: 1, townCity: 1, premisesKind: 1 },
    }).toArray(),
    db.collection('projects').find({}, { projection: { wbs: 1, projectname: 1 } }).toArray(),
  ]);
  return buildEmployeeLocationOptions(cities, premises, projects);
}

export async function validateEmployeeLocation(
  db: Db,
  employee: Employee,
  existing?: Record<string, unknown> | null,
  options?: EmployeeLocationOption[]
): Promise<string | null> {
  const location = employee.employment?.location ?? '';
  const locationType = employee.employment?.locationType ?? '';
  const previous = existing ? serializeEmployee(existing)?.employment : undefined;
  // Grandfather an unchanged legacy assignment; unrelated edits must not force migration.
  if (existing && location === (previous?.location ?? '') &&
      locationType === (previous?.locationType ?? '')) return null;
  if (!location && !locationType) return null;
  if (!location || !normalizeEmployeeLocationType(locationType)) {
    return 'Select a location type and an existing location from the location master';
  }
  const selected = resolveEmployeeLocation(options ?? await loadEmployeeLocationOptions(db), location, locationType);
  if (!selected) return 'Selected employee location does not exist for this location type';
  employee.employment = {
    ...employee.employment!,
    location: selected.label,
    locationType: selected.locationType,
  };
  return null;
}

export async function validateDepartmentAndDesignation(
  db: Db,
  department: unknown,
  designation: unknown
): Promise<string | null> {
  const departmentName = String(department ?? '').trim();
  const designationName = String(designation ?? '').trim();

  if (departmentName) {
    const existingDepartment = await db.collection('departments').findOne({ name: departmentName });
    if (!existingDepartment) {
      return 'Selected department does not exist';
    }
  }

  if (designationName) {
    const existingDesignation = await db.collection('designations').findOne({ name: designationName });
    if (!existingDesignation) {
      return 'Selected designation does not exist';
    }
  }

  return null;
}

export async function validateManagerEmployee(
  db: Db,
  empno: unknown,
  managerEmpno: unknown
): Promise<string | null> {
  const manager = String(managerEmpno ?? '').trim();
  if (!manager) {
    return null;
  }
  if (manager === String(empno ?? '').trim()) {
    return 'An employee cannot report to themselves';
  }
  const existingManager = await db.collection('employees').findOne({ empno: manager });
  if (!existingManager) {
    return 'Manager employee number does not exist';
  }
  return null;
}

export async function findDuplicateIdentityDocument(
  collection: Collection,
  employee: Employee,
  excludeEmpno?: string
): Promise<string | null> {
  const numbers = identityNumbers(employee.identityDocuments ?? []);
  if (numbers.length === 0) {
    return null;
  }

  const query: Record<string, unknown> = {
    'identityDocuments.number': {
      $in: (employee.identityDocuments ?? []).map((document) => document.number),
    },
  };
  if (excludeEmpno) {
    query.empno = { $ne: excludeEmpno };
  }

  const duplicate = await collection.findOne(query);
  if (!duplicate) {
    return null;
  }

  const duplicateEmployee = serializeEmployee(duplicate as Record<string, unknown>);
  const duplicateNumber = duplicateEmployee?.identityDocuments?.find((document) =>
    numbers.includes(document.number.trim().toLowerCase())
  )?.number;

  return `Identity document ${duplicateNumber || numbers[0]} already exists`;
}

export function toEmployeeWriteDoc(employee: Employee): Omit<Employee, '_id'> {
  const rest = { ...employee };
  delete rest._id;
  return rest;
}

export { buildEmployeeDocument, serializeEmployee };
