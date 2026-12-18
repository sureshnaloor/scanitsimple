export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '../[...nextauth]/auth';
import { isAdminEmail } from '@/lib/admin-users';

export async function GET() {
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

    const { db } = await connectToDatabase();

    const users = await db.collection('authusers')
      .find({})
      .project({ password: 0, resetToken: 0, resetTokenExpiry: 0 })
      .sort({ createdAt: -1 })
      .toArray();

    return NextResponse.json(users);
  } catch (error) {
    console.error('Error fetching users:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
