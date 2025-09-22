import { NextRequest, NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '@/lib/auth-middleware';
import { Chatbot } from '@/lib/models/Chatbot';
import { connectDB } from '@/lib/database';
import { formatApiError } from '@/lib/utils';

interface RouteParams {
  params: {
    chatbotId: string;
  };
}

// POST /api/embed/rotate-key/[chatbotId] - Rotate embed key for a chatbot
async function rotateEmbedKey(req: AuthenticatedRequest, { params }: RouteParams) {
  try {
    const user = getAuthenticatedUser(req);
    const { chatbotId } = params;

    if (!chatbotId) {
      return NextResponse.json(
        { error: 'Chatbot ID is required' },
        { status: 400 }
      );
    }

    // Connect to database
    await connectDB();

    // Find the chatbot and verify ownership
    const chatbot = await Chatbot.findOne({ 
      chatbotId, 
      ownerId: user._id 
    });
    
    if (!chatbot) {
      return NextResponse.json(
        { error: 'Chatbot not found or access denied' },
        { status: 404 }
      );
    }

    // Rotate the embed key
    await chatbot.rotateEmbedKey();
    
    return NextResponse.json({
      success: true,
      message: 'Embed key rotated successfully',
      rotatedAt: chatbot.embedKeyRotatedAt,
      chatbotId: chatbot.chatbotId,
    });

  } catch (error) {
    console.error('Rotate embed key error:', error);
    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to rotate embed key', details: apiError.message },
      { status: 500 }
    );
  }
}

export const POST = withAuth(rotateEmbedKey);