import { NextRequest, NextResponse } from 'next/server';
import { chatProcessor } from '../../../lib/services/chat-processor';
import { Chatbot } from '../../../lib/models/Chatbot';
import { User } from '../../../lib/models/User';
import { connectToDatabase } from '../../../lib/database';
import { checkChatRateLimit, createRateLimitHeaders } from '../../../lib/rate-limiter';
import { getOrCreateSession, validateSession } from '../../../lib/session-manager';

import { UsageTracker } from '../../../lib/services/usage-tracker';
import { CostMonitor } from '../../../lib/services/cost-monitor';
import { InputSanitizer } from '../../../lib/security/input-sanitizer';
import { PIIDetector } from '../../../lib/security/pii-detector';
import { withPublicMiddleware, validateRequestBody } from '../../../lib/api-middleware';
import { logger } from '../../../lib/logger';
import { 
  ValidationError, 
  NotFoundError, 
  AuthorizationError, 
  RateLimitError,
  QuotaExceededError 
} from '../../../lib/error-handler';

export interface ChatRequest {
  message: string;
  chatbotId: string;
  sessionId?: string;
}

export interface ChatResponse {
  reply: string;
  source: 'kb' | 'llm' | 'mixed';
  confidence?: number;
  fallback: boolean;
  responseTime: number;
  sessionId: string;
  metadata?: {
    knowledgeItemIds?: string[];
    searchResults?: any[];
    processedQuery?: string;
  };
  upgradePrompt?: {
    message: string;
    usage: {
      chats: string;
      geminiCalls: string;
    };
  };
}

/**
 * POST /api/chat - Main chat endpoint with security features
 */
async function chatHandler(request: NextRequest): Promise<NextResponse> {
  const startTime = Date.now();
  
  // 1. Origin validation
  const origin = request.headers.get('origin') || request.headers.get('referer');
  if (!origin) {
    throw new AuthorizationError('Missing origin header', 'Origin header is required');
  }

  // 2. Parse and validate request body
  const body = await validateRequestBody(request, (data: any): ChatRequest => {
    const { message, chatbotId, sessionId } = data;

    // Input validation
    if (!message || typeof message !== 'string') {
      throw new ValidationError('Message is required and must be a string');
    }

    if (!chatbotId || typeof chatbotId !== 'string') {
      throw new ValidationError('Chatbot ID is required and must be a string');
    }

    // Validate message length
    if (message.length > 1000) {
      throw new ValidationError('Message too long (max 1000 characters)');
    }

    if (message.trim().length === 0) {
      throw new ValidationError('Message cannot be empty');
    }

    return { message, chatbotId, sessionId };
  });

  const { message, chatbotId, sessionId } = body;

  // Log chat request
  logger.business('Chat request received', {
    chatbotId,
    sessionId,
    messageLength: message.length,
    origin,
  });

  // 3. Connect to database and get chatbot
  await connectToDatabase();
  
  const chatbot = await Chatbot.findByChatbotId(chatbotId);
  if (!chatbot || !chatbot.isActive) {
    throw new NotFoundError('Chatbot not found or inactive', 'This chatbot is not available');
  }

  // Get chatbot owner for usage checks
  const owner = await User.findById(chatbot.ownerId);
  if (!owner) {
    throw new NotFoundError('Chatbot owner not found', 'This chatbot is not properly configured');
  }

  // 4. Validate origin against chatbot whitelist
  if (!chatbot.isOriginAllowed(origin)) {
    logger.security('Unauthorized origin attempt', {
      chatbotId,
      origin,
      whitelist: chatbot.originWhitelist,
    });
    
    throw new AuthorizationError(
      'Origin not authorized for this chatbot',
      'This website is not authorized to use this chatbot'
    );
  }

  // 5. Session management
  const session = getOrCreateSession(request, chatbotId, sessionId);
  
  // Validate session security
  const sessionValidation = validateSession(session, request);
  if (!sessionValidation.valid) {
    throw new AuthorizationError('Invalid session', 'Your session has expired. Please refresh the page.');
  }

  // 6. Usage quota checks
  const canMakeChat = await UsageTracker.canMakeChat(owner._id.toString());
  if (!canMakeChat.allowed) {
    if (canMakeChat.upgradeRequired) {
      throw new QuotaExceededError(canMakeChat.reason, {
        currentUsage: canMakeChat.currentUsage,
        limit: canMakeChat.limit,
      });
    } else {
      throw new RateLimitError(canMakeChat.reason, undefined, false, {
        currentUsage: canMakeChat.currentUsage,
        limit: canMakeChat.limit,
      });
    }
  }

  // 7. Rate limiting
  const rateLimitResults = await checkChatRateLimit(request, chatbotId, session.sessionId);
  
  if (!rateLimitResults.allowed) {
    const rateLimitHeaders = createRateLimitHeaders(rateLimitResults);
    
    // Determine which limit was exceeded
    let limitType = 'rate limit';
    if (!rateLimitResults.ip.allowed) limitType = 'IP rate limit';
    else if (!rateLimitResults.chatbot.allowed) limitType = 'chatbot rate limit';
    else if (!rateLimitResults.session.allowed) limitType = 'session rate limit';
    
    const retryAfter = parseInt(rateLimitHeaders['Retry-After'] || '60');
    
    throw new RateLimitError(
      `${limitType} exceeded. Please try again later.`,
      retryAfter,
      owner.plan === 'free',
      { limitType }
    );
  }

  // 8. Sanitize input message
  const sanitizedMessage = InputSanitizer.sanitizeText(message.trim(), 1000);

  // 8.5. PII Detection and Redaction (if required by plan)
  let processedMessage = sanitizedMessage;
  let piiDetected = false;
  
  if (PIIDetector.isPIIRedactionRequired(owner.plan)) {
    const piiOptions = PIIDetector.getDefaultOptionsForPlan(owner.plan);
    const piiResult = PIIDetector.detectAndRedact(sanitizedMessage, piiOptions);
    
    if (piiResult.hasPII) {
      piiDetected = true;
      processedMessage = piiResult.redactedText;
      
      // Log PII detection for compliance
      logger.security('PII detected and redacted in chat message', {
        chatbotId,
        sessionId: session.sessionId,
        detectedTypes: piiResult.detectedTypes,
        originalLength: piiResult.originalLength,
        redactedLength: piiResult.redactedLength,
      });
    }
  }

  // 9. Check Gemini usage limits before processing (if likely to use AI)
  const canUseGemini = await UsageTracker.canUseGemini(owner._id.toString());
  
  // 10. Process chat query
  const chatQuery = {
    message: processedMessage,
    chatbotId: chatbot._id.toString(),
    sessionId: session.sessionId,
    metadata: {
      userAgent: request.headers.get('user-agent') || undefined,
      ipAddress: session.metadata.ipAddress,
      piiDetected,
      originalMessage: piiDetected ? '[REDACTED]' : sanitizedMessage,
    },
    // Pass Gemini availability to processor
    allowGemini: canUseGemini.allowed,
  };

  const chatResponse = await chatProcessor.processChat(chatQuery);

  // 11. Track Gemini usage if AI was used
  if (chatResponse.source === 'llm' || chatResponse.source === 'mixed') {
    const tokensUsed = chatResponse.metadata?.geminiTokensUsed || 0;
    if (tokensUsed > 0) {
      // Estimate input/output split (60/40 typical for chat)
      const inputTokens = Math.round(tokensUsed * 0.6);
      const outputTokens = Math.round(tokensUsed * 0.4);
      
      await CostMonitor.trackGeminiCall(
        chatbot._id.toString(),
        inputTokens,
        outputTokens,
        {
          model: 'gemini-1.5-flash',
          temperature: 0.1,
        }
      );
    }
  }

  // 12. Prepare response
  const response: ChatResponse = {
    reply: chatResponse.reply,
    source: chatResponse.source,
    confidence: chatResponse.confidence,
    fallback: chatResponse.fallback,
    responseTime: chatResponse.responseTime,
    sessionId: session.sessionId,
    metadata: {
      knowledgeItemIds: chatResponse.metadata?.knowledgeItemIds,
      processedQuery: chatResponse.metadata?.processedQuery,
      // Don't expose internal search results to client
    },
  };

  // Add upgrade prompt if user is on free plan and approaching limits
  if (owner.plan === 'free') {
    const usage = await UsageTracker.getUserUsage(owner._id.toString());
    const limits = UsageTracker.getPlanLimits(owner.plan);
    
    // Show upgrade prompt if approaching any limit
    const chatUsagePercent = (usage.chatsThisMonth / limits.maxChatsPerMonth) * 100;
    const geminiUsagePercent = (usage.geminiCallsThisMonth / limits.geminiCallsPerMonth) * 100;
    
    if (chatUsagePercent > 80 || geminiUsagePercent > 80) {
      response.upgradePrompt = {
        message: 'You\'re approaching your monthly limits. Upgrade to Pro for higher limits.',
        usage: {
          chats: `${usage.chatsThisMonth}/${limits.maxChatsPerMonth}`,
          geminiCalls: `${usage.geminiCallsThisMonth}/${limits.geminiCallsPerMonth}`,
        },
      };
    }
  }

  // Log successful chat response
  logger.business('Chat response sent', {
    chatbotId,
    sessionId: session.sessionId,
    source: chatResponse.source,
    responseTime: Date.now() - startTime,
    fallback: chatResponse.fallback,
  });

  return NextResponse.json(response, { status: 200 });
}

