// app/api/materials/route.ts
import { ObjectId } from 'mongodb';
import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';
import { validateRequiredFieldsForCreate } from '@/lib/form-field-rules-server';
import {
  validateAndSanitizeCustomFields,
  validateAndSanitizeCustomSections,
} from '@/lib/form-custom-elements-server';

const COLLECTION = 'materials';

export async function GET() {
  try {
    const { db } = await connectToDatabase();
    const materials = await db.collection(COLLECTION)
      .find({})
      .sort({ code: 1 })
      .toArray();
    return apiJson(materials);
  } catch (error) {
    console.error('Failed to fetch materials:', error);
    return apiJson({ error: 'Failed to fetch materials' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const data = await req.json();
    if (!data.code || !data.description) {
      return apiJson({ error: 'code and description required' }, { status: 400 });
    }

    const { db } = await connectToDatabase();
    const mandatoryFieldError = await validateRequiredFieldsForCreate(
      db,
      'material',
      data && typeof data === 'object' ? data : {}
    );
    if (mandatoryFieldError) {
      return apiJson({ error: mandatoryFieldError }, { status: 400 });
    }
    const customCheck = await validateAndSanitizeCustomFields(
      db,
      'material',
      data?.customFields,
      { enforceRequired: true }
    );
    if (customCheck.error) {
      return apiJson({ error: customCheck.error }, { status: 400 });
    }
    const sectionsCheck = await validateAndSanitizeCustomSections(
      db,
      'material',
      data?.customSections,
      { enforceRequired: true }
    );
    if (sectionsCheck.error) {
      return apiJson({ error: sectionsCheck.error }, { status: 400 });
    }

    // Check for duplicate code
    const existing = await db.collection(COLLECTION).findOne({ code: data.code });
    if (existing) {
      return apiJson({ error: 'Material with this code already exists' }, { status: 409 });
    }

    const doc = {
      code: String(data.code).trim(),
      description: String(data.description).trim(),
      baseUOM: String(data.baseUOM || '').trim(),
      orderUOM: String(data.orderUOM || '').trim(),
      skuUOM: String(data.skuUOM || '').trim(),
      longText: String(data.longText || '').trim(),
      materialType: String(data.materialType || '').trim(),
      materialGroup: String(data.materialGroup || '').trim(),
      mrpRelevant: Boolean(data.mrpRelevant),
      specialStock: Boolean(data.specialStock),
      remarks: String(data.remarks || '').trim(),
      status: data.status === 'inventory' ? 'inventory' : 'stock',
      customFields: customCheck.sanitized,
      customSections: sectionsCheck.sanitized,
      createdAt: new Date(),
    };

    const result = await db.collection(COLLECTION).insertOne(doc);
    return apiJson({ ...doc, _id: result.insertedId }, { status: 201 });
  } catch (error) {
    console.error('Failed to create material:', error);
    return apiJson({ error: 'Failed to create material' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const data = await req.json();
    if (!data._id) {
      return apiJson({ error: '_id is required' }, { status: 400 });
    }

    const { db } = await connectToDatabase();
    const { _id, ...updateFields } = data;
    if (updateFields.customFields !== undefined) {
      const customCheck = await validateAndSanitizeCustomFields(
        db,
        'material',
        updateFields.customFields,
        { enforceRequired: false }
      );
      if (customCheck.error) {
        return apiJson({ error: customCheck.error }, { status: 400 });
      }
      updateFields.customFields = customCheck.sanitized;
    }
    if (updateFields.customSections !== undefined) {
      const sectionsCheck = await validateAndSanitizeCustomSections(
        db,
        'material',
        updateFields.customSections,
        { enforceRequired: false }
      );
      if (sectionsCheck.error) {
        return apiJson({ error: sectionsCheck.error }, { status: 400 });
      }
      updateFields.customSections = sectionsCheck.sanitized;
    }
    const result = await db.collection(COLLECTION).updateOne(
      { _id: new ObjectId(_id) },
      { $set: { ...updateFields, updatedAt: new Date() } }
    );

    if (result.matchedCount === 0) {
      return apiJson({ error: 'Material not found' }, { status: 404 });
    }
    return apiJson(result);
  } catch (error) {
    console.error('Failed to update material:', error);
    return apiJson({ error: 'Failed to update material' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return apiJson({ error: 'id required' }, { status: 400 });
    }

    const { db } = await connectToDatabase();
    const result = await db.collection(COLLECTION).deleteOne({ _id: new ObjectId(id) });
    return apiJson(result);
  } catch (error) {
    console.error('Failed to delete material:', error);
    return apiJson({ error: 'Failed to delete material' }, { status: 500 });
  }
}
