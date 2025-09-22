import { NextRequest, NextResponse } from 'next/server';
import { withPublicMiddleware, validateRequestBody } from '@/lib/api-middleware';
import { logger } from '@/lib/logger';
import { monitoring } from '@/lib/monitoring';
import { ValidationError } from '@/lib/error-handler';

interface ErrorReport {
  message: string;
  stack?: string;
  url: string;
  userAgent: string;
  timestamp: string;
  userId?: string;
  sessionId?: string;
  componentStack?: string;
  errorBoundary?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  metadata?: Record<string, any>;
}

/**
 * POST /api/errors - Client-side error reporting endpoint
 */
async function errorReportHandler(request: NextRequest): Promise<NextResponse> {
  const errorReport = await validateRequestBody(request, (data: any): ErrorReport => {
    const {
      message,
      stack,
      url,
      userAgent,
      timestamp,
      userId,
      sessionId,
      componentStack,
      errorBoundary,
      severity = 'medium',
      metadata,
    } = data;

    // Validate required fields
    if (!message || typeof message !== 'string') {
      throw new ValidationError('Error message is required');
    }

    if (!url || typeof url !== 'string') {
      throw new ValidationError('URL is required');
    }

    if (!userAgent || typeof userAgent !== 'string') {
      throw new ValidationError('User agent is required');
    }

    if (!timestamp || typeof timestamp !== 'string') {
      throw new ValidationError('Timestamp is required');
    }

    if (!['low', 'medium', 'high', 'critical'].includes(severity)) {
      throw new ValidationError('Invalid severity level');
    }

    return {
      message,
      stack,
      url,
      userAgent,
      timestamp,
      userId,
      sessionId,
      componentStack,
      errorBoundary,
      severity,
      metadata,
    };
  });

  // Log the client-side error
  const logLevel = errorReport.severity === 'critical' ? 'fatal' : 
                   errorReport.severity === 'high' ? 'error' :
                   errorReport.severity === 'medium' ? 'warn' : 'info';

  logger[logLevel]('Client-side error reported', {
    error: errorReport.message,
    stack: errorReport.stack,
    url: errorReport.url,
    userAgent: errorReport.userAgent,
    userId: errorReport.userId,
    sessionId: errorReport.sessionId,
    componentStack: errorReport.componentStack,
    errorBoundary: errorReport.errorBoundary,
    severity: errorReport.severity,
    metadata: errorReport.metadata,
    type: 'client_error',
  });

  // Create alert for high severity errors
  if (errorReport.severity === 'critical' || errorReport.severity === 'high') {
    monitoring.createAlert(
      errorReport.severity === 'critical' ? 'critical' : 'warning',
      `Client Error: ${errorReport.message}`,
      `Client-side error occurred: ${errorReport.message}`,
      'client',
      {
        url: errorReport.url,
        userAgent: errorReport.userAgent,
        userId: errorReport.userId,
        sessionId: errorReport.sessionId,
        errorBoundary: errorReport.errorBoundary,
      }
    );
  }

  // In production, you might want to:
  // 1. Store errors in a database for analysis
  // 2. Send to external error tracking services (Sentry, Bugsnag, etc.)
  // 3. Aggregate similar errors to avoid spam
  // 4. Rate limit error reports per user/session

  return NextResponse.json({
    success: true,
    message: 'Error report received',
    reportId: `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
  });
}

/**
 * GET /api/errors/stats - Error statistics (for internal monitoring)
 */
async function errorStatsHandler(request: NextRequest): Promise<NextResponse> {
  // This would typically query a database for error statistics
  // For now, we'll return mock data
  
  const stats = {
    last24Hours: {
      total: 0,
      byLevel: {
        low: 0,
        medium: 0,
        high: 0,
        critical: 0,
      },
      byComponent: {},
      topErrors: [],
    },
    last7Days: {
      total: 0,
      byLevel: {
        low: 0,
        medium: 0,
        high: 0,
        critical: 0,
      },
      trend: [], // Daily counts
    },
    systemHealth: monitoring.getHealthStatus(),
    activeAlerts: monitoring.getAlerts(10, false).length,
  };

  return NextResponse.json(stats);
}

// Export handlers with middleware
export const POST = withPublicMiddleware(errorReportHandler, {
  cors: {
    origins: ['*'], // Allow error reports from any origin
    methods: ['POST', 'OPTIONS'],
    headers: ['Content-Type'],
  },
  logging: {
    logRequests: false, // Don't double-log error reports
    logResponses: false,
  },
});

export const GET = withPublicMiddleware(errorStatsHandler, {
  logging: {
    logRequests: false,
    logResponses: false,
  },
});