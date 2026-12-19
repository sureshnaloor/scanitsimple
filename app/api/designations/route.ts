export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';
import { createOrgNode, deleteOrgNode, listOrgNodes, updateOrgNode } from '@/lib/org-master';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized: sign in before using this feature' }, { status: 401 });
    }

    const { db } = await connectToDatabase();
    const { nodes, tree } = await listOrgNodes(db, 'designations');
    return apiJson({ success: true, data: nodes, tree });
  } catch (error) {
    console.error('Error fetching designations:', error);
    return apiJson({ success: false, error: 'Failed to fetch designations' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized: sign in before using this feature' }, { status: 401 });
    }

    const body = await request.json();
    const { db } = await connectToDatabase();
    const result = await createOrgNode(db, 'designations', body, session.user.email);
    if (result.error) {
      return apiJson({ success: false, error: result.error }, { status: result.status });
    }

    return apiJson(
      { success: true, data: result.data, message: 'Designation created successfully' },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating designation:', error);
    return apiJson({ success: false, error: 'Failed to create designation' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized: sign in before using this feature' }, { status: 401 });
    }

    const body = await request.json();
    const { db } = await connectToDatabase();
    const result = await updateOrgNode(db, 'designations', body, session.user.email);
    if (result.error) {
      return apiJson({ success: false, error: result.error }, { status: result.status });
    }

    return apiJson({ success: true, data: result.data, message: 'Designation updated successfully' });
  } catch (error) {
    console.error('Error updating designation:', error);
    return apiJson({ success: false, error: 'Failed to update designation' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized: sign in before using this feature' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const { db } = await connectToDatabase();
    const result = await deleteOrgNode(db, 'designations', searchParams.get('id'));
    if (result.error) {
      return apiJson({ success: false, error: result.error }, { status: result.status });
    }

    return apiJson({ success: true, message: 'Designation deleted successfully' });
  } catch (error) {
    console.error('Error deleting designation:', error);
    return apiJson({ success: false, error: 'Failed to delete designation' }, { status: 500 });
  }
}
