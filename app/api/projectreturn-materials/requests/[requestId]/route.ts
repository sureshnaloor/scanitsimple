export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '../../../auth/[...nextauth]/auth';
import { apiJson } from '@/lib/api-response';

export async function GET(
  request: Request,
  { params }: { params: { requestId: string } }
) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson(
        { error: 'Unauthorized: sign in before using this feature' },
        { status: 401 }
      );
    }

    const { db } = await connectToDatabase();
    
    const requestData = await db
      .collection('projreturnrequests')
      .findOne({ _id: new ObjectId(params.requestId) });

    if (!requestData) {
      return apiJson(
        { error: 'Request not found' },
        { status: 404 }
      );
    }

    return apiJson(requestData);
  } catch (err) {
    console.error('Failed to fetch project return material request:', err);
    return apiJson(
      { error: 'Failed to fetch project return material request' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: { requestId: string } }
) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson(
        { error: 'Unauthorized: sign in before using this feature' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { db } = await connectToDatabase();
    
    // Remove immutable fields that shouldn't be updated
    const { _id, materialid, createdAt, createdBy, ...updateData } = body;
    
    // Add updated timestamp
    updateData.updatedAt = new Date();
    
    const result = await db
      .collection('projreturnrequests')
      .updateOne(
        { _id: new ObjectId(params.requestId) },
        { $set: updateData }
      );

    if (result.matchedCount === 0) {
      return apiJson(
        { error: 'Request not found' },
        { status: 404 }
      );
    }

    return apiJson({ success: true });
  } catch (err) {
    console.error('Failed to update project return material request:', err);
    return apiJson(
      { error: 'Failed to update project return material request' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { requestId: string } }
) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson(
        { error: 'Unauthorized: sign in before using this feature' },
        { status: 401 }
      );
    }

    const { db } = await connectToDatabase();
    
    // Get the request first to update pending requests
    const requestData = await db
      .collection('projreturnrequests')
      .findOne({ _id: new ObjectId(params.requestId) });

    if (!requestData) {
      return apiJson(
        { error: 'Request not found' },
        { status: 404 }
      );
    }

    // Delete the request
    const result = await db
      .collection('projreturnrequests')
      .deleteOne({ _id: new ObjectId(params.requestId) });

    if (result.deletedCount === 0) {
      return apiJson(
        { error: 'Request not found' },
        { status: 404 }
      );
    }

    // Update pending requests quantity
    await db.collection('projreturnmaterials').updateOne(
      { materialid: requestData.materialid },
      { 
        $inc: { pendingRequests: -requestData.qtyRequested },
        $set: { updatedAt: new Date() }
      }
    );

    return apiJson({ success: true });
  } catch (err) {
    console.error('Failed to delete project return material request:', err);
    return apiJson(
      { error: 'Failed to delete project return material request' },
      { status: 500 }
    );
  }
}
