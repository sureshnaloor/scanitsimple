export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../auth/[...nextauth]/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { PPEApiResponse } from '@/types/ppe';
import { apiJson } from '@/lib/api-response';
import { serializeEmployee } from '@/lib/employee-schema';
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
import type { Employee } from '@/types/employee';

export async function GET(
  request: NextRequest,
  { params }: { params: { empno: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized: sign in before using this feature' }, { status: 401 });
    }

    const { db } = await connectToDatabase();
    const employee = serializeEmployee(
      (await db.collection('employees').findOne({ empno: params.empno })) as Record<string, unknown> | null
    );

    if (!employee) {
      return apiJson({ success: false, error: 'Employee not found' }, { status: 404 });
    }

    const response: PPEApiResponse<Employee> = {
      success: true,
      data: employee,
    };

    return apiJson(response);
  } catch (error) {
    console.error('Error fetching employee:', error);
    return apiJson({ success: false, error: 'Failed to fetch employee' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { empno: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized: sign in before using this feature' }, { status: 401 });
    }

    const body = await request.json();
    const { db } = await connectToDatabase();
    const collection = db.collection('employees');
    const existingEmployee = await collection.findOne({ empno: params.empno });
    if (!existingEmployee) {
      return apiJson({ success: false, error: 'Employee not found' }, { status: 404 });
    }

    const { employee, error } = buildEmployeeDocument(
      { ...body, empno: params.empno },
      { createdBy: session.user.email, existing: existingEmployee as Record<string, unknown> }
    );
    if (error || !employee) {
      return apiJson({ success: false, error: error || 'Invalid employee payload' }, { status: 400 });
    }

    if (body?.customFields !== undefined) {
      const customCheck = await validateAndSanitizeCustomFields(
        db,
        'employee',
        body.customFields,
        { enforceRequired: false }
      );
      if (customCheck.error) {
        return apiJson({ success: false, error: customCheck.error }, { status: 400 });
      }
      employee.customFields = customCheck.sanitized;
    }
    if (body?.customSections !== undefined) {
      const sectionsCheck = await validateAndSanitizeCustomSections(
        db,
        'employee',
        body.customSections,
        { enforceRequired: false }
      );
      if (sectionsCheck.error) {
        return apiJson({ success: false, error: sectionsCheck.error }, { status: 400 });
      }
      employee.customSections = sectionsCheck.sanitized;
    }

    const locationError = await validateEmployeeLocation(
      db, employee, existingEmployee as Record<string, unknown>
    );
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

    const duplicateIdentity = await findDuplicateIdentityDocument(
      collection,
      employee,
      params.empno
    );
    if (duplicateIdentity) {
      return apiJson({ success: false, error: duplicateIdentity }, { status: 400 });
    }

    const writeDoc = toEmployeeWriteDoc(employee);
    // Preserve legacy/extension employment fields not represented by the form.
    writeDoc.employment = {
      ...(existingEmployee.employment && typeof existingEmployee.employment === 'object'
        ? existingEmployee.employment : {}),
      ...writeDoc.employment!,
    };
    await collection.updateOne({ empno: params.empno }, { $set: writeDoc });
    const updatedEmployee = serializeEmployee(
      (await collection.findOne({ empno: params.empno })) as Record<string, unknown> | null
    );

    const response: PPEApiResponse<Employee> = {
      success: true,
      data: updatedEmployee!,
      message: 'Employee updated successfully',
    };

    return apiJson(response);
  } catch (error) {
    console.error('Error updating employee:', error);
    return apiJson({ success: false, error: 'Failed to update employee' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { empno: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized: sign in before using this feature' }, { status: 401 });
    }

    const { db } = await connectToDatabase();
    const collection = db.collection('employees');
    const existingEmployee = await collection.findOne({ empno: params.empno });
    if (!existingEmployee) {
      return apiJson({ success: false, error: 'Employee not found' }, { status: 404 });
    }

    await collection.updateOne(
      { empno: params.empno },
      {
        $set: {
          active: 'N',
          'employment.status': 'inactive',
          updatedAt: new Date(),
          updatedBy: session.user.email,
        },
      }
    );

    const response: PPEApiResponse<null> = {
      success: true,
      data: null,
      message: 'Employee deactivated successfully',
    };

    return apiJson(response);
  } catch (error) {
    console.error('Error deactivating employee:', error);
    return apiJson({ success: false, error: 'Failed to deactivate employee' }, { status: 500 });
  }
}
