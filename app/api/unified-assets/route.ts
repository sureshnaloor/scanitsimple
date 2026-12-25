export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';
import { createAsset, findAssets, findAssetsPage, kindFilter } from '@/lib/unified-assets';
import { ASSETS_COLLECTION, type AssetKind } from '@/types/unified-asset';
import { rentalAssetFilter } from '@/lib/rental-identity';
import { validateRequiredFieldsForCreate } from '@/lib/form-field-rules-server';
import {
  validateAndSanitizeCustomFields,
  validateAndSanitizeCustomSections,
} from '@/lib/form-custom-elements-server';

function parseKind(value: string | null): AssetKind {
  if (value === 'mme' || value === 'fixed' || value === 'facility' || value === 'software' || value === 'portable' || value === 'transport') {
    return value;
  }
  return 'all';
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const kind = parseKind(searchParams.get('kind'));
    const search = String(searchParams.get('search') ?? '').trim();
    const rootCategory = String(searchParams.get('rootCategory') ?? '').trim();
    const categoryId = String(searchParams.get('categoryId') ?? '').trim();
    const isMme = searchParams.get('isMme');
    const isTool = searchParams.get('isTool');
    const ownership = searchParams.get('ownership');
    // Keep requests without pagination parameters compatible with existing consumers.
    const paginated = searchParams.has('limit') || searchParams.has('offset');
    const limit = Number(searchParams.get('limit') ?? 100);
    const offset = Number(searchParams.get('offset') ?? 0);
    if (paginated && (
      !Number.isSafeInteger(limit) || limit < 1 || limit > 100 ||
      !Number.isSafeInteger(offset) || offset < 0
    )) {
      return apiJson({ success: false, error: 'limit must be 1–100 and offset must be a non-negative integer' }, { status: 400 });
    }

    const clauses: Record<string, unknown>[] = [kindFilter(kind), rentalAssetFilter(ownership)];
    if (rootCategory) clauses.push({ rootCategory });
    if (categoryId) clauses.push({ categoryIds: categoryId });
    if (isMme === 'true') clauses.push({ isMme: true });
    if (isMme === 'false') clauses.push({ isMme: { $ne: true } });
    if (isTool === 'true') clauses.push({ $or: [{ isTool: true }, { acquiredvalue: { $lt: 500 } }] });
    if (isTool === 'false') clauses.push({ isTool: { $ne: true }, acquiredvalue: { $gte: 500 } });
    if (search) {
      clauses.push({
        $or: [
          { assetnumber: { $regex: search, $options: 'i' } },
          { assetdescription: { $regex: search, $options: 'i' } },
          { assetserialnumber: { $regex: search, $options: 'i' } },
        ],
      });
    }
    const filteredClauses = clauses.filter((clause) => Object.keys(clause).length > 0);
    const query: Record<string, unknown> = filteredClauses.length > 0 ? { $and: filteredClauses } : {};

    const { db } = await connectToDatabase();
    if (paginated) {
      const page = await findAssetsPage(db, query, offset, limit);
      return apiJson({ success: true, ...page });
    }
    const data = await findAssets(db, 'all', query);
    return apiJson({ success: true, data });
  } catch (error) {
    console.error('Error fetching unified assets:', error);
    return apiJson({ success: false, error: 'Failed to fetch assets' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const body = await request.json();
    const { db } = await connectToDatabase();
    const mandatoryFieldError = await validateRequiredFieldsForCreate(
      db,
      'asset',
      body && typeof body === 'object' ? body : {}
    );
    if (mandatoryFieldError) {
      return apiJson({ success: false, error: mandatoryFieldError }, { status: 400 });
    }
    const customCheck = await validateAndSanitizeCustomFields(
      db,
      'asset',
      body?.customFields,
      { enforceRequired: true }
    );
    if (customCheck.error) {
      return apiJson({ success: false, error: customCheck.error }, { status: 400 });
    }
    const sectionsCheck = await validateAndSanitizeCustomSections(
      db,
      'asset',
      body?.customSections,
      { enforceRequired: true }
    );
    if (sectionsCheck.error) {
      return apiJson({ success: false, error: sectionsCheck.error }, { status: 400 });
    }
    const result = await createAsset(
      db,
      {
        ...(body && typeof body === 'object' ? body : {}),
        customFields: customCheck.sanitized,
        customSections: sectionsCheck.sanitized,
      },
      { actorEmail: session.user.email, sourceCollection: ASSETS_COLLECTION }
    );
    if (result.error) return apiJson({ success: false, error: result.error }, { status: result.status });
    return apiJson({ success: true, data: result.data }, { status: 201 });
  } catch (error) {
    console.error('Error creating unified asset:', error);
    return apiJson({ success: false, error: 'Failed to create asset' }, { status: 500 });
  }
}
