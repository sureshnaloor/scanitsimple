export const dynamic = 'force-dynamic';

import { connectToDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { apiJson } from '@/lib/api-response';
import { ASSETS_COLLECTION } from '@/types/unified-asset';
import { serializeAsset } from '@/lib/unified-assets';
import { assetToTool, toolAssetFilter } from '@/lib/asset-tools';
import { validateRequiredFieldsForCreate } from '@/lib/form-field-rules-server';
import {
  validateAndSanitizeCustomFields,
  validateAndSanitizeCustomSections,
} from '@/lib/form-custom-elements-server';

// Function to generate 10-digit asset number from ObjectId
function generateAssetNumber(objectId: string): string {
  // Remove the ObjectId prefix and take first 10 digits
  const hexString = objectId.replace(/^[0-9a-f]{8}/, ''); // Remove first 8 chars
  const digits = hexString.replace(/[^0-9]/g, ''); // Keep only digits
  
  // If we don't have enough digits, pad with zeros or use the original ObjectId
  if (digits.length >= 10) {
    return digits.substring(0, 10);
  } else {
    // Use the ObjectId string and extract digits, pad if needed
    const allDigits = objectId.replace(/[^0-9]/g, '');
    return allDigits.padEnd(10, '0').substring(0, 10);
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const assetNumber = searchParams.get('assetNumber');
    const toolDescription = searchParams.get('toolDescription');
    const search = searchParams.get('search')?.trim() || '';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '100', 10) || 100));
    const usePagination = searchParams.has('page') || searchParams.has('limit');

    const { db } = await connectToDatabase();
    
    // Build query based on provided parameters
    const query: any = {};
    if (assetNumber?.trim()) {
      query.assetnumber = { $regex: assetNumber, $options: 'i' };
    }
    if (toolDescription?.trim()) {
      query.toolDescription = { $regex: toolDescription, $options: 'i' };
    }

    const assetQuery: Record<string, unknown> = { ...toolAssetFilter() };
    if (assetNumber?.trim()) {
      assetQuery.assetnumber = { $regex: assetNumber, $options: 'i' };
    }
    if (toolDescription?.trim()) {
      assetQuery.assetdescription = { $regex: toolDescription, $options: 'i' };
    }

    if (search) {
      const expression = escapeRegExp(search);
      const matcher = (field: string) => ({ [field]: { $regex: expression, $options: 'i' } });
      query.$or = [
        'assetnumber', 'toolDescription', 'serialNumber', 'manufacturer', 'modelNumber',
        'toolLocation', 'toolStatus', 'toolCategory', 'toolSubcategory',
      ].map(matcher);
      assetQuery.$and = [{
        $or: [
          'assetnumber', 'assetdescription', 'assetserialnumber', 'assetmanufacturer', 'assetmodel',
          'location', 'assetstatus', 'assetcategory', 'assetsubcategory',
        ].map(matcher),
      }];
    }

    const [assetTools, legacyTools] = await Promise.all([
      db.collection(ASSETS_COLLECTION).find(assetQuery).sort({ createdAt: -1 }).toArray(),
      db.collection('tools').find(query).sort({ createdAt: -1 }).toArray(),
    ]);

    const mapped = assetTools
      .map((doc) => serializeAsset(doc as Record<string, unknown>))
      .filter((asset): asset is NonNullable<typeof asset> => asset !== null)
      .map((asset) => assetToTool(asset));
    const seen = new Set(mapped.map((tool) => tool.assetnumber));
    const extras = legacyTools.filter((tool) => !seen.has(String(tool.assetnumber ?? '')));
    const records = [...mapped, ...extras];

    if (!usePagination) return apiJson(records);

    const skip = (page - 1) * limit;
    const total = records.length;
    return apiJson({
      records: records.slice(skip, skip + limit),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    console.error('Failed to fetch tools:', err);
    return apiJson(
      { error: 'Failed to fetch tools' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { db } = await connectToDatabase();

    const mandatoryFieldError = await validateRequiredFieldsForCreate(
      db,
      'tool',
      body && typeof body === 'object' ? body : {}
    );
    if (mandatoryFieldError) {
      return apiJson({ error: mandatoryFieldError }, { status: 400 });
    }
    const customCheck = await validateAndSanitizeCustomFields(
      db,
      'tool',
      body?.customFields,
      { enforceRequired: true }
    );
    if (customCheck.error) {
      return apiJson({ error: customCheck.error }, { status: 400 });
    }
    body.customFields = customCheck.sanitized;
    const sectionsCheck = await validateAndSanitizeCustomSections(
      db,
      'tool',
      body?.customSections,
      { enforceRequired: true }
    );
    if (sectionsCheck.error) {
      return apiJson({ error: sectionsCheck.error }, { status: 400 });
    }
    body.customSections = sectionsCheck.sanitized;
    
    // Generate a new ObjectId for the tool
    const objectId = new ObjectId();
    const assetNumber = generateAssetNumber(objectId.toString());
    
    // Check if assetnumber already exists (very unlikely but good practice)
    const existingTool = await db.collection('tools').findOne({ assetnumber: assetNumber });
    if (existingTool) {
      // If exists, generate a new one by appending a suffix
      const newAssetNumber = assetNumber + Math.floor(Math.random() * 100).toString().padStart(2, '0');
      body.assetnumber = newAssetNumber;
    } else {
      body.assetnumber = assetNumber;
    }
    
    // Add metadata
    body._id = objectId;
    body.createdAt = new Date();
    body.updatedAt = new Date();
    
    const result = await db.collection('tools').insertOne(body);
    return apiJson({ ...result, assetnumber: body.assetnumber }, { status: 201 });
  } catch (err) {
    console.error('Failed to create tool:', err);
    return apiJson(
      { error: 'Failed to create tool' },
      { status: 500 }
    );
  }
}
