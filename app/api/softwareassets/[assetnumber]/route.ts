import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';

const COLLECTION = 'assets';

export async function GET(
  _request: Request,
  { params }: { params: { assetnumber: string } }
) {
  try {
    const { db } = await connectToDatabase();
    const asset = await db.collection(COLLECTION).findOne({ assetnumber: params.assetnumber, rootCategory: 'Software' });

    if (!asset) {
      return apiJson({ error: 'Software asset not found' }, { status: 404 });
    }

    return apiJson(asset);
  } catch (error) {
    console.error('Failed to fetch software asset:', error);
    return apiJson({ error: 'Failed to fetch software asset' }, { status: 500 });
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
    const collection = db.collection(COLLECTION);

    const existing = await collection.findOne({ assetnumber, rootCategory: 'Software' });
    if (!existing) {
      return apiJson({ error: `Software asset ${assetnumber} not found` }, { status: 404 });
    }

    const { _id, assetnumber: _skip, ...rest } = updateData;

    const LICENSE_TYPES = new Set(['perpetual', 'annual', 'other_periodic', '']);

    const allowed = [
      'assetdescription',
      'assetcategory',
      'assetsubcategory',
      'assetstatus',
      'acquiredvalue',
      'acquireddate',
      'location',
      'department',
      'deviceAssetNumber',
      'deviceSerialNumber',
      'deviceLocation',
      'licenseNumber',
      'licenseType',
      'licenseStartDate',
      'licenseEndDate',
      'licenseRemarks'
    ] as const;

    const $set: Record<string, unknown> = {};
    for (const key of allowed) {
      if (Object.prototype.hasOwnProperty.call(rest, key)) {
        const v = rest[key];
        if (key === 'acquiredvalue') {
          if (v === null || v === undefined || v === '') {
            $set[key] = null;
          } else {
            const n = Number(v);
            if (Number.isNaN(n)) {
              return apiJson({ error: 'Acquired Value must be a valid number.' }, { status: 400 });
            }
            $set[key] = n;
          }
        } else if (key === 'acquireddate' || key === 'licenseStartDate' || key === 'licenseEndDate') {
          if (v === null || v === undefined || v === '') {
            $set[key] = null;
          } else {
            const d = new Date(String(v));
            if (Number.isNaN(d.getTime())) {
              return apiJson(
                { error: `Invalid ${key === 'acquireddate' ? 'Acquired' : 'License'} date.` },
                { status: 400 }
              );
            }
            $set[key] = d;
          }
        } else if (key === 'licenseType') {
          const s = v === null || v === undefined ? '' : String(v).trim();
          if (!LICENSE_TYPES.has(s)) {
            return apiJson(
              {
                error:
                  'Invalid license type. Use perpetual, annual, other_periodic, or empty.'
              },
              { status: 400 }
            );
          }
          $set[key] = s;
        } else {
          $set[key] = v === null || v === undefined ? '' : String(v);
        }
      }
    }

    if (Object.keys($set).length === 0) {
      return apiJson(existing);
    }

    const updateResult = await collection.updateOne({ assetnumber }, { $set });
    if (updateResult.matchedCount === 0) {
      return apiJson({ error: 'Failed to update software asset' }, { status: 500 });
    }

    const updated = await collection.findOne({ assetnumber });
    return apiJson(updated);
  } catch (error) {
    console.error('Error updating software asset:', error);
    return apiJson(
      { error: 'Failed to update software asset', details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: { assetnumber: string } }
) {
  try {
    const { assetnumber } = params;
    const { db } = await connectToDatabase();
    const result = await db.collection(COLLECTION).deleteOne({ assetnumber });

    if (result.deletedCount === 0) {
      return apiJson({ error: 'Software asset not found' }, { status: 404 });
    }

    return apiJson({ success: true });
  } catch (error) {
    console.error('Error deleting software asset:', error);
    return apiJson({ error: 'Failed to delete software asset' }, { status: 500 });
  }
}
