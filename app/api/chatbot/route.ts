import { NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest, getAuthenticatedUser } from '../../../lib/auth-middleware';
import { Chatbot } from '../../../lib/models/Chatbot';
import { connectToDatabase } from '../../../lib/database';

import { UsageTracker } from '../../../lib/services/usage-tracker';

// POST /api/chatbot - Create a new chatbot
async function createChatbot(req: AuthenticatedRequest) {
  try {
    console.log('🤖 Creating chatbot - starting...');
    const user = getAuthenticatedUser(req);
    console.log('🤖 User authenticated:', { id: user._id, email: user.email, plan: user.plan });
    
    const body = await req.json();
    console.log('🤖 Request body:', body);

    // Validate required fields
    const { name, description, originWhitelist, branding, settings } = body;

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

    // Validate origin whitelist
    if (!originWhitelist || !Array.isArray(originWhitelist) || originWhitelist.length === 0) {
      return NextResponse.json(
        { error: 'Origin whitelist is required and must be a non-empty array' },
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

    // Validate branding if provided
    if (branding) {
      if (branding.color && !/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(branding.color)) {
        return NextResponse.json(
          { error: 'Invalid hex color format' },
          { status: 400 }
        );
      }

      if (branding.botName && (typeof branding.botName !== 'string' || branding.botName.length > 50)) {
        return NextResponse.json(
          { error: 'Bot name must be a string with 50 characters or less' },
          { status: 400 }
        );
      }
    }

    // Validate settings if provided
    if (settings) {
      if (settings.fallbackThreshold !== undefined) {
        if (typeof settings.fallbackThreshold !== 'number' || 
            settings.fallbackThreshold < 0 || 
            settings.fallbackThreshold > 1) {
          return NextResponse.json(
            { error: 'Fallback threshold must be a number between 0 and 1' },
            { status: 400 }
          );
        }
      }

      if (settings.tone && !['formal', 'casual', 'playful'].includes(settings.tone)) {
        return NextResponse.json(
          { error: 'Tone must be one of: formal, casual, playful' },
          { status: 400 }
        );
      }
    }

    // Connect to database
    console.log('🤖 Connecting to database...');
    await connectToDatabase();
    console.log('🤖 Database connected');

    // Check if user can create a chatbot
    console.log('🤖 Checking usage limits...');
    const canCreate = await UsageTracker.canCreateChatbot(user._id.toString());
    console.log('🤖 Usage check result:', canCreate);
    
    if (!canCreate.allowed) {
      console.log('🤖 Usage limit exceeded:', canCreate);
      return NextResponse.json(
        { 
          error: canCreate.reason,
          upgradeRequired: canCreate.upgradeRequired,
          currentUsage: canCreate.currentUsage,
          limit: canCreate.limit,
        },
        { status: 403 }
      );
    }

    // Create chatbot data
    const chatbotData = {
      ownerId: user._id,
      name: name.trim(),
      description: description?.trim() || '',
      originWhitelist,
      branding: {
        color: branding?.color || '#3B82F6',
        avatarUrl: branding?.avatarUrl || '/default-avatar.png',
        botName: branding?.botName?.trim() || 'Assistant',
      },
      settings: {
        fallbackThreshold: settings?.fallbackThreshold ?? 0.7,
        tone: settings?.tone || 'casual',
      },
      isActive: true,
    };

    // Create the chatbot (will trigger pre-save middleware for ID generation and plan validation)
    console.log('🤖 Creating chatbot with data:', chatbotData);
    const chatbot = new Chatbot(chatbotData);
    console.log('🤖 Chatbot instance created, saving...');
    await chatbot.save();
    console.log('🤖 Chatbot saved successfully:', chatbot.chatbotId);

    const response = {
      success: true,
      chatbot: chatbot.toJSON(),
    };
    
    console.log('🤖 Returning success response');
    return NextResponse.json(response, { status: 201 });

  } catch (error) {
    console.error('❌ Create chatbot error:', error);
    console.error('❌ Error stack:', error instanceof Error ? error.stack : 'No stack trace');

    // Handle specific validation errors
    if (error instanceof Error) {
      console.error('❌ Error message:', error.message);
      console.error('❌ Error name:', error.name);
      
      if (error.message === 'Free plan allows only 1 chatbot') {
        return NextResponse.json(
          { error: 'Free plan allows only 1 chatbot. Please upgrade to create more.' },
          { status: 403 }
        );
      }

      if (error.message === 'User not found') {
        return NextResponse.json(
          { error: 'User not found' },
          { status: 404 }
        );
      }

      // Handle mongoose validation errors
      if (error.name === 'ValidationError') {
        return NextResponse.json(
          { error: 'Validation failed', details: error.message },
          { status: 400 }
        );
      }
      
      // Handle other specific errors
      if (error.message.includes('duplicate key')) {
        return NextResponse.json(
          { error: 'Chatbot ID already exists, please try again' },
          { status: 409 }
        );
      }
    }

    // Fallback error response
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('❌ Returning 500 error:', errorMessage);
    
    return NextResponse.json(
      { 
        error: 'Failed to create chatbot', 
        details: errorMessage,
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    );
  }
}

export const POST = withAuth(createChatbot);