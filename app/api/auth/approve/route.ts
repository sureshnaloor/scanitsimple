export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { connectToDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { isAdminEmail } from '@/lib/admin-users';

export async function PUT(request: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized: sign in before using this feature' },
        { status: 401 }
      );
    }

    const actorIsAdmin =
      (session.user as { isAdmin?: boolean } | undefined)?.isAdmin === true ||
      isAdminEmail(session.user?.email);

    if (!actorIsAdmin) {
      return NextResponse.json(
        { error: 'Forbidden - Admin access required' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { userId } = body;
    const approve = body.isApproved !== false;

    if (!userId || !ObjectId.isValid(userId)) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      );
    }

    const { db } = await connectToDatabase();
    const target = await db.collection('authusers').findOne({ _id: new ObjectId(userId) });

    if (!target) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    if (!approve && isAdminEmail(target.email)) {
      return NextResponse.json(
        { error: 'The admin account cannot be revoked' },
        { status: 400 }
      );
    }

    await db.collection('authusers').updateOne(
      { _id: target._id },
      { $set: { isApproved: approve, updatedAt: new Date() } }
    );

    return NextResponse.json({
      message: approve ? 'User approved successfully' : 'User approval revoked',
      success: true,
    });
  } catch (error) {
    console.error('Error approving user:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
