export const dynamic = 'force-dynamic';

import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';
import { findAssets } from '@/lib/unified-assets';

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
    const fixedAssets = await findAssets(db, 'fixed', query);
    return apiJson(fixedAssets);
  } catch (error) {
    console.error('Failed to fetch fixed assets:', error);
    return apiJson({ error: 'Failed to fetch fixed assets' }, { status: 500 });
  }
}
