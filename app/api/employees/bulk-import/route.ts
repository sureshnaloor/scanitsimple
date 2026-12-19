export const dynamic = 'force-dynamic';

import { getServerSession } from 'next-auth/next';
import { authOptions } from '../../auth/[...nextauth]/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';
import { normalizeText } from '@/lib/employee-schema';
import {
  buildEmployeeDocument,
  findDuplicateIdentityDocument,
  loadEmployeeLocationOptions,
  toEmployeeWriteDoc,
  validateEmployeeLocation,
} from '@/lib/employee-repository';

type BulkEmployeeRow = Record<string, unknown> & {
  empno?: string;
  empname?: string;
  sourceRow?: number;
};

function validateRows(rows: BulkEmployeeRow[]) {
  const errors: string[] = [];
  const normalizedRows: BulkEmployeeRow[] = [];
  const seenEmpnoInFile = new Set<string>();
  const seenIdentityInFile = new Set<string>();

  rows.forEach((row, index) => {
    const rowNo = Number(row.sourceRow ?? index + 2);
    const empno = normalizeText(row.empno);
    const empname = normalizeText(row.empname);

    if (!empno) {
      errors.push(`Row ${rowNo}: Employee Number is required.`);
      return;
    }
    if (!empname) {
      errors.push(`Row ${rowNo}: Employee Name is required.`);
      return;
    }
    if (seenEmpnoInFile.has(empno)) {
      errors.push(`Row ${rowNo}: Duplicate Employee Number "${empno}" found in uploaded file.`);
      return;
    }
    seenEmpnoInFile.add(empno);

    const identityNumber = normalizeText(row.identityNumber).toLowerCase();
    if (identityNumber) {
      if (seenIdentityInFile.has(identityNumber)) {
        errors.push(`Row ${rowNo}: Duplicate identity number "${row.identityNumber}" found in uploaded file.`);
        return;
      }
      seenIdentityInFile.add(identityNumber);
    }

    normalizedRows.push({ ...row, empno, empname, sourceRow: rowNo });
  });

  return { errors, normalizedRows };
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized: sign in before using this feature' }, { status: 401 });
    }
    const createdBy = session.user.email;

    const body = await request.json();
    const action = body?.action;
    const rows = Array.isArray(body?.rows) ? body.rows : [];

    if (!['validate', 'insert'].includes(action)) {
      return apiJson(
        { success: false, error: 'Invalid action. Use "validate" or "insert".' },
        { status: 400 }
      );
    }

    if (!rows.length) {
      return apiJson(
        { success: false, error: 'No rows received for processing.' },
        { status: 400 }
      );
    }

    const { errors, normalizedRows } = validateRows(rows);
    if (errors.length > 0) {
      return apiJson({ success: false, error: 'Validation failed.', errors }, { status: 400 });
    }

    const { db } = await connectToDatabase();
    const collection = db.collection('employees');
    const departmentsCollection = db.collection('departments');
    const designationsCollection = db.collection('designations');

    const [departmentDocs, designationDocs] = await Promise.all([
      departmentsCollection.find({}, { projection: { name: 1 } }).toArray(),
      designationsCollection.find({}, { projection: { name: 1 } }).toArray(),
    ]);
    const validDepartments = new Set(departmentDocs.map((item) => String(item.name)));
    const validDesignations = new Set(designationDocs.map((item) => String(item.name)));
    const locationOptions = await loadEmployeeLocationOptions(db);

    const invalidLookupErrors: string[] = [];
    const builtEmployees = [];
    for (const row of normalizedRows) {
      const department = normalizeText(row.department);
      const designation = normalizeText(row.designation);
      if (department && !validDepartments.has(department)) {
        invalidLookupErrors.push(
          `Row ${row.sourceRow}: Department "${department}" does not exist in master list.`
        );
      }
      if (designation && !validDesignations.has(designation)) {
        invalidLookupErrors.push(
          `Row ${row.sourceRow}: Designation "${designation}" does not exist in master list.`
        );
      }

      const { employee, error } = buildEmployeeDocument(row, { createdBy });
      if (error || !employee) {
        invalidLookupErrors.push(`Row ${row.sourceRow}: ${error || 'Invalid employee row.'}`);
        continue;
      }
      const locationError = await validateEmployeeLocation(db, employee, undefined, locationOptions);
      if (locationError) {
        invalidLookupErrors.push(`Row ${row.sourceRow}: ${locationError}`);
        continue;
      }
      builtEmployees.push({ row, employee });
    }

    if (invalidLookupErrors.length > 0) {
      return apiJson(
        { success: false, error: 'Validation failed.', errors: invalidLookupErrors },
        { status: 400 }
      );
    }

    const empnos = builtEmployees.map(({ employee }) => employee.empno);
    const existingEmployees = await collection
      .find({ empno: { $in: empnos } }, { projection: { empno: 1 } })
      .toArray();
    const existingEmpnoSet = new Set(existingEmployees.map((emp) => String(emp.empno)));
    const newEmployees = builtEmployees.filter(({ employee }) => !existingEmpnoSet.has(employee.empno));
    const skippedExisting = builtEmployees.filter(({ employee }) => existingEmpnoSet.has(employee.empno));

    if (action === 'validate') {
      return apiJson({
        success: true,
        data: {
          totalUploaded: builtEmployees.length,
          validForInsert: newEmployees.length,
          skippedExisting: skippedExisting.map(({ employee, row }) => ({
            empno: employee.empno,
            sourceRow: row.sourceRow,
          })),
          rowsToInsert: newEmployees.map(({ row }) => row),
        },
        message:
          newEmployees.length > 0
            ? 'Validation successful. New employee rows are ready for insertion.'
            : 'Validation successful. No new employee rows to insert.',
      });
    }

    if (newEmployees.length === 0) {
      return apiJson(
        {
          success: false,
          error: 'No new employees to insert. All uploaded employee numbers already exist.',
          data: {
            skippedExisting: skippedExisting.map(({ employee, row }) => ({
              empno: employee.empno,
              sourceRow: row.sourceRow,
            })),
          },
        },
        { status: 400 }
      );
    }

    for (const { employee, row } of newEmployees) {
      const duplicateIdentity = await findDuplicateIdentityDocument(collection, employee);
      if (duplicateIdentity) {
        return apiJson(
          {
            success: false,
            error: `Row ${row.sourceRow}: ${duplicateIdentity}`,
          },
          { status: 400 }
        );
      }
    }

    const result = await collection.insertMany(newEmployees.map(({ employee }) => toEmployeeWriteDoc(employee)));

    return apiJson({
      success: true,
      data: {
        insertedCount: result.insertedCount,
        skippedExistingCount: skippedExisting.length,
        skippedExisting: skippedExisting.map(({ employee, row }) => ({
          empno: employee.empno,
          sourceRow: row.sourceRow,
        })),
      },
      message: `Inserted ${result.insertedCount} employee(s) successfully.`,
    });
  } catch (error: unknown) {
    console.error('Error in employee bulk import:', error);
    return apiJson(
      {
        success: false,
        error: 'Failed to process bulk employee import.',
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
