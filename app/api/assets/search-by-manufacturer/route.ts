export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const manufacturer = searchParams.get('manufacturer');

    if (!manufacturer?.trim()) {
      return apiJson([]);
    }

    const { client } = await connectToDatabase();
    const targetDb = client.db('equipment');

    const fieldName = 'assetmanufacturer';
    const trimmed = manufacturer.trim();

    const query: any = {
      [fieldName]: {
        $exists: true,
        $nin: [null, ''],
        $regex: trimmed,
        $options: 'i'
      }
    };

    const assets = await targetDb.collection('assets').find({ ...query, isMme: { $ne: true } }).toArray();

    const filteredAssets = assets.filter(asset => {
      const value = asset[fieldName];
      if (!value || typeof value !== 'string') return false;
      const v = value.trim();
      if (v === '') return false;
      return v.toLowerCase().includes(trimmed.toLowerCase());
    });

    return apiJson(filteredAssets);
  } catch (err) {
    console.error('Failed to fetch fixed assets by manufacturer:', err);
    return apiJson(
      { error: 'Failed to fetch fixed assets' },
      { status: 500 }
    );
  }
}




