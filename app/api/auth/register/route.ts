import { NextRequest, NextResponse } from 'next/server';
import { verifyIdToken } from '@/lib/firebase-admin';
import { createUser, getUserByFirebaseUid } from '@/lib/user-utils';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { idToken, userData } = body;

    if (!idToken) {
      return NextResponse.json(
        { error: 'ID token is required' },
        { status: 400 }
      );
    }

    // Verify the Firebase ID token
    const decodedToken = await verifyIdToken(idToken);
    
    // Check if user already exists
    const existingUser = await getUserByFirebaseUid(decodedToken.uid);
    if (existingUser) {
      return NextResponse.json(
        { 
          message: 'User already exists',
          user: {
            id: existingUser._id,
            email: existingUser.email,
            name: existingUser.name,
            plan: existingUser.plan,
          }
        },
        { status: 200 }
      );
    }

    // Create new user
    const newUser = await createUser({
      firebaseUid: decodedToken.uid,
      email: decodedToken.email || userData?.email || '',
      name: decodedToken.name || userData?.name || decodedToken.email || 'User',
      plan: 'free',
    });

    return NextResponse.json(
      {
        message: 'User created successfully',
        user: {
          id: newUser._id,
          email: newUser.email,
          name: newUser.name,
          plan: newUser.plan,
        }
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Registration error:', error);
    
    if (error instanceof Error) {
      if (error.message === 'Invalid or expired token') {
        return NextResponse.json(
          { error: 'Invalid authentication token' },
          { status: 401 }
        );
      }
      
      if (error.message === 'User already exists') {
        return NextResponse.json(
          { error: 'User already exists' },
          { status: 409 }
        );
      }
    }
    
    return NextResponse.json(
      { error: 'Registration failed' },
      { status: 500 }
    );
  }
}