/**
 * Centralized error handling utilities for the SaaS Chatbot Platform
 * Provides consistent error handling across API routes and services
 */

import { NextRequest, NextResponse } from 'next/server';
import { logger, LogContext } from './logger';

export type ErrorCode = 
  | 'VALIDATION_ERROR'
  | 'AUTHENTICATION_ERROR'
  | 'AUTHORIZATION_ERROR'
  | 'NOT_FOUND_ERROR'
  | 'RATE_LIMIT_ERROR'
  | 'QUOTA_EXCEEDED_ERROR'
  | 'EXTERNAL_API_ERROR'
  | 'DATABASE_ERROR'
  | 'INTERNAL_SERVER_ERROR'
  | 'BAD_REQUEST_ERROR'
  | 'ORIGIN_NOT_ALLOWED_ERROR'
  | 'SESSION_INVALID_ERROR'
  | 'PII_DETECTION_ERROR'
  | 'GEMINI_API_ERROR'
  | 'KNOWLEDGE_BASE_ERROR';

export interface ApiError extends Error {
  code: ErrorCode;
  statusCode: number;
  context?: LogContext;
  userMessage?: string;
  retryable?: boolean;
  upgradeRequired?: boolean;
}

export interface ErrorResponse {
  error: string;
  code?: ErrorCode;
  details?: string;
  timestamp: string;
  requestId?: string;
  retryAfter?: number;
  upgradeRequired?: boolean;
  supportInfo?: {
    message: string;
    contactUrl?: string;
  };
}

/**
 * Custom error classes for different error types
 */
export class ValidationError extends Error implements ApiError {
  code: ErrorCode = 'VALIDATION_ERROR';
  statusCode = 400;
  context?: LogContext;
  userMessage?: string;
  retryable = false;

  constructor(message: string, userMessage?: string, context?: LogContext) {
    super(message);
    this.name = 'ValidationError';
    this.userMessage = userMessage || 'Invalid input provided';
    this.context = context;
  }
}

export class AuthenticationError extends Error implements ApiError {
  code: ErrorCode = 'AUTHENTICATION_ERROR';
  statusCode = 401;
  context?: LogContext;
  userMessage = 'Authentication required';
  retryable = false;

  constructor(message: string, context?: LogContext) {
    super(message);
    this.name = 'AuthenticationError';
    this.context = context;
  }
}

export class AuthorizationError extends Error implements ApiError {
  code: ErrorCode = 'AUTHORIZATION_ERROR';
  statusCode = 403;
  context?: LogContext;
  userMessage = 'Access denied';
  retryable = false;

  constructor(message: string, userMessage?: string, context?: LogContext) {
    super(message);
    this.name = 'AuthorizationError';
    this.userMessage = userMessage || 'Access denied';
    this.context = context;
  }
}

export class NotFoundError extends Error implements ApiError {
  code: ErrorCode = 'NOT_FOUND_ERROR';
  statusCode = 404;
  context?: LogContext;
  userMessage = 'Resource not found';
  retryable = false;

  constructor(message: string, userMessage?: string, context?: LogContext) {
    super(message);
    this.name = 'NotFoundError';
    this.userMessage = userMessage || 'Resource not found';
    this.context = context;
  }
}

export class RateLimitError extends Error implements ApiError {
  code: ErrorCode = 'RATE_LIMIT_ERROR';
  statusCode = 429;
  context?: LogContext;
  userMessage = 'Rate limit exceeded';
  retryable = true;
  upgradeRequired?: boolean;

  constructor(message: string, retryAfter?: number, upgradeRequired = false, context?: LogContext) {
    super(message);
    this.name = 'RateLimitError';
    this.userMessage = upgradeRequired 
      ? 'Rate limit exceeded. Upgrade your plan for higher limits.'
      : 'Rate limit exceeded. Please try again later.';
    this.retryable = true;
    this.upgradeRequired = upgradeRequired;
    this.context = { ...context, retryAfter };
  }
}

