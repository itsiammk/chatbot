import { NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '@/lib/auth-middleware';
import { Chatbot } from '@/lib/models/Chatbot';
import { ChatMessage } from '@/lib/models/ChatMessage';
import { connectDB } from '@/lib/database';
import { formatApiError } from '@/lib/utils';
import mongoose from 'mongoose';

// GET /api/chatbot/[ownerId]/[chatbotId]/chats - Get recent chats for a chatbot
async function getRecentChats(
  req: AuthenticatedRequest,
  { params }: { params: { ownerId: string; chatbotId: string } }
) {
  try {
    const user = getAuthenticatedUser(req);
    const { ownerId, chatbotId } = params;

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

    // Get query parameters
    const url = new URL(req.url);
    const limit = parseInt(url.searchParams.get('limit') || '20');
    const type = url.searchParams.get('type') || 'conversations'; // 'conversations' or 'messages'

    // Validate limit
    if (limit < 1 || limit > 100) {
      return NextResponse.json(
        { error: 'Invalid limit parameter. Must be between 1 and 100.' },
        { status: 400 }
      );
    }

    if (type === 'conversations') {
      // Get recent conversations (grouped by session)
      const conversations = await ChatMessage.getRecentConversations(chatbot._id.toString(), limit);
      
      return NextResponse.json({
        success: true,
        conversations: conversations.map(conv => ({
          sessionId: conv._id,
          lastMessage: {
            userMessage: conv.lastMessage.userMessage,
            botResponse: conv.lastMessage.botResponse,
            source: conv.lastMessage.source,
            createdAt: conv.lastMessage.createdAt,
          },
          messageCount: conv.messageCount,
          firstMessageAt: conv.firstMessageAt,
          lastMessageAt: conv.lastMessageAt,
        })),
        meta: {
          chatbotId,
          type: 'conversations',
          limit,
        }
      });
    } else {
      // Get recent individual messages
      const messages = await ChatMessage.findByChatbot(chatbot._id.toString(), { limit });
      
      return NextResponse.json({
        success: true,
        messages: messages.map(msg => msg.toPublicJSON()),
        meta: {
          chatbotId,
          type: 'messages',
          limit,
        }
      });
    }

  } catch (error) {
    console.error('Get recent chats error:', error);

    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to retrieve chat data', details: apiError.message },
      { status: 500 }
    );
  }
}

export const GET = withAuth(getRecentChats);