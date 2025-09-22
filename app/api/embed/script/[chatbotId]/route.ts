import { NextRequest, NextResponse } from 'next/server';
import { withEmbedValidation, withEmbedRateLimit, getValidatedChatbot, addEmbedSecurityHeaders, EmbedRequest } from '@/lib/embed-middleware';
import { formatApiError } from '@/lib/utils';

interface RouteParams {
  params: {
    chatbotId: string;
  };
}

// GET /api/embed/script/[chatbotId] - Get embed script for a chatbot
async function getEmbedScript(req: EmbedRequest, { params }: RouteParams) {
  try {
    // Get validated chatbot from middleware
    const chatbot = getValidatedChatbot(req);
    
    // Get the base URL for the API
    const protocol = req.headers.get('x-forwarded-proto') || 'https';
    const host = req.headers.get('host');
    const baseUrl = `${protocol}://${host}`;
    
    // Generate the embed script
    const embedScript = `
<!-- Chatbot Widget Embed Script -->
<script>
  (function() {
    var script = document.createElement('script');
    script.src = '${baseUrl}/embed.js';
    script.setAttribute('data-chatbot-id', '${chatbot.chatbotId}');
    script.setAttribute('data-api-base', '${baseUrl}');
    script.async = true;
    document.head.appendChild(script);
  })();
</script>
    `.trim();
    
    const response = NextResponse.json({
      success: true,
      script: embedScript,
      chatbotId: chatbot.chatbotId,
      instructions: {
        html: 'Copy and paste this script into your website\'s HTML, preferably before the closing </body> tag.',
        testing: `You can test the widget by visiting: ${baseUrl}/test-embed`,
      },
    });

    // Add security headers
    return addEmbedSecurityHeaders(response);

  } catch (error) {
    console.error('Get embed script error:', error);
    const apiError = formatApiError(error);
    const response = NextResponse.json(
      { error: 'Failed to generate embed script', details: apiError.message },
      { status: 500 }
    );
    return addEmbedSecurityHeaders(response);
  }
}

// Apply middleware chain: rate limiting -> origin validation -> handler
export const GET = withEmbedRateLimit(
  withEmbedValidation(getEmbedScript),
  { requestsPerMinute: 30, requestsPerHour: 500 }
);