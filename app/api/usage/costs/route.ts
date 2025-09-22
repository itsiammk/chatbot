import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../lib/database';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '../../../../lib/auth-middleware';
import { CostMonitor } from '../../../../lib/services/cost-monitor';

/**
 * GET /api/usage/costs - Get cost monitoring data for authenticated user
 */
async function getCosts(req: AuthenticatedRequest) {
  try {
    const user = getAuthenticatedUser(req);
    await connectToDatabase();

    const userId = user._id.toString();

    // Get comprehensive cost data
    const [costSummary, alerts, optimizationTips] = await Promise.all([
      CostMonitor.getUserCostSummary(userId),
      CostMonitor.getCostAlerts(userId),
      CostMonitor.getCostOptimizationTips(userId),
    ]);

    const response = {
      costSummary,
      alerts: alerts.alerts,
      budgetStatus: alerts.budgetStatus,
      optimizationTips,
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Cost monitoring API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/usage/costs/breakdown - Get cost breakdown for custom date range
 */
async function getCostBreakdown(req: AuthenticatedRequest) {
  try {
    const user = getAuthenticatedUser(req);
    const body = await req.json();
    const { startDate, endDate } = body;

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: 'Start date and end date are required' },
        { status: 400 }
      );
    }

    // Validate dates
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return NextResponse.json(
        { error: 'Invalid date format' },
        { status: 400 }
      );
    }

    if (start > end) {
      return NextResponse.json(
        { error: 'Start date must be before end date' },
        { status: 400 }
      );
    }

    // Limit date range to prevent excessive queries
    const maxDays = 365; // 1 year max
    const daysDiff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysDiff > maxDays) {
      return NextResponse.json(
        { error: `Date range too large. Maximum ${maxDays} days allowed.` },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const userId = user._id.toString();
    const costBreakdown = await CostMonitor.getCostBreakdown(userId, start, end);

    return NextResponse.json({
      dateRange: {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        days: daysDiff,
      },
      costBreakdown,
    });

  } catch (error) {
    console.error('Cost breakdown API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export const GET = withAuth(getCosts);
export const POST = withAuth(getCostBreakdown);