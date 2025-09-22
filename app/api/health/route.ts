import { NextRequest, NextResponse } from 'next/server';
import { monitoring } from '@/lib/monitoring';
import { logger } from '@/lib/logger';
import { withPublicMiddleware } from '@/lib/api-middleware';

/**
 * GET /api/health - System health check endpoint
 */
async function healthHandler(request: NextRequest): Promise<NextResponse> {
  try {
    const healthStatus = monitoring.getHealthStatus();
    const metrics = monitoring.getMetrics(1); // Get latest metrics
    const alerts = monitoring.getAlerts(10, false); // Get unresolved alerts

    const response = {
      status: healthStatus.status,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: process.env.npm_package_version || '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      checks: healthStatus.checks,
      metrics: metrics[0] || null,
      alerts: alerts.length,
      activeAlerts: alerts.filter(alert => alert.level === 'critical').length,
    };

    // Log health check request
    logger.info('Health check requested', {
      status: healthStatus.status,
      checksCount: healthStatus.checks.length,
      alertsCount: alerts.length,
    });

    // Return appropriate status code based on health
    const statusCode = healthStatus.status === 'healthy' ? 200 : 
                      healthStatus.status === 'degraded' ? 200 : 503;

    return NextResponse.json(response, { status: statusCode });

  } catch (error) {
    logger.error('Health check failed', { error });
    
    return NextResponse.json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Health check failed',
    }, { status: 503 });
  }
}

/**
 * GET /api/health/detailed - Detailed health information (for internal monitoring)
 */
async function detailedHealthHandler(request: NextRequest): Promise<NextResponse> {
  try {
    const healthStatus = monitoring.getHealthStatus();
    const metrics = monitoring.getMetrics(10);
    const alerts = monitoring.getAlerts(50, true);

    const response = {
      status: healthStatus.status,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: process.env.npm_package_version || '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      checks: healthStatus.checks,
      metrics,
      alerts,
      system: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        memory: process.memoryUsage(),
        pid: process.pid,
      },
    };

    return NextResponse.json(response);

  } catch (error) {
    logger.error('Detailed health check failed', { error });
    
    return NextResponse.json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Detailed health check failed',
    }, { status: 503 });
  }
}

// Export handlers with middleware
export const GET = withPublicMiddleware(async (request: NextRequest) => {
  const url = new URL(request.url);
  
  if (url.pathname.endsWith('/detailed')) {
    return detailedHealthHandler(request);
  }
  
  return healthHandler(request);
}, {
  logging: {
    logRequests: false, // Don't log health check requests to reduce noise
    logResponses: false,
  },
});

/**
 * POST /api/health/alert - Create manual alert (for testing)
 */
export const POST = withPublicMiddleware(async (request: NextRequest) => {
  try {
    const body = await request.json();
    const { level, title, message, source } = body;

    if (!level || !title || !message || !source) {
      return NextResponse.json({
        error: 'Missing required fields: level, title, message, source',
      }, { status: 400 });
    }

    if (!['info', 'warning', 'critical'].includes(level)) {
      return NextResponse.json({
        error: 'Invalid level. Must be: info, warning, or critical',
      }, { status: 400 });
    }

    monitoring.createAlert(level, title, message, source, {
      manual: true,
      createdBy: 'api',
    });

    logger.info('Manual alert created via API', {
      level,
      title,
      source,
    });

    return NextResponse.json({
      success: true,
      message: 'Alert created successfully',
    });

  } catch (error) {
    logger.error('Failed to create manual alert', { error });
    
    return NextResponse.json({
      error: 'Failed to create alert',
    }, { status: 500 });
  }
});