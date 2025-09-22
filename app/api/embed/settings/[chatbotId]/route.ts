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

// GET /api/embed/settings/[chatbotId] - Get embed settings for a chatbot
async function getEmbedSettings(req: AuthenticatedRequest, { params }: RouteParams) {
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

    // Return embed settings
    const embedSettings = {
      chatbotId: chatbot.chatbotId,
      originWhitelist: chatbot.originWhitelist,
      embedScript: chatbot.generateEmbedScript(),
      embedKeyRotatedAt: chatbot.embedKeyRotatedAt,
      isActive: chatbot.isActive,
    };
    
    return NextResponse.json({
      success: true,
      embedSettings,
    });

  } catch (error) {
    console.error('Get embed settings error:', error);
    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to get embed settings', details: apiError.message },
      { status: 500 }
    );
  }
}

// PUT /api/embed/settings/[chatbotId] - Update embed settings for a chatbot
async function updateEmbedSettings(req: AuthenticatedRequest, { params }: RouteParams) {
  try {
    const user = getAuthenticatedUser(req);
    const { chatbotId } = params;
    const body = await req.json();

    if (!chatbotId) {
      return NextResponse.json(
        { error: 'Chatbot ID is required' },
        { status: 400 }
      );
    }

    // Validate request body
    const { originWhitelist, isActive } = body;

    if (originWhitelist !== undefined) {
      if (!Array.isArray(originWhitelist) || originWhitelist.length === 0) {
        return NextResponse.json(
          { error: 'Origin whitelist must be a non-empty array' },
          { status: 400 }
        );
      }

      // Validate each origin
      for (const origin of originWhitelist) {
        if (typeof origin !== 'string') {
          return NextResponse.json(
            { error: 'All origins must be strings' },
            { status: 400 }
          );
        }

        if (origin !== '*') {
          try {
            new URL(origin);
          } catch {
            return NextResponse.json(
              { error: `Invalid origin format: ${origin}` },
              { status: 400 }
            );
          }
        }
      }
    }

    if (isActive !== undefined && typeof isActive !== 'boolean') {
      return NextResponse.json(
        { error: 'isActive must be a boolean' },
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

    // Update settings
    const updateData: any = {};
    if (originWhitelist !== undefined) {
      updateData.originWhitelist = originWhitelist;
    }
    if (isActive !== undefined) {
      updateData.isActive = isActive;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: 'No valid fields to update' },
        { status: 400 }
      );
    }

    // Update the chatbot
    Object.assign(chatbot, updateData);
    await chatbot.save();

    // Return updated settings
    const embedSettings = {
      chatbotId: chatbot.chatbotId,
      originWhitelist: chatbot.originWhitelist,
      embedScript: chatbot.generateEmbedScript(),
      embedKeyRotatedAt: chatbot.embedKeyRotatedAt,
      isActive: chatbot.isActive,
    };
    
    return NextResponse.json({
      success: true,
      message: 'Embed settings updated successfully',
      embedSettings,
    });

  } catch (error) {
    console.error('Update embed settings error:', error);
    
    // Handle mongoose validation errors
    if (error instanceof Error && error.name === 'ValidationError') {
      return NextResponse.json(
        { error: 'Validation failed', details: error.message },
        { status: 400 }
      );
    }

    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to update embed settings', details: apiError.message },
      { status: 500 }
    );
  }
}

export const GET = withAuth(getEmbedSettings);
export const PUT = withAuth(updateEmbedSettings);