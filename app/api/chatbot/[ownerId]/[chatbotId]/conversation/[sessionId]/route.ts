import { NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '@/lib/auth-middleware';
import { Chatbot } from '@/lib/models/Chatbot';
import { ChatMessage } from '@/lib/models/ChatMessage';
import { connectDB } from '@/lib/database';
import { formatApiError } from '@/lib/utils';
import mongoose from 'mongoose';

// GET /api/chatbot/[ownerId]/[chatbotId]/conversation/[sessionId] - Get full conversation
async function getConversation(
  req: AuthenticatedRequest,
  { params }: { params: { ownerId: string; chatbotId: string; sessionId: string } }
) {
  try {
    const user = getAuthenticatedUser(req);
    const { ownerId, chatbotId, sessionId } = params;

    // Verify that the user can only access their own chatbots
    if (user._id !== ownerId) {
      return NextResponse.json(
        { error: 'Access denied. You can only view your own chatbot data.' },
        { status: 403 }
      );
    }

    // Connect to database
    await connectDB();

    // Verify chatbot ownership
    const chatbot = await Chatbot.findOne({ 
      chatbotId, 
      ownerId: new mongoose.Types.ObjectId(ownerId) 
    });

    if (!chatbot) {
      return NextResponse.json(
        { error: 'Chatbot not found or access denied.' },
        { status: 404 }
      );
    }

    // Get conversation messages
    const messages = await ChatMessage.findBySession(sessionId);

    // Filter messages to only include those from this chatbot
    const chatbotMessages = messages.filter(msg => 
      msg.chatbotId.toString() === chatbot._id.toString()
    );

    if (chatbotMessages.length === 0) {
      return NextResponse.json(
        { error: 'Conversation not found.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      conversation: {
        sessionId,
        chatbotId,
        messages: chatbotMessages.map(msg => ({
          _id: msg._id,
          userMessage: msg.userMessage,
          botResponse: msg.botResponse,
          source: msg.source,
          confidence: msg.confidence,
          fallback: msg.fallback,
          responseTime: msg.responseTime,
          createdAt: msg.createdAt,
          metadata: msg.metadata ? {
            knowledgeItemIds: msg.metadata.knowledgeItemIds,
            geminiTokensUsed: msg.metadata.geminiTokensUsed,
          } : undefined,
        })),
        messageCount: chatbotMessages.length,
        firstMessageAt: chatbotMessages[0]?.createdAt,
        lastMessageAt: chatbotMessages[chatbotMessages.length - 1]?.createdAt,
      }
    });

  } catch (error) {
    console.error('Get conversation error:', error);

    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to retrieve conversation', details: apiError.message },
      { status: 500 }
    );
  }
}

export const GET = withAuth(getConversation);