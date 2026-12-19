import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { db } = await connectToDatabase();

    const uncalibratedEquipment = await db
      .collection('assets')
      .aggregate([
        {
          $match: {
            isMme: true,
          },
        },
        {
          $lookup: {
            from: 'equipmentcalibcertificates',
            localField: 'assetnumber',
            foreignField: 'assetnumber',
            as: 'calibrations',
          },
        },
        {
          $match: {
            $expr: {
              $eq: [{ $size: '$calibrations' }, 0],
            },
          },
        },
        {
          $project: {
            calibrations: 0,
          },
        },
      ])
      .toArray();

    return apiJson(uncalibratedEquipment);
  } catch (err) {
    console.error('Failed to fetch un-calibrated MME:', err);
    return apiJson(
      { error: 'Failed to fetch un-calibrated MME' },
      { status: 500 }
    );
  }
}

