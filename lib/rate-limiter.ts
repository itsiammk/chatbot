import { RateLimiterMemory, RateLimiterRedis } from 'rate-limiter-flexible';
import { NextRequest } from 'next/server';
import { User } from './models/User';
import { Chatbot } from './models/Chatbot';

// Base rate limiter configurations
const createRateLimiters = () => ({
  // Per IP rate limiting - 60 requests per minute (free plan default)
  ip: new RateLimiterMemory({
    keyPrefix: 'chat_ip',
    points: 60, // Number of requests
    duration: 60, // Per 60 seconds
    blockDuration: 60, // Block for 60 seconds if limit exceeded
  }),
  
  // Per chatbot rate limiting - 100 requests per minute (free plan default)
  chatbot: new RateLimiterMemory({
    keyPrefix: 'chat_chatbot',
    points: 100,
    duration: 60,
    blockDuration: 60,
  }),
  
  // Per session rate limiting - 20 requests per minute (free plan default)
  session: new RateLimiterMemory({
    keyPrefix: 'chat_session',
    points: 20,
    duration: 60,
    blockDuration: 60,
  }),
});

// Plan-based rate limiters
const planRateLimiters = {
  free: createRateLimiters(),
  pro: {
    ip: new RateLimiterMemory({
      keyPrefix: 'chat_ip_pro',
      points: 150,
      duration: 60,
      blockDuration: 60,
    }),
    chatbot: new RateLimiterMemory({
      keyPrefix: 'chat_chatbot_pro',
      points: 250,
      duration: 60,
      blockDuration: 60,
    }),
    session: new RateLimiterMemory({
      keyPrefix: 'chat_session_pro',
      points: 50,
      duration: 60,
      blockDuration: 60,
    }),
  },
  enterprise: {
    ip: new RateLimiterMemory({
      keyPrefix: 'chat_ip_enterprise',
      points: 300,
      duration: 60,
      blockDuration: 60,
    }),
    chatbot: new RateLimiterMemory({
      keyPrefix: 'chat_chatbot_enterprise',
      points: 500,
      duration: 60,
      blockDuration: 60,
    }),
    session: new RateLimiterMemory({
      keyPrefix: 'chat_session_enterprise',
      points: 100,
      duration: 60,
      blockDuration: 60,
    }),
  },
};

// Default to free plan limiters
const rateLimiters = planRateLimiters.free;

export interface RateLimitResult {
  allowed: boolean;
  remainingPoints?: number;
  msBeforeNext?: number;
  totalHits?: number;
}

/**
 * Get rate limiters for a specific plan
 */
async function getRateLimitersForChatbot(chatbotId: string) {
  try {
    const chatbot = await Chatbot.findByChatbotId(chatbotId);
    if (!chatbot) {
      return planRateLimiters.free; // Default to free plan
    }

    const user = await User.findById(chatbot.ownerId);
    if (!user) {
      return planRateLimiters.free; // Default to free plan
    }

    return planRateLimiters[user.plan as keyof typeof planRateLimiters] || planRateLimiters.free;
  } catch (error) {
    console.error('Error getting rate limiters for chatbot:', error);
    return planRateLimiters.free; // Default to free plan on error
  }
}

/**
 * Check rate limits for chat requests with plan-based limits
 */
export async function checkChatRateLimit(
  req: NextRequest,
  chatbotId: string,
  sessionId: string
): Promise<{
  ip: RateLimitResult;
  chatbot: RateLimitResult;
  session: RateLimitResult;
  allowed: boolean;
  plan?: string;
}> {
  const clientIP = getClientIP(req);
  
  try {
    // Get plan-specific rate limiters
    const limiters = await getRateLimitersForChatbot(chatbotId);
    
    // Check all rate limits concurrently
    const [ipResult, chatbotResult, sessionResult] = await Promise.allSettled([
      limiters.ip.consume(clientIP),
      limiters.chatbot.consume(chatbotId),
      limiters.session.consume(sessionId),
    ]);
    
    const results = {
      ip: processRateLimitResult(ipResult),
      chatbot: processRateLimitResult(chatbotResult),
      session: processRateLimitResult(sessionResult),
      allowed: true,
    };
    
    // Check if any rate limit was exceeded
    results.allowed = results.ip.allowed && results.chatbot.allowed && results.session.allowed;
    
    return results;
    
  } catch (error) {
    console.error('Rate limit check error:', error);
    // On error, allow the request but log the issue
    return {
      ip: { allowed: true },
      chatbot: { allowed: true },
      session: { allowed: true },
      allowed: true,
    };
  }
}

/**
 * Get rate limit status without consuming points
 */
