import { NextRequest, NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest } from '@/lib/auth-middleware';
import { getUserStats } from '@/lib/user-utils';

async function handler(req: AuthenticatedRequest) {
  try {
    if (!req.user) {
      return NextResponse.json(
        { error: 'User not authenticated' },
        { status: 401 }
      );
    }

    // Get user statistics and data
    const userStats = await getUserStats(req.user.uid);

    return NextResponse.json({
      user: userStats.user,
      stats: userStats.stats,
      chatbots: userStats.chatbots,
    });
  } catch (error) {
    console.error('Get user profile error:', error);
    
    if (error instanceof Error && error.message === 'User not found') {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json(
      { error: 'Failed to get user profile' },
      { status: 500 }
    );
  }
}

export const GET = withAuth(handler);