/**
 * GET /api/chat - API documentation endpoint
 */
async function chatDocumentationHandler(request: NextRequest): Promise<NextResponse> {
  return NextResponse.json({
    message: 'Chat API Endpoint',
    version: '1.0.0',
    usage: {
      endpoint: '/api/chat',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Origin': 'https://your-website.com (must be whitelisted)',
      },
      body: {
        message: 'string (required, max 1000 chars)',
        chatbotId: 'string (required, e.g., cb_abc123)',
        sessionId: 'string (optional, will be generated if not provided)',
      },
      response: {
        reply: 'string',
        source: 'kb | llm | mixed',
        confidence: 'number (0-1)',
        fallback: 'boolean',
        responseTime: 'number (milliseconds)',
        sessionId: 'string',
      },
    },
    rateLimits: {
      perIP: '60 requests per minute',
      perChatbot: '100 requests per minute',
      perSession: '20 requests per minute',
    },
    security: {
      originValidation: 'Required - origin must be in chatbot whitelist',
      rateLimiting: 'Multiple layers - IP, chatbot, and session based',
      inputSanitization: 'HTML sanitization applied to all inputs',
      sessionManagement: 'Automatic session creation and validation',
    },
  });
}

// Export handlers with middleware
export const POST = withPublicMiddleware(chatHandler, {
  cors: {
    origins: ['*'], // Allow all origins, validation happens in handler
    methods: ['POST', 'OPTIONS'],
    headers: ['Content-Type', 'Authorization', 'X-Requested-With'],
  },
  logging: {
    logRequests: true,
    logResponses: true,
    logBody: false, // Don't log message content for privacy
  },
});

export const GET = withPublicMiddleware(chatDocumentationHandler, {
  logging: {
    logRequests: false,
    logResponses: false,
  },
});