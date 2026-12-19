export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../../auth/[...nextauth]/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';
import { normalizeMaintenance } from '@/lib/unified-assets';
import { ASSETS_COLLECTION } from '@/types/unified-asset';

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { assetnumber: string; recordId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const { db } = await connectToDatabase();
    const existing = await db.collection(ASSETS_COLLECTION).findOne({ assetnumber: params.assetnumber });
    if (!existing) {
      return apiJson({ success: false, error: 'Asset not found' }, { status: 404 });
    }
    const current = normalizeMaintenance(existing.maintenanceRecords);
    const maintenanceRecords = current.filter((record) => record.id !== params.recordId);
    if (maintenanceRecords.length === current.length) {
      return apiJson({ success: false, error: 'Maintenance record not found' }, { status: 404 });
    }
    await db.collection(ASSETS_COLLECTION).updateOne(
      { _id: existing._id },
      { $set: { maintenanceRecords, updatedAt: new Date(), updatedBy: session.user.email } }
    );
    return apiJson({ success: true });
  } catch (error) {
    console.error('Error deleting asset maintenance:', error);
    return apiJson({ success: false, error: 'Failed to delete maintenance record' }, { status: 500 });
  }
}
