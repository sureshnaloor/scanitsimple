export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../auth/[...nextauth]/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';
import { normalizeIssuedItems, serializeEmployee } from '@/lib/employee-schema';
import type { EmployeeIssuedItem } from '@/types/employee';

export async function GET(
  _request: NextRequest,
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

    return apiJson({ success: true, data: employee.issuedItems ?? [] });
  } catch (error) {
    console.error('Error fetching issued items:', error);
    return apiJson({ success: false, error: 'Failed to fetch issued items' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { empno: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized: sign in before using this feature' }, { status: 401 });
    }

    const body = await request.json();
    const [item] = normalizeIssuedItems([{ ...body, id: body.id || undefined }]);
    if (!item) {
      return apiJson(
        { success: false, error: 'Item kind, name, and start date are required' },
        { status: 400 }
      );
    }

    const { db } = await connectToDatabase();
    const collection = db.collection('employees');
    const existing = await collection.findOne({ empno: params.empno });
    if (!existing) {
      return apiJson({ success: false, error: 'Employee not found' }, { status: 404 });
    }

    const issuedItems = [...normalizeIssuedItems(existing.issuedItems), item];
    await collection.updateOne(
      { empno: params.empno },
      {
        $set: {
          issuedItems,
          updatedAt: new Date(),
          updatedBy: session.user.email,
        },
      }
    );

    return apiJson({ success: true, data: item }, { status: 201 });
  } catch (error) {
    console.error('Error adding issued item:', error);
    return apiJson({ success: false, error: 'Failed to add issued item' }, { status: 500 });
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
    const itemId = String(body.id ?? '').trim();
    if (!itemId) {
      return apiJson({ success: false, error: 'Issued item id is required' }, { status: 400 });
    }

    const { db } = await connectToDatabase();
    const collection = db.collection('employees');
    const existing = await collection.findOne({ empno: params.empno });
    if (!existing) {
      return apiJson({ success: false, error: 'Employee not found' }, { status: 404 });
    }

    const currentItems = normalizeIssuedItems(existing.issuedItems);
    const index = currentItems.findIndex((item) => item.id === itemId);
    if (index < 0) {
      return apiJson({ success: false, error: 'Issued item not found' }, { status: 404 });
    }

    const [updated] = normalizeIssuedItems([{ ...currentItems[index], ...body, id: itemId }]);
    if (!updated) {
      return apiJson(
        { success: false, error: 'Item kind, name, and start date are required' },
        { status: 400 }
      );
    }

    const issuedItems: EmployeeIssuedItem[] = currentItems.map((item, itemIndex) =>
      itemIndex === index ? updated : item
    );
    await collection.updateOne(
      { empno: params.empno },
      {
        $set: {
          issuedItems,
          updatedAt: new Date(),
          updatedBy: session.user.email,
        },
      }
    );

    return apiJson({ success: true, data: updated });
  } catch (error) {
    console.error('Error updating issued item:', error);
    return apiJson({ success: false, error: 'Failed to update issued item' }, { status: 500 });
  }
}