export async function getRateLimitStatus(
  req: NextRequest,
  chatbotId: string,
  sessionId: string
): Promise<{
  ip: { remainingPoints: number; msBeforeNext: number };
  chatbot: { remainingPoints: number; msBeforeNext: number };
  session: { remainingPoints: number; msBeforeNext: number };
}> {
  const clientIP = getClientIP(req);
  
  try {
    // Get plan-specific rate limiters
    const limiters = await getRateLimitersForChatbot(chatbotId);
    
    const [ipRes, chatbotRes, sessionRes] = await Promise.all([
      limiters.ip.get(clientIP),
      limiters.chatbot.get(chatbotId),
      limiters.session.get(sessionId),
    ]);
    
    return {
      ip: {
        remainingPoints: ipRes?.remainingPoints ?? limiters.ip.points,
        msBeforeNext: ipRes?.msBeforeNext ?? 0,
      },
      chatbot: {
        remainingPoints: chatbotRes?.remainingPoints ?? limiters.chatbot.points,
        msBeforeNext: chatbotRes?.msBeforeNext ?? 0,
      },
      session: {
        remainingPoints: sessionRes?.remainingPoints ?? limiters.session.points,
        msBeforeNext: sessionRes?.msBeforeNext ?? 0,
      },
    };
  } catch (error) {
    console.error('Rate limit status error:', error);
    const defaultLimiters = planRateLimiters.free;
    return {
      ip: { remainingPoints: defaultLimiters.ip.points, msBeforeNext: 0 },
      chatbot: { remainingPoints: defaultLimiters.chatbot.points, msBeforeNext: 0 },
      session: { remainingPoints: defaultLimiters.session.points, msBeforeNext: 0 },
    };
  }
}

/**
 * Extract client IP from request
 */
function getClientIP(req: NextRequest): string {
  // Check various headers for the real IP
  const forwarded = req.headers.get('x-forwarded-for');
  const realIP = req.headers.get('x-real-ip');
  const cfConnectingIP = req.headers.get('cf-connecting-ip');
  
  if (forwarded) {
    // x-forwarded-for can contain multiple IPs, take the first one
    return forwarded.split(',')[0].trim();
  }
  
  if (realIP) {
    return realIP;
  }
  
  if (cfConnectingIP) {
    return cfConnectingIP;
  }
  
  // Fallback to a default IP if none found
  return '127.0.0.1';
}

/**
 * Process rate limit result from rate-limiter-flexible
 */
function processRateLimitResult(result: PromiseSettledResult<any>): RateLimitResult {
  if (result.status === 'fulfilled') {
    return {
      allowed: true,
      remainingPoints: result.value.remainingPoints,
      msBeforeNext: result.value.msBeforeNext,
      totalHits: result.value.totalHits,
    };
  } else {
    // Rate limit exceeded
    const error = result.reason;
    return {
      allowed: false,
      remainingPoints: error.remainingPoints || 0,
      msBeforeNext: error.msBeforeNext || 60000,
      totalHits: error.totalHits || 0,
    };
  }
}

/**
 * Create rate limit headers for response
 */
export function createRateLimitHeaders(results: {
  ip: RateLimitResult;
  chatbot: RateLimitResult;
  session: RateLimitResult;
}): Record<string, string> {
  const headers: Record<string, string> = {};
  
  // Use the most restrictive limits for headers
  const minRemaining = Math.min(
    results.ip.remainingPoints || 0,
    results.chatbot.remainingPoints || 0,
    results.session.remainingPoints || 0
  );
  
  const maxRetryAfter = Math.max(
    results.ip.msBeforeNext || 0,
    results.chatbot.msBeforeNext || 0,
    results.session.msBeforeNext || 0
  );
  
  headers['X-RateLimit-Remaining'] = minRemaining.toString();
  
  if (!results.ip.allowed || !results.chatbot.allowed || !results.session.allowed) {
    headers['Retry-After'] = Math.ceil(maxRetryAfter / 1000).toString();
  }
  
  return headers;
}

/**
 * Plan-based rate limit adjustments
 */
export function adjustRateLimitsForPlan(plan: string): {
  ipLimit: number;
  chatbotLimit: number;
  sessionLimit: number;
} {
  switch (plan) {
    case 'enterprise':
      return {
        ipLimit: 300,
        chatbotLimit: 500,
        sessionLimit: 100,
      };
    case 'pro':
      return {
        ipLimit: 150,
        chatbotLimit: 250,
        sessionLimit: 50,
      };
    case 'free':
    default:
      return {
        ipLimit: 60,
        chatbotLimit: 100,
        sessionLimit: 20,
      };
  }
}