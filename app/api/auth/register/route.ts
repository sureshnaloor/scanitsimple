import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { hash } from 'bcrypt';
import { isAdminEmail } from '@/lib/admin-users';
import { findAuthUserByEmail, isValidEmail, normalizeEmail } from '@/lib/auth-users';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = normalizeEmail(body?.email);
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: 'Enter a valid email address' },
        { status: 400 }
      );
    }

    if (!password) {
      return NextResponse.json(
        { error: 'Password is required' },
        { status: 400 }
      );
    }

    const { db } = await connectToDatabase();

    const existingUser = await findAuthUserByEmail(db, email);
    if (existingUser) {
      return NextResponse.json(
        { error: 'User already exists' },
        { status: 400 }
      );
    }

    const hashedPassword = await hash(password, 12);
    const admin = isAdminEmail(email);

    await db.collection('authusers').insertOne({
      email,
      password: hashedPassword,
      isApproved: admin,
      role: admin ? 'admin' : 'user',
      createdAt: new Date(),
    });

    return NextResponse.json({
      success: true,
      approved: admin,
      message: admin
        ? 'Registration successful. You can sign in.'
        : 'Registration successful. Please wait for admin approval.',
    });

  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json(
      { error: 'Registration failed' },
      { status: 500 }
    );
  }
}