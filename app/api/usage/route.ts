import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../lib/database';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '../../../lib/auth-middleware';
import { UsageTracker } from '../../../lib/services/usage-tracker';

/**
 * GET /api/usage - Get current usage statistics for authenticated user
 */
async function getUsage(req: AuthenticatedRequest) {
  try {
    const user = getAuthenticatedUser(req);
    await connectToDatabase();

    // Get usage statistics
    const [usage, limits, percentages, recommendations] = await Promise.all([
      UsageTracker.getUserUsage(user._id.toString()),
      UsageTracker.getPlanLimits(user.plan),
      UsageTracker.getUsagePercentages(user._id.toString()),
      UsageTracker.getUpgradeRecommendations(user._id.toString()),
    ]);

    const response = {
      usage,
      limits,
      percentages,
      recommendations,
      plan: user.plan,
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Usage API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/usage/check - Check if user can perform specific actions
 */
async function checkUsage(req: AuthenticatedRequest) {
  try {
    const user = getAuthenticatedUser(req);
    const body = await req.json();
    const { action, count = 1 } = body;

    if (!action) {
      return NextResponse.json(
        { error: 'Action is required' },
        { status: 400 }
      );
    }

    await connectToDatabase();

    let result;
    const userId = user._id.toString();

    switch (action) {
      case 'create_chatbot':
        result = await UsageTracker.canCreateChatbot(userId);
        break;
      case 'add_knowledge_items':
        result = await UsageTracker.canAddKnowledgeItems(userId, count);
        break;
      case 'make_chat':
        result = await UsageTracker.canMakeChat(userId);
        break;
      case 'use_gemini':
        result = await UsageTracker.canUseGemini(userId);
        break;
      default:
        return NextResponse.json(
          { error: 'Invalid action' },
          { status: 400 }
        );
    }

    return NextResponse.json(result);

  } catch (error) {
    console.error('Usage check API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export const GET = withAuth(getUsage);
export const POST = withAuth(checkUsage);