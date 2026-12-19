import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';
import { MAX_LABELS } from '@/app/components/qr-print/qr-print-utils';

export const dynamic = 'force-dynamic';

const REGISTER_COLLECTIONS = {
  asset: 'assets',
  mme: 'assets',
} as const;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const entityType = searchParams.get('entityType') as keyof typeof REGISTER_COLLECTIONS | null;
    const startId = searchParams.get('startId')?.trim() || '';
    const endId = searchParams.get('endId')?.trim() || '';

    if (!entityType || !(entityType in REGISTER_COLLECTIONS)) {
      return apiJson({ error: 'Ranges are available only for Assets and MME.' }, { status: 400 });
    }
    if (!startId || !endId) {
      return apiJson({ error: 'Both start and end IDs are required.' }, { status: 400 });
    }

    const { db } = await connectToDatabase();
    const records = await db.collection(REGISTER_COLLECTIONS[entityType])
      .find({
        assetnumber: { $gte: startId, $lte: endId },
        ...(entityType === 'mme' ? { isMme: true } : { isMme: { $ne: true } }),
      })
      .sort({ assetnumber: 1 })
      .project({ assetnumber: 1, _id: 0 })
      .limit(MAX_LABELS + 1)
      .toArray();

    const ids = records
      .map((record) => String(record.assetnumber || '').trim())
      .filter(Boolean);
    const truncated = ids.length > MAX_LABELS;

    return apiJson({ ids: ids.slice(0, MAX_LABELS), truncated });
  } catch (error) {
    console.error('Failed to resolve QR label range:', error);
    return apiJson({ error: 'Failed to validate the selected register range.' }, { status: 500 });
  }
}
