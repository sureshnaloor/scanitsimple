export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import * as XLSX from 'xlsx';
import { authOptions } from '../../auth/[...nextauth]/auth';
import { apiJson } from '@/lib/api-response';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized: sign in before using this feature' }, { status: 401 });
    }

    const workbook = XLSX.utils.book_new();
    const headers = [
      'Employee Number',
      'Employee Name',
      'Arabic Name',
      'Identity Type',
      'Identity Number',
      'Identity Country',
      'Identity Issue Date',
      'Identity Expiry Date',
      'Passport Number',
      'Passport Country',
      'Passport Expiry Date',
      'Date of Birth',
      'Gender',
      'Nationality',
      'Marital Status',
      'Blood Group',
      'Department',
      'Designation',
      'Grade',
      'Trade',
      'Position',
      'Manager Employee Number',
      'Location Type',
      'Location',
      'Cost Center',
      'Employment Type',
      'Vendor',
      'Join Date',
      'Email',
      'Phone',
      'Personal Email',
      'Emergency Contact Name',
      'Emergency Contact Relation',
      'Emergency Contact Phone',
      'GOSI Number',
      'Iqama Profession',
      'Active',
    ];

    const sampleRow = [
      '10001',
      'John Doe',
      '',
      'iqama',
      '2123456789',
      'SA',
      '2024-01-01',
      '2027-01-01',
      'N1234567',
      'IN',
      '2030-01-01',
      '1990-05-15',
      'M',
      'Indian',
      '',
      'O+',
      'Operations',
      'Supervisor',
      '',
      '',
      '',
      '',
      'warehouse',
      'Jubail',
      '',
      'own',
      '',
      '2024-01-01',
      'john.doe@example.com',
      '+966500000000',
      '',
      '',
      '',
      '',
      '',
      '',
      'Y',
    ];

    const worksheet = XLSX.utils.aoa_to_sheet([headers, sampleRow]);
    worksheet['!cols'] = headers.map(() => ({ wch: 22 }));
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Employees');

    const excelBuffer = XLSX.write(workbook, {
      type: 'buffer',
      bookType: 'xlsx',
    });

    return new NextResponse(excelBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="employee_bulk_insert_template.xlsx"',
        'Content-Length': excelBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error('Error generating employee template:', error);
    return apiJson(
      { success: false, error: 'Failed to generate employee template' },
      { status: 500 }
    );
  }
}
