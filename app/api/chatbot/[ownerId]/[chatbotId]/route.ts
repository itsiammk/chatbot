import { NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '@/lib/auth-middleware';
import { Chatbot } from '@/lib/models/Chatbot';
import { connectDB } from '@/lib/database';
import { formatApiError } from '@/lib/utils';

// GET /api/chatbot/[ownerId]/[chatbotId] - Get specific chatbot
async function getChatbot(
  req: AuthenticatedRequest,
  { params }: { params: { ownerId: string; chatbotId: string } }
) {
  try {
    const user = getAuthenticatedUser(req);
    const { ownerId, chatbotId } = params;

    // Verify that the user can only access their own chatbots
    if (user._id !== ownerId) {
      return NextResponse.json(
        { error: 'Access denied. You can only view your own chatbots.' },
        { status: 403 }
      );
    }

    // Connect to database
    await connectDB();

    // Find the chatbot
    const chatbot = await Chatbot.findOne({
      ownerId: user._id,
      chatbotId: chatbotId
    });

    if (!chatbot) {
      return NextResponse.json(
        { error: 'Chatbot not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      chatbot: chatbot.toJSON(),
    });

  } catch (error) {
    console.error('Get chatbot error:', error);

    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to retrieve chatbot', details: apiError.message },
      { status: 500 }
    );
  }
}

// PUT /api/chatbot/[ownerId]/[chatbotId] - Update chatbot
async function updateChatbot(
  req: AuthenticatedRequest,
  { params }: { params: { ownerId: string; chatbotId: string } }
) {
  try {
    const user = getAuthenticatedUser(req);
    const { ownerId, chatbotId } = params;

    // Verify that the user can only update their own chatbots
    if (user._id !== ownerId) {
      return NextResponse.json(
        { error: 'Access denied. You can only update your own chatbots.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { name, description, originWhitelist, branding, settings, isActive } = body;

    // Connect to database
    await connectDB();

    // Find the chatbot
    const chatbot = await Chatbot.findOne({
      ownerId: user._id,
      chatbotId: chatbotId
    });

    if (!chatbot) {
      return NextResponse.json(
        { error: 'Chatbot not found' },
        { status: 404 }
      );
    }

    // Validate and update fields
    if (name !== undefined) {
      if (!name || typeof name !== 'string' || name.trim().length === 0) {
        return NextResponse.json(
          { error: 'Name is required and must be a non-empty string' },
          { status: 400 }
        );
      }

      if (name.length > 100) {
        return NextResponse.json(
          { error: 'Name must be 100 characters or less' },
          { status: 400 }
        );
      }

      chatbot.name = name.trim();
    }

    if (description !== undefined) {
      if (description && typeof description !== 'string') {
        return NextResponse.json(
          { error: 'Description must be a string' },
          { status: 400 }
        );
      }

      if (description && description.length > 500) {
        return NextResponse.json(
          { error: 'Description must be 500 characters or less' },
          { status: 400 }
        );
      }

      chatbot.description = description?.trim() || '';
    }

    if (originWhitelist !== undefined) {
      if (!Array.isArray(originWhitelist) || originWhitelist.length === 0) {
        return NextResponse.json(
          { error: 'Origin whitelist must be a non-empty array' },
          { status: 400 }
        );
      }

      // Validate each origin in the whitelist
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

      chatbot.originWhitelist = originWhitelist;
    }

    if (branding !== undefined) {
      if (branding.color !== undefined) {
        if (!/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(branding.color)) {
          return NextResponse.json(
            { error: 'Invalid hex color format' },
            { status: 400 }
          );
        }
        chatbot.branding.color = branding.color;
      }

      if (branding.avatarUrl !== undefined) {
        chatbot.branding.avatarUrl = branding.avatarUrl || '/default-avatar.png';
      }

      if (branding.botName !== undefined) {
        if (branding.botName && (typeof branding.botName !== 'string' || branding.botName.length > 50)) {
          return NextResponse.json(
            { error: 'Bot name must be a string with 50 characters or less' },
            { status: 400 }
          );
        }
        chatbot.branding.botName = branding.botName?.trim() || 'Assistant';
      }
    }

    if (settings !== undefined) {
      if (settings.fallbackThreshold !== undefined) {
        if (typeof settings.fallbackThreshold !== 'number' || 
            settings.fallbackThreshold < 0 || 
            settings.fallbackThreshold > 1) {
          return NextResponse.json(
            { error: 'Fallback threshold must be a number between 0 and 1' },
            { status: 400 }
          );
        }
        chatbot.settings.fallbackThreshold = settings.fallbackThreshold;
      }

      if (settings.tone !== undefined) {
        if (!['formal', 'casual', 'playful'].includes(settings.tone)) {
          return NextResponse.json(
            { error: 'Tone must be one of: formal, casual, playful' },
            { status: 400 }
          );
        }
        chatbot.settings.tone = settings.tone;
      }
    }

    if (isActive !== undefined) {
      if (typeof isActive !== 'boolean') {
        return NextResponse.json(
          { error: 'isActive must be a boolean' },
          { status: 400 }
        );
      }
      chatbot.isActive = isActive;
    }

    // Save the updated chatbot
    await chatbot.save();

    return NextResponse.json({
      success: true,
      chatbot: chatbot.toJSON(),
    });

  } catch (error) {
    console.error('Update chatbot error:', error);

    // Handle mongoose validation errors
    if (error instanceof Error && error.name === 'ValidationError') {
      return NextResponse.json(
        { error: 'Validation failed', details: error.message },
        { status: 400 }
      );
    }

    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to update chatbot', details: apiError.message },
      { status: 500 }
    );
  }
}

// DELETE /api/chatbot/[ownerId]/[chatbotId] - Delete chatbot
async function deleteChatbot(
  req: AuthenticatedRequest,
  { params }: { params: { ownerId: string; chatbotId: string } }
) {
  try {
    const user = getAuthenticatedUser(req);
    const { ownerId, chatbotId } = params;

    // Verify that the user can only delete their own chatbots
    if (user._id !== ownerId) {
      return NextResponse.json(
        { error: 'Access denied. You can only delete your own chatbots.' },
        { status: 403 }
      );
    }

    // Connect to database
    await connectDB();

    // Find and delete the chatbot
    const chatbot = await Chatbot.findOneAndDelete({
      ownerId: user._id,
      chatbotId: chatbotId
    });

    if (!chatbot) {
      return NextResponse.json(
        { error: 'Chatbot not found' },
        { status: 404 }
      );
    }

    // TODO: In a future task, we should also delete related data:
    // - Knowledge items for this chatbot
    // - Chat messages for this chatbot
    // This will be handled in the cleanup/cascade delete functionality

    return NextResponse.json({
      success: true,
      message: 'Chatbot deleted successfully',
      deletedChatbot: {
        chatbotId: chatbot.chatbotId,
        name: chatbot.name,
      }
    });

  } catch (error) {
    console.error('Delete chatbot error:', error);

    const apiError = formatApiError(error);
    return NextResponse.json(
      { error: 'Failed to delete chatbot', details: apiError.message },
      { status: 500 }
    );
  }
}

export const GET = withAuth(getChatbot);
export const PUT = withAuth(updateChatbot);
export const DELETE = withAuth(deleteChatbot);