import { NextRequest, NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest } from '@/lib/auth-middleware';
import { syncUserWithFirebase, getOrCreateUser } from '@/lib/user-utils';

async function handler(req: AuthenticatedRequest) {
  try {
    if (!req.user) {
      return NextResponse.json(
        { error: 'User not authenticated' },
        { status: 401 }
      );
    }

    // Sync user data with Firebase or create if doesn't exist
    let user = await syncUserWithFirebase(req.user.uid);
    
    if (!user) {
      // User doesn't exist in database, create from Firebase data
      user = await getOrCreateUser(req.user.uid);
    }

    return NextResponse.json({
      message: 'User synchronized successfully',
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        plan: user.plan,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      }
    });
  } catch (error) {
    console.error('User sync error:', error);
    
    return NextResponse.json(
      { error: 'Failed to sync user data' },
      { status: 500 }
    );
  }
}

export const POST = withAuth(handler);