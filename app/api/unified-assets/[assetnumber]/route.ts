export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../auth/[...nextauth]/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { apiGuestJson, apiJson } from '@/lib/api-response';
import { deleteAsset, findAsset, updateAsset } from '@/lib/unified-assets';
import { getAssetRecordState } from '@/lib/asset-records';
import { hasCurrentCalibration, hasCurrentCustody } from '@/lib/asset-operational-status';

export async function GET(
  _request: NextRequest,
  { params }: { params: { assetnumber: string } }
) {
  try {
    const { db } = await connectToDatabase();
    const asset = await findAsset(db, params.assetnumber);
    if (!asset) return apiGuestJson({ success: false, error: 'Asset not found' }, { status: 404 });
    // Lifecycle queries include legacy collections and distinguish history-only
    // assets. An embedded record alone may already be closed or expired.
    const [custody, calibration] = await Promise.all([
      getAssetRecordState(db, asset.assetnumber, 'custody'),
      asset.isMme ? getAssetRecordState(db, asset.assetnumber, 'calibration') : null,
    ]);
    return apiGuestJson({
      success: true,
      data: asset,
      operationalStatus: {
        hasCurrentCustody: hasCurrentCustody(custody.current),
        hasCurrentCalibration: hasCurrentCalibration(calibration?.current ?? null),
      },
    });
  } catch (error) {
    console.error('Error fetching unified asset:', error);
    return apiJson({ success: false, error: 'Failed to fetch asset' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { assetnumber: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const body = await request.json();
    const { db } = await connectToDatabase();
    const result = await updateAsset(db, params.assetnumber, body, { actorEmail: session.user.email });
    if (result.error) return apiJson({ success: false, error: result.error }, { status: result.status });
    return apiJson({ success: true, data: result.data });
  } catch (error) {
    console.error('Error updating unified asset:', error);
    return apiJson({ success: false, error: 'Failed to update asset' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { assetnumber: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const { db } = await connectToDatabase();
    const result = await deleteAsset(db, params.assetnumber);
    if (result.error) return apiJson({ success: false, error: result.error }, { status: result.status });
    return apiJson({ success: true });
  } catch (error) {
    console.error('Error deleting unified asset:', error);
    return apiJson({ success: false, error: 'Failed to delete asset' }, { status: 500 });
  }
}
