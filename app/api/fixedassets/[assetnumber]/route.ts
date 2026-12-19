import { connectToDatabase } from '@/lib/mongodb';
import { apiGuestJson, apiJson } from '@/lib/api-response';
import { findAsset, updateAsset } from '@/lib/unified-assets';

const FIXED_ASSET_MANUFACTURERS = 'FIXED_ASSET_MANUFACTURERS';

export async function GET(
  request: Request,
  { params }: { params: { assetnumber: string } }
) {
  try {
    const { db } = await connectToDatabase();
    const asset = await findAsset(db, params.assetnumber);
    if (!asset) {
      return apiGuestJson({ error: 'Fixed asset not found' }, { status: 404 });
    }
    return apiGuestJson(asset);
  } catch (error) {
    console.error('Failed to fetch fixed asset:', error);
    return apiJson({ error: 'Failed to fetch fixed asset' }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: { assetnumber: string } }
) {
  try {
    const { assetnumber } = params;
    const updateData = await request.json();
    const { db } = await connectToDatabase();
    const existingAsset = await findAsset(db, assetnumber, 'fixed');
    if (!existingAsset) {
      return apiJson({ error: `Fixed asset ${assetnumber} not found` }, { status: 404 });
    }

    if (Object.prototype.hasOwnProperty.call(updateData, 'assetmanufacturer')) {
      const next = String(updateData.assetmanufacturer ?? '').trim();
      const prev = String(existingAsset.assetmanufacturer ?? '').trim();
      if (next !== prev && next !== '') {
        const found = await db.collection(FIXED_ASSET_MANUFACTURERS).findOne({ name: next });
        if (!found) {
          return apiJson(
            {
              error:
                'Invalid manufacturer. Choose a value from the master list (Fixed Asset → Manufacturer), or add it there first.',
            },
            { status: 400 }
          );
        }
      }
    }

    const result = await updateAsset(db, assetnumber, updateData, { kind: 'fixed' });
    if (result.error) {
      return apiJson({ error: result.error }, { status: result.status });
    }
    return apiJson(result.data);
  } catch (error) {
    console.error('Error in fixed asset update:', error);
    return apiJson(
      {
        error: 'Failed to update fixed asset',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
