import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/database';
import { ChatMessage } from '@/lib/models/ChatMessage';
import { Chatbot } from '@/lib/models/Chatbot';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '@/lib/auth-middleware';
import mongoose from 'mongoose';

export const GET = withAuth(async (
  request: AuthenticatedRequest,
  { params }: { params: { chatbotId: string } }
) => {
  try {
    await connectToDatabase();
    
    // Get authenticated user
    const user = getAuthenticatedUser(request);

    const { chatbotId } = params;
    const url = new URL(request.url);
    const startDate = url.searchParams.get('startDate');
    const endDate = url.searchParams.get('endDate');
    const period = url.searchParams.get('period') || '30'; // days

    // Verify chatbot ownership
    const chatbot = await Chatbot.findOne({
      chatbotId,
      ownerId: user._id,
    });

    if (!chatbot) {
      return NextResponse.json(
        { error: 'Chatbot not found' },
        { status: 404 }
      );
    }

    // Calculate date range
    const end = endDate ? new Date(endDate) : new Date();
    const start = startDate 
      ? new Date(startDate) 
      : new Date(end.getTime() - parseInt(period) * 24 * 60 * 60 * 1000);

    // Get analytics data
    const [
      dailyStats,
      totalStats,
      sourceBreakdown,
      responseTimeStats,
      recentActivity
    ] = await Promise.all([
      getDailyStats(chatbot._id, start, end),
      getTotalStats(chatbot._id, start, end),
      getSourceBreakdown(chatbot._id, start, end),
      getResponseTimeStats(chatbot._id, start, end),
      getRecentActivity(chatbot._id, 10)
    ]);

    return NextResponse.json({
      success: true,
      analytics: {
        period: {
          start: start.toISOString(),
          end: end.toISOString(),
          days: Math.ceil((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000))
        },
        dailyStats,
        totalStats,
        sourceBreakdown,
        responseTimeStats,
        recentActivity
      }
    });

  } catch (error) {
    console.error('Analytics API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch analytics' },
      { status: 500 }
    );
  }
});

async function getDailyStats(chatbotId: mongoose.Types.ObjectId, startDate: Date, endDate: Date) {
  const pipeline = [
    {
      $match: {
        chatbotId,
        createdAt: { $gte: startDate, $lte: endDate }
      }
    },
    {
      $group: {
        _id: {
          date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }
        },
        totalChats: { $sum: 1 },
        kbResponses: { $sum: { $cond: [{ $eq: ['$source', 'kb'] }, 1, 0] } },
        llmResponses: { $sum: { $cond: [{ $eq: ['$source', 'llm'] }, 1, 0] } },
        mixedResponses: { $sum: { $cond: [{ $eq: ['$source', 'mixed'] }, 1, 0] } },
        fallbackCount: { $sum: { $cond: ['$fallback', 1, 0] } },
        avgResponseTime: { $avg: '$responseTime' },
        avgConfidence: { $avg: '$confidence' }
      }
    },
    {
      $sort: { '_id.date': 1 }
    }
  ];

  return await ChatMessage.aggregate(pipeline);
}

async function getTotalStats(chatbotId: mongoose.Types.ObjectId, startDate: Date, endDate: Date) {
  const pipeline = [
    {
      $match: {
        chatbotId,
        createdAt: { $gte: startDate, $lte: endDate }
      }
    },
    {
      $group: {
        _id: null,
        totalChats: { $sum: 1 },
        uniqueSessions: { $addToSet: '$sessionId' },
        kbResponses: { $sum: { $cond: [{ $eq: ['$source', 'kb'] }, 1, 0] } },
        llmResponses: { $sum: { $cond: [{ $eq: ['$source', 'llm'] }, 1, 0] } },
        mixedResponses: { $sum: { $cond: [{ $eq: ['$source', 'mixed'] }, 1, 0] } },
        fallbackCount: { $sum: { $cond: ['$fallback', 1, 0] } },
        avgResponseTime: { $avg: '$responseTime' },
        minResponseTime: { $min: '$responseTime' },
        maxResponseTime: { $max: '$responseTime' },
        avgConfidence: { $avg: '$confidence' },
        totalTokensUsed: { $sum: '$metadata.geminiTokensUsed' }
      }
    },
    {
      $project: {
        _id: 0,
        totalChats: 1,
        uniqueSessions: { $size: '$uniqueSessions' },
        kbResponses: 1,
        llmResponses: 1,
        mixedResponses: 1,
        fallbackCount: 1,
        fallbackRate: { 
          $cond: [
            { $eq: ['$totalChats', 0] },
            0,
            { $divide: ['$fallbackCount', '$totalChats'] }
          ]
        },
        avgResponseTime: { $round: ['$avgResponseTime', 0] },
        minResponseTime: 1,
        maxResponseTime: 1,
        avgConfidence: { $round: ['$avgConfidence', 3] },
        totalTokensUsed: { $ifNull: ['$totalTokensUsed', 0] }
      }
    }
  ];

  const result = await ChatMessage.aggregate(pipeline);
  return result[0] || {
    totalChats: 0,
    uniqueSessions: 0,
    kbResponses: 0,
    llmResponses: 0,
    mixedResponses: 0,
    fallbackCount: 0,
    fallbackRate: 0,
    avgResponseTime: 0,
    minResponseTime: 0,
    maxResponseTime: 0,
    avgConfidence: 0,
    totalTokensUsed: 0
  };
}

async function getSourceBreakdown(chatbotId: mongoose.Types.ObjectId, startDate: Date, endDate: Date) {
  const pipeline = [
    {
      $match: {
        chatbotId,
        createdAt: { $gte: startDate, $lte: endDate }
      }
    },
    {
      $group: {
        _id: '$source',
        count: { $sum: 1 },
        avgResponseTime: { $avg: '$responseTime' },
        avgConfidence: { $avg: '$confidence' }
      }
    },
    {
      $sort: { count: -1 }
    }
  ];

  return await ChatMessage.aggregate(pipeline);
}

async function getResponseTimeStats(chatbotId: mongoose.Types.ObjectId, startDate: Date, endDate: Date) {
  const pipeline = [
    {
      $match: {
        chatbotId,
        createdAt: { $gte: startDate, $lte: endDate }
      }
    },
    {
      $bucket: {
        groupBy: '$responseTime',
        boundaries: [0, 500, 1000, 2000, 5000, 10000, Infinity],
        default: 'other',
        output: {
          count: { $sum: 1 },
          avgResponseTime: { $avg: '$responseTime' }
        }
      }
    }
  ];

  return await ChatMessage.aggregate(pipeline);
}

async function getRecentActivity(chatbotId: mongoose.Types.ObjectId, limit: number) {
  return await ChatMessage.find({ chatbotId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .select('userMessage botResponse source responseTime createdAt sessionId')
    .lean();
}