import { NextRequest, NextResponse } from 'next/server';
import { withEmbedValidation, withEmbedRateLimit, getValidatedChatbot, addEmbedSecurityHeaders, EmbedRequest } from '@/lib/embed-middleware';
import { formatApiError } from '@/lib/utils';

interface RouteParams {
  params: {
    chatbotId: string;
  };
}

// GET /api/embed/config/[chatbotId] - Get embed configuration for a chatbot
async function getEmbedConfig(req: EmbedRequest, { params }: RouteParams) {
  try {
    // Get validated chatbot from middleware
    const chatbot = getValidatedChatbot(req);
    
    // Return public configuration
    const config = {
      chatbotId: chatbot.chatbotId,
      botName: chatbot.branding.botName,
      branding: {
        color: chatbot.branding.color,
        avatarUrl: chatbot.branding.avatarUrl,
      },
    };
    
    const response = NextResponse.json({
      success: true,
      config,
    });

    // Add security headers
    return addEmbedSecurityHeaders(response);

  } catch (error) {
    console.error('Get embed config error:', error);
    const apiError = formatApiError(error);
    const response = NextResponse.json(
      { error: 'Failed to get embed configuration', details: apiError.message },
      { status: 500 }
    );
    return addEmbedSecurityHeaders(response);
  }
}

// Apply middleware chain: rate limiting -> origin validation -> handler
export const GET = withEmbedRateLimit(
  withEmbedValidation(getEmbedConfig),
  { requestsPerMinute: 60, requestsPerHour: 1000 }
);