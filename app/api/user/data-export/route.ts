import { NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '../../../../lib/auth-middleware';
import { User } from '../../../../lib/models/User';
import { Chatbot } from '../../../../lib/models/Chatbot';
import { KnowledgeItem } from '../../../../lib/models/KnowledgeItem';
import { ChatMessage } from '../../../../lib/models/ChatMessage';
import { connectDB } from '../../../../lib/database';
import { formatApiError } from '../../../../lib/utils';

export interface DataExportResponse {
  exportId: string;
  generatedAt: string;
  user: {
    id: string;
    email: string;
    name: string;
    plan: string;
    createdAt: string;
    updatedAt: string;
  };
  chatbots: Array<{
    id: string;
    chatbotId: string;
    name: string;
    description: string;
    originWhitelist: string[];
    branding: Record<string, unknown>;
    settings: Record<string, unknown>;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
  }>;
  knowledgeItems: Array<{
    id: string;
    chatbotId: string;
    question: string;
    answer: string;
    tags: string[];
    createdAt: string;
    updatedAt: string;
  }>;
  chatMessages: Array<{
    id: string;
    chatbotId: string;
    sessionId: string;
    userMessage: string;
    botResponse: string;
    source: string;
    confidence?: number;
    fallback: boolean;
    responseTime: number;
    createdAt: string;
  }>;
  summary: {
    totalChatbots: number;
    totalKnowledgeItems: number;
    totalChatMessages: number;
    dataSize: string;
  };
}

/**
 * GET /api/user/data-export - Export all user data (GDPR compliance)
 */
async function exportUserData(req: AuthenticatedRequest) {
  try {
    const user = getAuthenticatedUser(req);
    
    await connectDB();

    // Generate export ID for tracking
    const exportId = `exp_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    
    console.log(`Data export request initiated:`, {
      exportId,
      userId: user._id,
      email: user.email,
      timestamp: new Date().toISOString(),
    });

    // Get user data
    const userData = await User.findById(user._id);
    if (!userData) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Get all user's chatbots
    const chatbots = await Chatbot.find({ ownerId: user._id }).lean();
    const chatbotIds = chatbots.map(bot => bot._id);

    // Get all knowledge items
    const knowledgeItems = await KnowledgeItem.find({
      chatbotId: { $in: chatbotIds }
    }).lean();

    // Get all chat messages (limit to recent ones to avoid huge exports)
    const chatMessages = await ChatMessage.find({
      chatbotId: { $in: chatbotIds }
    })
    .sort({ createdAt: -1 })
    .limit(10000) // Limit to last 10k messages
    .lean(); 
   // Format the export data
    const exportData: DataExportResponse = {
      exportId,
      generatedAt: new Date().toISOString(),
      user: {
        id: userData._id.toString(),
        email: userData.email,
        name: userData.name,
        plan: userData.plan,
        createdAt: userData.createdAt.toISOString(),
        updatedAt: userData.updatedAt.toISOString(),
      },
      chatbots: chatbots.map(bot => ({
        id: bot._id.toString(),
        chatbotId: bot.chatbotId,
        name: bot.name,
        description: bot.description,
        originWhitelist: bot.originWhitelist,
        branding: bot.branding,
        settings: bot.settings,
        isActive: bot.isActive,
        createdAt: bot.createdAt.toISOString(),
        updatedAt: bot.updatedAt.toISOString(),
      })),
      knowledgeItems: knowledgeItems.map(item => ({
        id: item._id.toString(),
        chatbotId: item.chatbotId.toString(),
        question: item.question,
        answer: item.answer,
        tags: item.tags,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      })),
      chatMessages: chatMessages.map(msg => ({
        id: msg._id.toString(),
        chatbotId: msg.chatbotId.toString(),
        sessionId: msg.sessionId,
        userMessage: msg.userMessage,
        botResponse: msg.botResponse,
        source: msg.source,
        confidence: msg.confidence,
        fallback: msg.fallback,
        responseTime: msg.responseTime,
        createdAt: msg.createdAt.toISOString(),
      })),
      summary: {
        totalChatbots: chatbots.length,
        totalKnowledgeItems: knowledgeItems.length,
        totalChatMessages: chatMessages.length,
        dataSize: calculateDataSize(exportData),
      },
    };

    // Log successful export
    console.log(`Data export completed:`, {
      exportId,
      userId: user._id,
      summary: exportData.summary,
      timestamp: new Date().toISOString(),
    });

    return NextResponse.json(exportData, { 
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="user-data-export-${exportId}.json"`,
      },
    });

  } catch (error) {
    console.error('Data export error:', error);
    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to export user data', details: apiError.message },
      { status: 500 }
    );
  }
}

/**
 * Calculate approximate data size
 */
function calculateDataSize(data: unknown): string {
  const jsonString = JSON.stringify(data);
  const bytes = new Blob([jsonString]).size;
  
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const GET = withAuth(exportUserData);