export class QuotaExceededError extends Error implements ApiError {
  code: ErrorCode = 'QUOTA_EXCEEDED_ERROR';
  statusCode = 429;
  context?: LogContext;
  userMessage = 'Usage quota exceeded';
  retryable = false;
  upgradeRequired = true;

  constructor(message: string, context?: LogContext) {
    super(message);
    this.name = 'QuotaExceededError';
    this.userMessage = 'Usage quota exceeded. Please upgrade your plan.';
    this.upgradeRequired = true;
    this.context = context;
  }
}

export class ExternalApiError extends Error implements ApiError {
  code: ErrorCode = 'EXTERNAL_API_ERROR';
  statusCode = 502;
  context?: LogContext;
  userMessage = 'External service temporarily unavailable';
  retryable = true;

  constructor(message: string, service: string, context?: LogContext) {
    super(message);
    this.name = 'ExternalApiError';
    this.userMessage = `${service} is temporarily unavailable. Please try again later.`;
    this.retryable = true;
    this.context = { ...context, service };
  }
}

export class DatabaseError extends Error implements ApiError {
  code: ErrorCode = 'DATABASE_ERROR';
  statusCode = 500;
  context?: LogContext;
  userMessage = 'Database operation failed';
  retryable = true;

  constructor(message: string, operation?: string, context?: LogContext) {
    super(message);
    this.name = 'DatabaseError';
    this.userMessage = 'A database error occurred. Please try again.';
    this.retryable = true;
    this.context = { ...context, operation };
  }
}

/**
 * Error handler middleware for API routes
 */
export class ApiErrorHandler {
  /**
   * Handle errors in API routes with consistent logging and response format
   */
  static async handleError(
    error: unknown,
    request: NextRequest,
    context?: LogContext
  ): Promise<NextResponse> {
    const requestId = this.generateRequestId();
    const startTime = Date.now();

    // Extract request context
    const requestContext: LogContext = {
      ...context,
      requestId,
      method: request.method,
      endpoint: request.nextUrl.pathname,
      userAgent: request.headers.get('user-agent') || undefined,
      origin: request.headers.get('origin') || undefined,
      ipAddress: this.getClientIP(request),
    };

    let apiError: ApiError;

    // Convert unknown error to ApiError
    if (this.isApiError(error)) {
      apiError = error;
    } else if (error instanceof Error) {
      apiError = this.convertToApiError(error);
    } else {
      apiError = new DatabaseError('Unknown error occurred');
    }

    // Add request context to error context
    apiError.context = { ...apiError.context, ...requestContext };

    // Log the error
    const logLevel = apiError.statusCode >= 500 ? 'error' : 'warn';
    logger[logLevel](`API Error: ${apiError.message}`, {
      ...apiError.context,
      error: apiError,
      statusCode: apiError.statusCode,
      responseTime: Date.now() - startTime,
    });

    // Create error response
    const errorResponse: ErrorResponse = {
      error: apiError.userMessage || 'An error occurred',
      code: apiError.code,
      timestamp: new Date().toISOString(),
      requestId,
    };

    // Add additional fields based on error type
    if (apiError instanceof RateLimitError && apiError.context?.retryAfter) {
      errorResponse.retryAfter = apiError.context.retryAfter;
    }

    if (apiError.upgradeRequired) {
      errorResponse.upgradeRequired = true;
    }

    // Add support information for 5xx errors
    if (apiError.statusCode >= 500) {
      errorResponse.supportInfo = {
        message: 'If this problem persists, please contact support.',
        contactUrl: '/support',
      };
    }

    // Set response headers
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Request-ID': requestId,
      'X-Response-Time': `${Date.now() - startTime}ms`,
    };

    // Add CORS headers if origin is present
    const origin = request.headers.get('origin');
    if (origin) {
      headers['Access-Control-Allow-Origin'] = origin;
      headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
    }

