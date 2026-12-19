import { apiJson } from '@/lib/api-response';
import { PUT as updateCurrentCustody } from '../route';

export async function PUT(
  request: Request,
  { params }: { params: { assetnumber: string; id: string } }
) {
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return apiJson({ error: 'Request body must be an object' }, { status: 400 });
    }
    // The legacy ID route must enforce the same validation and immutable history
    // rules as the current-record editor; never update the history collection directly.
    const forwarded = new Request(request.url, {
      method: 'PUT',
      headers: request.headers,
      body: JSON.stringify({ ...body, _id: params.id }),
    });
    return updateCurrentCustody(forwarded, { params: { assetnumber: params.assetnumber } });
  } catch {
    return apiJson({ error: 'Request body must be valid JSON' }, { status: 400 });
  }
}