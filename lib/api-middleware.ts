/**
 * API middleware for consistent error handling, logging, and request processing
 */

import { NextRequest, NextResponse } from 'next/server';
import { logger, LogContext } from './logger';
import { ApiErrorHandler } from './error-handler';

export interface ApiHandler {
  (request: NextRequest, context?: any): Promise<NextResponse>;
}

export interface MiddlewareOptions {
  requireAuth?: boolean;
  rateLimit?: {
    requests: number;
    window: number; // in seconds
  };
  cors?: {
    origins?: string[];
    methods?: string[];
    headers?: string[];
  };
  logging?: {
    logRequests?: boolean;
    logResponses?: boolean;
    logBody?: boolean;
  };
}

/**
 * Wrap API handlers with consistent error handling, logging, and middleware
 */
export function withApiMiddleware(
  handler: ApiHandler,
  options: MiddlewareOptions = {}
) {
  return async (request: NextRequest, context?: any): Promise<NextResponse> => {
    const startTime = Date.now();
    const requestId = generateRequestId();
    
    // Create request context for logging
    const requestContext: LogContext = {
      requestId,
      method: request.method,
      endpoint: request.nextUrl.pathname,
      userAgent: request.headers.get('user-agent') || undefined,
      origin: request.headers.get('origin') || undefined,
      ipAddress: getClientIP(request),
    };

    // Create child logger with request context
    const requestLogger = logger.child(requestContext);

    try {
      // Log incoming request
      if (options.logging?.logRequests !== false) {
        requestLogger.apiRequest('Incoming API request', {
          query: Object.fromEntries(request.nextUrl.searchParams),
          headers: options.logging?.logBody ? Object.fromEntries(request.headers) : undefined,
        });
      }

      // Handle CORS preflight requests
      if (request.method === 'OPTIONS') {
        return handleCorsPreflightRequest(request, options.cors);
      }

      // Apply CORS headers if configured
      const corsHeaders = getCorsHeaders(request, options.cors);

      // Execute the handler
      const response = await handler(request, context);

      // Add common headers
      const headers = new Headers(response.headers);
      headers.set('X-Request-ID', requestId);
      headers.set('X-Response-Time', `${Date.now() - startTime}ms`);

      // Add CORS headers
      Object.entries(corsHeaders).forEach(([key, value]) => {
        headers.set(key, value);
      });

      // Create new response with updated headers
      const finalResponse = new NextResponse(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });

      // Log successful response
      if (options.logging?.logResponses !== false) {
        requestLogger.apiResponse('API response sent', {
          statusCode: response.status,
          responseTime: Date.now() - startTime,
        });
      }

      return finalResponse;

    } catch (error) {
      // Handle errors with consistent error handler
      requestLogger.error('API handler error', {
        error: error instanceof Error ? error.message : String(error),
        responseTime: Date.now() - startTime,
      });

      return ApiErrorHandler.handleError(error, request, requestContext);
    }
  };
}

/**
 * Middleware specifically for authenticated endpoints
 */
export function withAuthMiddleware(handler: ApiHandler, options: MiddlewareOptions = {}) {
  return withApiMiddleware(handler, {
    ...options,
    requireAuth: true,
  });
}

/**
 * Middleware for public endpoints (like chat API)
 */
export function withPublicMiddleware(handler: ApiHandler, options: MiddlewareOptions = {}) {
  return withApiMiddleware(handler, {
    ...options,
    requireAuth: false,
    cors: {
      origins: ['*'], // Allow all origins for public endpoints
      methods: ['GET', 'POST', 'OPTIONS'],
      headers: ['Content-Type', 'Authorization', 'X-Requested-With'],
      ...options.cors,
    },
  });
}

/**
 * Handle CORS preflight requests
 */
