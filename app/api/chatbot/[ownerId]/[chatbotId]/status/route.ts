import { NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '@/lib/auth-middleware';
import { Chatbot } from '@/lib/models/Chatbot';
import { connectDB } from '@/lib/database';
import { formatApiError } from '@/lib/utils';
import mongoose from 'mongoose';

// PATCH /api/chatbot/[ownerId]/[chatbotId]/status - Update chatbot status
async function updateChatbotStatus(
  req: AuthenticatedRequest,
  { params }: { params: { ownerId: string; chatbotId: string } }
) {
  try {
    const user = getAuthenticatedUser(req);
    const { ownerId, chatbotId } = params;

    // Verify that the user can only access their own chatbots
    if (user._id !== ownerId) {
      return NextResponse.json(
        { error: 'Access denied. You can only modify your own chatbots.' },
        { status: 403 }
      );
    }

    // Parse request body
    const body = await req.json();
    const { isActive } = body;

    // Validate input
    if (typeof isActive !== 'boolean') {
      return NextResponse.json(
        { error: 'Invalid input. isActive must be a boolean.' },
        { status: 400 }
      );
    }

    // Connect to database
    await connectDB();

    // Find and update chatbot
    const chatbot = await Chatbot.findOneAndUpdate(
      { 
        chatbotId, 
        ownerId: new mongoose.Types.ObjectId(ownerId) 
      },
      { 
        isActive,
        updatedAt: new Date()
      },
      { 
        new: true,
        runValidators: true
      }
    );

    if (!chatbot) {
      return NextResponse.json(
        { error: 'Chatbot not found or access denied.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      chatbot: {
        _id: chatbot._id,
        chatbotId: chatbot.chatbotId,
        name: chatbot.name,
        isActive: chatbot.isActive,
        updatedAt: chatbot.updatedAt,
      },
      message: `Chatbot ${isActive ? 'activated' : 'deactivated'} successfully.`
    });

  } catch (error) {
    console.error('Update chatbot status error:', error);

    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to update chatbot status', details: apiError.message },
      { status: 500 }
    );
  }
}

export const PATCH = withAuth(updateChatbotStatus);