    // Add retry-after header for rate limits
    if (apiError instanceof RateLimitError && apiError.context?.retryAfter) {
      headers['Retry-After'] = apiError.context.retryAfter.toString();
    }

    return NextResponse.json(errorResponse, {
      status: apiError.statusCode,
      headers,
    });
  }

  /**
   * Check if error is already an ApiError
   */
  private static isApiError(error: unknown): error is ApiError {
    return error instanceof Error && 'code' in error && 'statusCode' in error;
  }

  /**
   * Convert generic Error to ApiError
   */
  private static convertToApiError(error: Error): ApiError {
    // Handle specific error types
    if (error.name === 'ValidationError') {
      return new ValidationError(error.message);
    }

    if (error.name === 'CastError' || error.name === 'MongoError') {
      return new DatabaseError(error.message);
    }

    if (error.message.includes('rate limit') || error.message.includes('too many requests')) {
      return new RateLimitError(error.message);
    }

    if (error.message.includes('not found')) {
      return new NotFoundError(error.message);
    }

    if (error.message.includes('unauthorized') || error.message.includes('authentication')) {
      return new AuthenticationError(error.message);
    }

    if (error.message.includes('forbidden') || error.message.includes('access denied')) {
      return new AuthorizationError(error.message);
    }

    // Default to internal server error
    return {
      ...error,
      code: 'INTERNAL_SERVER_ERROR' as ErrorCode,
      statusCode: 500,
      userMessage: 'An internal server error occurred',
      retryable: true,
    } as ApiError;
  }

  /**
   * Generate unique request ID
   */
  private static generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Extract client IP address from request
   */
  private static getClientIP(request: NextRequest): string {
    const forwarded = request.headers.get('x-forwarded-for');
    const realIP = request.headers.get('x-real-ip');
    const remoteAddr = request.headers.get('remote-addr');

    if (forwarded) {
      return forwarded.split(',')[0].trim();
    }

    return realIP || remoteAddr || 'unknown';
  }
}

/**
 * Utility functions for error handling
 */
export const ErrorUtils = {
  /**
   * Create a user-friendly error message
   */
  getUserFriendlyMessage(error: ApiError): string {
    const messages: Record<ErrorCode, string> = {
      VALIDATION_ERROR: 'Please check your input and try again.',
      AUTHENTICATION_ERROR: 'Please sign in to continue.',
      AUTHORIZATION_ERROR: 'You don\'t have permission to perform this action.',
      NOT_FOUND_ERROR: 'The requested resource was not found.',
      RATE_LIMIT_ERROR: 'You\'re sending requests too quickly. Please slow down.',
      QUOTA_EXCEEDED_ERROR: 'You\'ve reached your usage limit. Please upgrade your plan.',
      EXTERNAL_API_ERROR: 'Our AI service is temporarily unavailable. Please try again.',
      DATABASE_ERROR: 'A temporary error occurred. Please try again.',
      INTERNAL_SERVER_ERROR: 'Something went wrong on our end. Please try again.',
      BAD_REQUEST_ERROR: 'Invalid request. Please check your input.',
      ORIGIN_NOT_ALLOWED_ERROR: 'This website is not authorized to use this chatbot.',
      SESSION_INVALID_ERROR: 'Your session has expired. Please refresh the page.',
      PII_DETECTION_ERROR: 'Unable to process message due to privacy settings.',
      GEMINI_API_ERROR: 'AI service is temporarily unavailable.',
      KNOWLEDGE_BASE_ERROR: 'Unable to search knowledge base at this time.',
    };

    return error.userMessage || messages[error.code] || 'An unexpected error occurred.';
  },

  /**
   * Check if error is retryable
   */
  isRetryable(error: ApiError): boolean {
    return error.retryable === true;
  },

  /**
   * Check if error requires upgrade
   */
  requiresUpgrade(error: ApiError): boolean {
    return error.upgradeRequired === true;
  },
};

// Error classes and utilities are already exported above