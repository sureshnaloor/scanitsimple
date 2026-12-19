import { connectToDatabase } from '@/lib/mongodb';
import { apiGuestJson, apiJson } from '@/lib/api-response';
import { getAccessContext } from '@/lib/access-control';
import { AssetRecordError, getAssetRecordState, saveAssetRecord } from '@/lib/asset-records';
import type { Session } from 'next-auth';

export const dynamic = 'force-dynamic';
type Context = { params: { assetnumber: string } };

export async function GET(_request: Request, { params }: Context) {
  try {
    const { db } = await connectToDatabase();
    const { current, history } = await getAssetRecordState(db, params.assetnumber, 'calibration');
    return apiGuestJson(current ? [current, ...history] : history);
  } catch (error) {
    console.error('Failed to fetch calibrations:', error);
    return apiJson({ error: 'Failed to fetch calibrations' }, { status: 500 });
  }
}

async function mutate(request: Request, { params }: Context, method: 'POST' | 'PUT' | 'DELETE') {
  try {
    const access = await getAccessContext();
    if (!access.isSignedIn) return apiJson({ error: 'Sign in to edit calibration details' }, { status: 401 });
    const text = await request.text();
    let input: unknown = {};
    try {
      input = text.trim() ? JSON.parse(text) : {};
    } catch {
      return apiJson({ error: 'Request body must be valid JSON' }, { status: 400 });
    }
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return apiJson({ error: 'Request body must be an object' }, { status: 400 });
    }
    const url = new URL(request.url);
    const body = input as Record<string, unknown>;
    body._id ??= url.searchParams.get('id') || url.searchParams.get('_id');
    const { db, client } = await connectToDatabase();
    const saved = await saveAssetRecord(db, client, params.assetnumber, 'calibration', {
      method,
      input: body,
      expectedVersion: request.headers.get('if-match') || url.searchParams.get('_version'),
      idempotencyKey: request.headers.get('idempotency-key'),
      actor: (access.session as Session | null)?.user?.email || '',
    });
    return apiJson(saved);
  } catch (error) {
    if (error instanceof AssetRecordError) return apiJson({ error: error.message }, { status: error.status });
    console.error('Failed to save calibration:', error);
    return apiJson({ error: 'Failed to save calibration' }, { status: 500 });
  }
}

export async function POST(request: Request, context: Context) { return mutate(request, context, 'POST'); }
export async function PUT(request: Request, context: Context) { return mutate(request, context, 'PUT'); }
export async function DELETE(request: Request, context: Context) { return mutate(request, context, 'DELETE'); }
