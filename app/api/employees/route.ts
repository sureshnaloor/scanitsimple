export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { PPEApiResponse } from '@/types/ppe';
import { apiJson } from '@/lib/api-response';
import {
  employeeNameMatchRank,
  employeeNameSearchFilter,
  employeeSearchFilter,
  employeeToFormValues,
  serializeEmployee,
} from '@/lib/employee-schema';
import { validateRequiredFieldsForCreate } from '@/lib/form-field-rules-server';
import {
  validateAndSanitizeCustomFields,
  validateAndSanitizeCustomSections,
} from '@/lib/form-custom-elements-server';
import {
  buildEmployeeDocument,
  findDuplicateIdentityDocument,
  toEmployeeWriteDoc,
  validateDepartmentAndDesignation,
  validateEmployeeLocation,
  validateManagerEmployee,
} from '@/lib/employee-repository';
import { rentalEmployeeFilter } from '@/lib/rental-identity';
import type { Employee } from '@/types/employee';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized: sign in before using this feature' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const search = searchParams.get('search') || '';
    const empnoOnly = searchParams.get('empno_only') === 'true';
    const nameOnly = searchParams.get('name_only') === 'true';
    const active = searchParams.get('active');
    const workforce = searchParams.get('workforce');

    const { db } = await connectToDatabase();
    const collection = db.collection('employees');

    let query: Record<string, unknown> = { ...rentalEmployeeFilter(workforce) };
    if (search) {
      query = {
        ...query,
        ...(nameOnly ? employeeNameSearchFilter(search) : employeeSearchFilter(search, empnoOnly)),
      };
    }
    if (active !== null && active !== undefined) {
      if (active === 'true') {
        query.active = { $ne: 'N' };
      } else if (active === 'false') {
        query.active = 'N';
      }
    }

    const total = await collection.countDocuments(query);
    const skip = (page - 1) * limit;
    const employees = (await collection
      .find(query)
      .sort({ empname: 1 })
      .skip(nameOnly && search ? 0 : skip)
      .limit(nameOnly && search ? Math.max(limit, total) : limit)
      .toArray())
      .map((doc) => serializeEmployee(doc as Record<string, unknown>))
      .filter((employee): employee is Employee => employee !== null);

    if (nameOnly && search) {
      employees.sort((left, right) => {
        const rankDiff =
          employeeNameMatchRank(left.empname, search) - employeeNameMatchRank(right.empname, search);
        if (rankDiff !== 0) {
          return rankDiff;
        }
        return left.empname.localeCompare(right.empname);
      });
    }

    const paginatedEmployees = nameOnly && search
      ? employees.slice(skip, skip + limit)
      : employees;

    const response: PPEApiResponse<{
      records: Employee[];
      pagination: { total: number; page: number; limit: number; totalPages: number };
    }> = {
      success: true,
      data: {
        records: paginatedEmployees,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      },
    };

    return apiJson(response);
  } catch (error) {
    console.error('Error fetching employees:', error);
    return apiJson(
      { success: false, error: 'Failed to fetch employees' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized: sign in before using this feature' }, { status: 401 });
    }

    const body = await request.json();
    const { employee, error } = buildEmployeeDocument(body, {
      createdBy: session.user.email,
    });
    if (error || !employee) {
      return apiJson({ success: false, error: error || 'Invalid employee payload' }, { status: 400 });
    }

    const { db } = await connectToDatabase();
    const normalizedFormValues = employeeToFormValues(employee);
    const mergedForValidation: Record<string, unknown> = {
      ...(body && typeof body === 'object' ? body : {}),
    };
    for (const [key, val] of Object.entries(normalizedFormValues)) {
      if (typeof val === 'string' ? val.trim().length > 0 : Boolean(val)) {
        mergedForValidation[key] = val;
      }
    }
    const mandatoryFieldError = await validateRequiredFieldsForCreate(
      db,
      'employee',
      mergedForValidation
    );
    if (mandatoryFieldError) {
      return apiJson({ success: false, error: mandatoryFieldError }, { status: 400 });
    }
    const customCheck = await validateAndSanitizeCustomFields(
      db,
      'employee',
      body?.customFields,
      { enforceRequired: true }
    );
    if (customCheck.error) {
      return apiJson({ success: false, error: customCheck.error }, { status: 400 });
    }
    employee.customFields = customCheck.sanitized;
    const sectionsCheck = await validateAndSanitizeCustomSections(
      db,
      'employee',
      body?.customSections,
      { enforceRequired: true }
    );
    if (sectionsCheck.error) {
      return apiJson({ success: false, error: sectionsCheck.error }, { status: 400 });
    }
    employee.customSections = sectionsCheck.sanitized;
    const locationError = await validateEmployeeLocation(db, employee);
    if (locationError) {
      return apiJson({ success: false, error: locationError }, { status: 400 });
    }
    const validationError = await validateDepartmentAndDesignation(
      db,
      employee.department,
      employee.designation
    );
    if (validationError) {
      return apiJson({ success: false, error: validationError }, { status: 400 });
    }

    const managerError = await validateManagerEmployee(
      db,
      employee.empno,
      employee.employment?.managerEmpno
    );
    if (managerError) {
      return apiJson({ success: false, error: managerError }, { status: 400 });
    }

    const collection = db.collection('employees');
    const existingEmployee = await collection.findOne({ empno: employee.empno });
    if (existingEmployee) {
      return apiJson(
        { success: false, error: 'Employee number already exists' },
        { status: 400 }
      );
    }

    const duplicateIdentity = await findDuplicateIdentityDocument(collection, employee);
    if (duplicateIdentity) {
      return apiJson({ success: false, error: duplicateIdentity }, { status: 400 });
    }

    const result = await collection.insertOne(toEmployeeWriteDoc(employee));
    const response: PPEApiResponse<Employee> = {
      success: true,
      data: { ...employee, _id: result.insertedId.toString() },
      message: 'Employee created successfully',
    };

    return apiJson(response, { status: 201 });
  } catch (error) {
    console.error('Error creating employee:', error);
    return apiJson(
      { success: false, error: 'Failed to create employee' },
      { status: 500 }
    );
  }
}
