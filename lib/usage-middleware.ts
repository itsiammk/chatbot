import { NextRequest, NextResponse } from 'next/server';
import { UsageTracker } from './services/usage-tracker';
import { User } from './models/User';
import { connectToDatabase } from './database';

export interface UsageCheckOptions {
  action: 'create_chatbot' | 'add_knowledge_items' | 'make_chat' | 'use_gemini';
  count?: number;
  skipCheck?: boolean;
}

/**
 * Middleware to check usage limits before allowing actions
 */
export async function withUsageCheck(
  userId: string,
  options: UsageCheckOptions
): Promise<{
  allowed: boolean;
  error?: string;
  upgradeRequired?: boolean;
  currentUsage?: number;
  limit?: number;
}> {
  if (options.skipCheck) {
    return { allowed: true };
  }

  try {
    await connectToDatabase();

    let result;
    switch (options.action) {
      case 'create_chatbot':
        result = await UsageTracker.canCreateChatbot(userId);
        break;
      case 'add_knowledge_items':
        result = await UsageTracker.canAddKnowledgeItems(userId, options.count || 1);
        break;
      case 'make_chat':
        result = await UsageTracker.canMakeChat(userId);
        break;
      case 'use_gemini':
        result = await UsageTracker.canUseGemini(userId);
        break;
      default:
        return { allowed: false, error: 'Invalid action' };
    }

    return {
      allowed: result.allowed,
      error: result.reason,
      upgradeRequired: result.upgradeRequired,
      currentUsage: result.currentUsage,
      limit: result.limit,
    };

  } catch (error) {
    console.error('Usage check error:', error);
    return { allowed: false, error: 'Error checking usage limits' };
  }
}

/**
 * Create a usage limit response for API endpoints
 */
export function createUsageLimitResponse(
  checkResult: Awaited<ReturnType<typeof withUsageCheck>>,
  origin?: string
): NextResponse {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
  }

  return NextResponse.json(
    {
      error: checkResult.error,
      upgradeRequired: checkResult.upgradeRequired,
      currentUsage: checkResult.currentUsage,
      limit: checkResult.limit,
    },
    {
      status: 429,
      headers,
    }
  );
}

/**
 * Get usage warnings for display in responses
 */
export async function getUsageWarnings(userId: string): Promise<{
  warnings: Array<{
    type: 'warning' | 'critical';
    message: string;
    metric: string;
    percentage: number;
  }>;
  shouldShowUpgrade: boolean;
}> {
  try {
    await connectToDatabase();

    const user = await User.findById(userId);
    if (!user) {
      return { warnings: [], shouldShowUpgrade: false };
    }

    const percentages = await UsageTracker.getUsagePercentages(userId);
    const warnings: Array<{
      type: 'warning' | 'critical';
      message: string;
      metric: string;
      percentage: number;
    }> = [];

    let shouldShowUpgrade = false;

    // Check each metric for warnings
    const metrics = [
      { key: 'chatbots', name: 'Chatbots', percentage: percentages.chatbots },
      { key: 'knowledgeItems', name: 'Knowledge Items', percentage: percentages.knowledgeItems },
      { key: 'chatsThisMonth', name: 'Monthly Chats', percentage: percentages.chatsThisMonth },
      { key: 'geminiCallsThisMonth', name: 'AI Responses', percentage: percentages.geminiCallsThisMonth },
    ];

    for (const metric of metrics) {
      if (metric.percentage >= 95) {
        warnings.push({
          type: 'critical',
          message: `${metric.name} usage is at ${metric.percentage}% of your plan limit`,
          metric: metric.key,
          percentage: metric.percentage,
        });
        shouldShowUpgrade = true;
      } else if (metric.percentage >= 80) {
        warnings.push({
          type: 'warning',
          message: `${metric.name} usage is at ${metric.percentage}% of your plan limit`,
          metric: metric.key,
          percentage: metric.percentage,
        });
        if (user.plan === 'free') {
          shouldShowUpgrade = true;
        }
      }
    }

    return {
      warnings,
      shouldShowUpgrade,
    };

  } catch (error) {
    console.error('Error getting usage warnings:', error);
    return { warnings: [], shouldShowUpgrade: false };
  }
}

/**
 * Plan comparison data for upgrade prompts
 */
export const PLAN_FEATURES = {
  free: {
    name: 'Free',
    price: '$0',
    features: [
      '1 chatbot',
      '100 knowledge items',
      '1,000 chats/month',
      '100 AI responses/month',
      'Basic support',
    ],
  },
  pro: {
    name: 'Pro',
    price: '$29',
    features: [
      '5 chatbots',
      '1,000 knowledge items',
      '10,000 chats/month',
      '1,000 AI responses/month',
      'Priority support',
      'Advanced analytics',
    ],
  },
  enterprise: {
    name: 'Enterprise',
    price: 'Custom',
    features: [
      'Unlimited chatbots',
      'Unlimited knowledge items',
      'Unlimited chats',
      'Unlimited AI responses',
      'Dedicated support',
      'Custom integrations',
      'SLA guarantee',
    ],
  },
} as const;

/**
 * Get upgrade recommendation based on current usage
 */
export async function getUpgradeRecommendation(userId: string): Promise<{
  shouldUpgrade: boolean;
  currentPlan: string;
  recommendedPlan: string;
  reasons: string[];
  savings?: string;
}> {
  try {
    await connectToDatabase();

    const user = await User.findById(userId);
    if (!user) {
      return {
        shouldUpgrade: false,
        currentPlan: 'free',
        recommendedPlan: 'pro',
        reasons: [],
      };
    }

    const recommendations = await UsageTracker.getUpgradeRecommendations(userId);

    return {
      shouldUpgrade: recommendations.shouldUpgrade,
      currentPlan: user.plan,
      recommendedPlan: recommendations.recommendedPlan,
      reasons: recommendations.reasons,
      savings: user.plan === 'free' && recommendations.recommendedPlan === 'pro' 
        ? 'Save 20% with annual billing' 
        : undefined,
    };

  } catch (error) {
    console.error('Error getting upgrade recommendation:', error);
    return {
      shouldUpgrade: false,
      currentPlan: 'free',
      recommendedPlan: 'pro',
      reasons: [],
    };
  }
}