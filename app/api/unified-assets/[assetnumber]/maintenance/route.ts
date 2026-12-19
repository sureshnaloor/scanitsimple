export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { ObjectId } from 'mongodb';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../auth/[...nextauth]/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { apiGuestJson, apiJson } from '@/lib/api-response';
import { findAsset, normalizeMaintenance, normalizeText, parseOptionalDate, serializeMaintenance } from '@/lib/unified-assets';
import { ASSETS_COLLECTION } from '@/types/unified-asset';

const KINDS = new Set(['preventive', 'breakdown', 'oncall', 'modification']);

export async function GET(
  _request: NextRequest,
  { params }: { params: { assetnumber: string } }
) {
  try {
    const { db } = await connectToDatabase();
    const asset = await findAsset(db, params.assetnumber);
    if (!asset) return apiGuestJson({ success: false, error: 'Asset not found' }, { status: 404 });
    const records = [...(asset.maintenanceRecords ?? [])].sort((a, b) => {
      const left = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const right = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return right - left;
    });
    return apiGuestJson({ success: true, data: records });
  } catch (error) {
    console.error('Error fetching asset maintenance:', error);
    return apiJson({ success: false, error: 'Failed to fetch maintenance records' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { assetnumber: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const body = await request.json();
    const kind = normalizeText(body.kind).toLowerCase();
    if (!KINDS.has(kind)) {
      return apiJson({ success: false, error: 'Maintenance kind must be preventive, breakdown, oncall, or modification.' }, { status: 400 });
    }
    const { db } = await connectToDatabase();
    const existing = await db.collection(ASSETS_COLLECTION).findOne({ assetnumber: params.assetnumber });
    if (!existing) return apiJson({ success: false, error: 'Asset not found' }, { status: 404 });

    const record = serializeMaintenance({
      id: new ObjectId().toString(),
      assetnumber: params.assetnumber,
      kind,
      maintenanceTypeName: normalizeText(body.maintenanceTypeName || body.name),
      scheduledDate: parseOptionalDate(body.scheduledDate),
      actualDate: parseOptionalDate(body.actualDate),
      remarks: normalizeText(body.remarks),
      recordType: normalizeText(body.recordType),
      entryKind: normalizeText(body.entryKind),
      category: normalizeText(body.category),
      description: normalizeText(body.description),
      workDate: parseOptionalDate(body.workDate),
      createdAt: new Date(),
      createdBy: session.user.email,
    });
    const maintenanceRecords = [...normalizeMaintenance(existing.maintenanceRecords), record];
    await db.collection(ASSETS_COLLECTION).updateOne(
      { _id: existing._id },
      { $set: { maintenanceRecords, updatedAt: new Date(), updatedBy: session.user.email } }
    );
    return apiJson({ success: true, data: record }, { status: 201 });
  } catch (error) {
    console.error('Error creating asset maintenance:', error);
    return apiJson({ success: false, error: 'Failed to create maintenance record' }, { status: 500 });
  }
}
