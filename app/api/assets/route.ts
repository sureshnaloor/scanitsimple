export const dynamic = 'force-dynamic';

import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';
import { createAsset, findAssets } from '@/lib/unified-assets';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const assetNumber = searchParams.get('assetNumber');
    const assetName = searchParams.get('assetName');

    if (!assetNumber?.trim() && !assetName?.trim()) {
      return apiJson([]);
    }

    const query: Record<string, unknown> = {};
    if (assetNumber?.trim()) {
      query.assetnumber = { $regex: assetNumber, $options: 'i' };
    }
    if (assetName?.trim()) {
      query.assetdescription = { $regex: assetName, $options: 'i' };
    }

    const { db } = await connectToDatabase();
    const assets = await findAssets(db, 'mme', query);
    return apiJson(assets);
  } catch (err) {
    console.error('Failed to fetch equipments:', err);
    return apiJson({ error: 'Failed to fetch equipments' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { db } = await connectToDatabase();
    const result = await createAsset(db, { ...body, isMme: true }, { sourceCollection: 'equipmentandtools', kind: 'mme' });
    if (result.error) {
      return apiJson({ error: result.error }, { status: result.status });
    }
    return apiJson(result.data, { status: 201 });
  } catch (err) {
    console.error('Failed to create asset:', err);
    return apiJson({ error: 'Failed to create asset' }, { status: 500 });
  }
}
