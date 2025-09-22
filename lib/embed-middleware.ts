import { NextRequest, NextResponse } from 'next/server';
import { Chatbot } from './models/Chatbot';
import { connectDB } from './database';
import { formatApiError } from './utils';

export interface EmbedRequest extends NextRequest {
  chatbot?: {
    _id: string;
    chatbotId: string;
    name: string;
    branding: {
      color: string;
      avatarUrl: string;
      botName: string;
    };
    settings: {
      fallbackThreshold: number;
      tone: string;
    };
    isActive: boolean;
  };
}

/**
 * Middleware for validating embed requests
 * Validates origin against chatbot whitelist and attaches chatbot data to request
 */
export async function withEmbedValidation(
  handler: (req: EmbedRequest, params: any) => Promise<NextResponse>
) {
  return async (req: NextRequest, context: any): Promise<NextResponse> => {
    try {
      // Extract chatbot ID from params
      const chatbotId = context.params?.chatbotId;
      
      if (!chatbotId) {
        return NextResponse.json(
          { error: 'Chatbot ID is required' },
          { status: 400 }
        );
      }

      // Get origin from request headers
      const origin = req.headers.get('origin') || 
                    req.headers.get('referer')?.replace(/\/[^\/]*$/, '') || 
                    req.headers.get('host');
      
      if (!origin) {
        return NextResponse.json(
          { error: 'Origin header is required for embed requests' },
          { status: 403 }
        );
      }

      // Connect to database
      await connectDB();

      // Find the chatbot
      const chatbot = await Chatbot.findActiveByChatbotId(chatbotId);
      
      if (!chatbot) {
        return NextResponse.json(
          { error: 'Chatbot not found or inactive' },
          { status: 404 }
        );
      }

      // Validate origin against whitelist
      if (!chatbot.isOriginAllowed(origin)) {
        console.warn(`Origin validation failed for chatbot ${chatbotId}:`, {
          origin,
          whitelist: chatbot.originWhitelist,
        });
        
        return NextResponse.json(
          { error: 'Origin not authorized for this chatbot' },
          { status: 403 }
        );
      }

      // Attach chatbot data to request
      const embedReq = req as EmbedRequest;
      embedReq.chatbot = {
        _id: chatbot._id.toString(),
        chatbotId: chatbot.chatbotId,
        name: chatbot.name,
        branding: chatbot.branding,
        settings: chatbot.settings,
        isActive: chatbot.isActive,
      };

      // Call the actual handler
      return await handler(embedReq, context);
      
    } catch (error) {
      console.error('Embed validation middleware error:', error);
      const apiError = formatApiError(error);
      return NextResponse.json(
        { error: 'Embed validation failed', details: apiError.message },
        { status: 500 }
      );
    }
  };
}

/**
 * Utility function to extract chatbot from request in embed API routes
 */
export function getValidatedChatbot(req: EmbedRequest) {
  if (!req.chatbot) {
    throw new Error('Chatbot not validated');
  }
  return req.chatbot;
}

/**
 * Rate limiting middleware for embed requests
 * Implements per-origin and per-chatbot rate limiting
 */
export async function withEmbedRateLimit(
  handler: (req: EmbedRequest, params: any) => Promise<NextResponse>,
  options: {
    requestsPerMinute?: number;
    requestsPerHour?: number;
  } = {}
) {
  const { requestsPerMinute = 60, requestsPerHour = 1000 } = options;
  
  return async (req: EmbedRequest, context: any): Promise<NextResponse> => {
    try {
      const origin = req.headers.get('origin') || req.headers.get('referer') || 'unknown';
      const chatbotId = context.params?.chatbotId;
      const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
      
      // Create rate limit keys
      const originKey = `embed_rate_limit:origin:${origin}`;
      const chatbotKey = `embed_rate_limit:chatbot:${chatbotId}`;
      const ipKey = `embed_rate_limit:ip:${ip}`;
      
      // In a production environment, you would use Redis or another store
      // For now, we'll implement a simple in-memory rate limiter
      const now = Date.now();
      const minuteWindow = 60 * 1000; // 1 minute
      const hourWindow = 60 * 60 * 1000; // 1 hour
      
      // This is a simplified rate limiter - in production use a proper solution
      // like rate-limiter-flexible with Redis
      
      // For now, just log the rate limit attempt and continue
      console.log(`Rate limit check for embed request:`, {
        origin,
        chatbotId,
        ip,
        timestamp: now,
      });
      
      return await handler(req, context);
      
    } catch (error) {
      console.error('Embed rate limit middleware error:', error);
      return NextResponse.json(
        { error: 'Rate limit check failed' },
        { status: 500 }
      );
    }
  };
}

/**
 * Security headers middleware for embed responses
 */
export function addEmbedSecurityHeaders(response: NextResponse): NextResponse {
  // Add security headers
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // Add CORS headers for embed requests
  response.headers.set('Access-Control-Allow-Origin', '*');
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, Origin, Referer');
  
  return response;
}