function handleCorsPreflightRequest(
  request: NextRequest,
  corsOptions?: MiddlewareOptions['cors']
): NextResponse {
  const origin = request.headers.get('origin');
  const corsHeaders = getCorsHeaders(request, corsOptions);

  return new NextResponse(null, {
    status: 200,
    headers: {
      ...corsHeaders,
      'Access-Control-Max-Age': '86400', // 24 hours
    },
  });
}

/**
 * Get CORS headers based on configuration
 */
function getCorsHeaders(
  request: NextRequest,
  corsOptions?: MiddlewareOptions['cors']
): Record<string, string> {
  const origin = request.headers.get('origin');
  const headers: Record<string, string> = {};

  if (!corsOptions) {
    return headers;
  }

  // Handle origin
  if (corsOptions.origins) {
    if (corsOptions.origins.includes('*')) {
      headers['Access-Control-Allow-Origin'] = '*';
    } else if (origin && corsOptions.origins.includes(origin)) {
      headers['Access-Control-Allow-Origin'] = origin;
      headers['Vary'] = 'Origin';
    }
  } else if (origin) {
    // Default: allow the requesting origin
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Vary'] = 'Origin';
  }

  // Handle methods
  if (corsOptions.methods) {
    headers['Access-Control-Allow-Methods'] = corsOptions.methods.join(', ');
  }

  // Handle headers
  if (corsOptions.headers) {
    headers['Access-Control-Allow-Headers'] = corsOptions.headers.join(', ');
  }

  return headers;
}

/**
 * Generate unique request ID
 */
function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Extract client IP address from request
 */
function getClientIP(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  const realIP = request.headers.get('x-real-ip');
  const remoteAddr = request.headers.get('remote-addr');

  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }

  return realIP || remoteAddr || 'unknown';
}

/**
 * Utility to create error responses with consistent format
 */
export function createErrorResponse(
  message: string,
  statusCode: number = 500,
  details?: any
): NextResponse {
  return NextResponse.json(
    {
      error: message,
      timestamp: new Date().toISOString(),
      ...(details && { details }),
    },
    { status: statusCode }
  );
}

/**
 * Utility to create success responses with consistent format
 */
export function createSuccessResponse(
  data: any,
  statusCode: number = 200,
  message?: string
): NextResponse {
  return NextResponse.json(
    {
      success: true,
      ...(message && { message }),
      data,
      timestamp: new Date().toISOString(),
    },
    { status: statusCode }
  );
}

/**
 * Middleware for handling async operations with timeout
 */
export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number = 30000,
  timeoutMessage: string = 'Operation timed out'
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs)
    ),
  ]);
}

/**
 * Utility to validate request body against a schema
 */
export async function validateRequestBody<T>(
  request: NextRequest,
  validator: (body: any) => T | Promise<T>
): Promise<T> {
  try {
    const body = await request.json();
    return await validator(body);
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error('Invalid JSON in request body');
    }
    throw error;
  }
}

/**
 * Rate limiting utility (simple in-memory implementation)
 */
class SimpleRateLimiter {
  private requests = new Map<string, number[]>();

  isAllowed(key: string, limit: number, windowMs: number): boolean {
    const now = Date.now();
    const windowStart = now - windowMs;

    // Get existing requests for this key
    const keyRequests = this.requests.get(key) || [];

    // Filter out requests outside the window
    const validRequests = keyRequests.filter(time => time > windowStart);

    // Check if we're under the limit
    if (validRequests.length >= limit) {
      return false;
    }

    // Add current request
    validRequests.push(now);
    this.requests.set(key, validRequests);

    // Clean up old entries periodically
    if (Math.random() < 0.01) { // 1% chance
      this.cleanup(windowStart);
    }

    return true;
  }

  private cleanup(cutoff: number) {
    for (const [key, requests] of this.requests.entries()) {
      const validRequests = requests.filter(time => time > cutoff);
      if (validRequests.length === 0) {
        this.requests.delete(key);
      } else {
        this.requests.set(key, validRequests);
      }
    }
  }
}

export const rateLimiter = new SimpleRateLimiter();