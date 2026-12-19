export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';
import { createCategory, deleteCategory, listCategories, updateCategory } from '@/lib/asset-categories';

export async function GET() {
  try {
    const { db } = await connectToDatabase();
    const { nodes, tree } = await listCategories(db);
    return apiJson({ success: true, data: nodes, tree });
  } catch (error) {
    console.error('Error fetching asset categories:', error);
    return apiJson({ success: false, error: 'Failed to fetch asset categories' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const body = await request.json();
    const { db } = await connectToDatabase();
    const result = await createCategory(db, body);
    if (result.error) return apiJson({ success: false, error: result.error }, { status: result.status });
    return apiJson({ success: true, data: result.data }, { status: 201 });
  } catch (error) {
    console.error('Error creating asset category:', error);
    return apiJson({ success: false, error: 'Failed to create asset category' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const body = await request.json();
    const { db } = await connectToDatabase();
    const result = await updateCategory(db, body);
    if (result.error) return apiJson({ success: false, error: result.error }, { status: result.status });
    return apiJson({ success: true, data: result.data });
  } catch (error) {
    console.error('Error updating asset category:', error);
    return apiJson({ success: false, error: 'Failed to update asset category' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const { db } = await connectToDatabase();
    const result = await deleteCategory(db, searchParams.get('id'));
    if (result.error) return apiJson({ success: false, error: result.error }, { status: result.status });
    return apiJson({ success: true });
  } catch (error) {
    console.error('Error deleting asset category:', error);
    return apiJson({ success: false, error: 'Failed to delete asset category' }, { status: 500 });
  }
}
