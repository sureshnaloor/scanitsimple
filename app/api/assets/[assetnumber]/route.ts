import { connectToDatabase } from '@/lib/mongodb';
import { apiGuestJson, apiJson } from '@/lib/api-response';
import { deleteAsset, findAsset, updateAsset } from '@/lib/unified-assets';

export async function GET(
  request: Request,
  { params }: { params: { assetnumber: string } }
) {
  try {
    const { db } = await connectToDatabase();
    const asset = await findAsset(db, params.assetnumber);
    if (!asset) {
      return apiGuestJson({ error: 'Asset not found' }, { status: 404 });
    }
    return apiGuestJson(asset);
  } catch (err) {
    console.error('Failed to fetch asset:', err);
    return apiJson({ error: 'Failed to fetch asset' }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: { assetnumber: string } }
) {
  try {
    const updateData = await request.json();
    const { db } = await connectToDatabase();
    const result = await updateAsset(db, params.assetnumber, { ...updateData, isMme: true }, { kind: 'mme' });
    if (result.error) {
      return apiJson({ error: result.error }, { status: result.status });
    }
    return apiJson(result.data);
  } catch (error) {
    console.error('Error in asset update:', error);
    return apiJson(
      {
        error: 'Failed to update asset',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { assetnumber: string } }
) {
  try {
    const { db } = await connectToDatabase();
    const result = await deleteAsset(db, params.assetnumber, 'mme');
    if (result.error) {
      return apiJson({ error: result.error }, { status: 404 });
    }
    return apiJson({ deletedCount: 1 });
  } catch (err) {
    console.error('Failed to delete asset:', err);
    return apiJson({ error: 'Failed to delete asset' }, { status: 500 });
  }
}
