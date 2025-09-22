/**
 * Monitoring and alerting system for the SaaS Chatbot Platform
 * Tracks system health, performance metrics, and critical errors
 */

import { logger, LogContext } from './logger';

export interface HealthCheck {
  name: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  responseTime?: number;
  error?: string;
  lastChecked: string;
  metadata?: Record<string, any>;
}

export interface SystemMetrics {
  timestamp: string;
  uptime: number;
  memory: {
    used: number;
    total: number;
    percentage: number;
  };
  cpu?: {
    usage: number;
  };
  requests: {
    total: number;
    errors: number;
    averageResponseTime: number;
  };
  database: {
    connections: number;
    queryTime: number;
  };
  external: {
    geminiApiCalls: number;
    geminiErrors: number;
    geminiAverageResponseTime: number;
  };
}

export interface Alert {
  id: string;
  level: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  timestamp: string;
  source: string;
  metadata?: Record<string, any>;
  resolved?: boolean;
  resolvedAt?: string;
}

/**
 * System monitoring and health check service
 */
class MonitoringService {
  private static instance: MonitoringService;
  private healthChecks: Map<string, HealthCheck> = new Map();
  private metrics: SystemMetrics[] = [];
  private alerts: Alert[] = [];
  private isMonitoring = false;
  private monitoringInterval?: NodeJS.Timeout;

  private constructor() {
    this.startMonitoring();
  }

  public static getInstance(): MonitoringService {
    if (!MonitoringService.instance) {
      MonitoringService.instance = new MonitoringService();
    }
    return MonitoringService.instance;
  }

  /**
   * Start system monitoring
   */
  startMonitoring(): void {
    if (this.isMonitoring) return;

    this.isMonitoring = true;
    logger.info('Starting system monitoring');

    // Run health checks every 30 seconds
    this.monitoringInterval = setInterval(() => {
      this.runHealthChecks();
      this.collectMetrics();
      this.checkAlertConditions();
    }, 30000);

    // Initial health check
    this.runHealthChecks();
  }

  /**
   * Stop system monitoring
   */
  stopMonitoring(): void {
    if (!this.isMonitoring) return;

    this.isMonitoring = false;
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
    }
    logger.info('Stopped system monitoring');
  }

  /**
   * Register a health check
   */
  registerHealthCheck(
    name: string,
    checkFunction: () => Promise<Omit<HealthCheck, 'name' | 'lastChecked'>>
  ): void {
    logger.debug(`Registered health check: ${name}`);
    
    // Store the check function for later execution
    (this as any)[`_check_${name}`] = checkFunction;
  }

  /**
   * Run all registered health checks
   */
  private async runHealthChecks(): Promise<void> {
    const checkPromises: Promise<void>[] = [];

    // Database health check
    checkPromises.push(this.checkDatabase());
    
    // Gemini API health check
    checkPromises.push(this.checkGeminiAPI());
    
    // Memory health check
    checkPromises.push(this.checkMemoryUsage());

    // Run all checks concurrently
    await Promise.allSettled(checkPromises);
  }

  /**
   * Database health check
   */
  private async checkDatabase(): Promise<void> {
    const startTime = Date.now();
    
    try {
      // Import here to avoid circular dependencies
      const { connectToDatabase } = await import('./database');
      
      await connectToDatabase();
      
      const responseTime = Date.now() - startTime;
      
      this.healthChecks.set('database', {
        name: 'database',
        status: responseTime < 1000 ? 'healthy' : 'degraded',
        responseTime,
        lastChecked: new Date().toISOString(),
        metadata: {
          connectionTime: responseTime,
        },
      });

      if (responseTime > 2000) {
        this.createAlert('warning', 'Database Slow Response', 
          `Database connection took ${responseTime}ms`, 'database');
      }

    } catch (error) {
      this.healthChecks.set('database', {
        name: 'database',
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Unknown error',
        lastChecked: new Date().toISOString(),
      });

      this.createAlert('critical', 'Database Connection Failed', 
        `Unable to connect to database: ${error}`, 'database');
    }
  }

  /**
   * Gemini API health check
   */
  private async checkGeminiAPI(): Promise<void> {
    const startTime = Date.now();
    
    try {
      // Import here to avoid circular dependencies
      const { geminiService } = await import('./services/gemini-service');
      
      const isHealthy = await geminiService.validateConnection();
      const responseTime = Date.now() - startTime;
      
      this.healthChecks.set('gemini', {
        name: 'gemini',
        status: isHealthy ? 'healthy' : 'unhealthy',
        responseTime,
        lastChecked: new Date().toISOString(),
        metadata: {
          apiResponseTime: responseTime,
        },
      });

      if (!isHealthy) {
        this.createAlert('critical', 'Gemini API Unavailable', 
          'Gemini API health check failed', 'gemini');
      }

    } catch (error) {
      this.healthChecks.set('gemini', {
        name: 'gemini',
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Unknown error',
        lastChecked: new Date().toISOString(),
      });

      this.createAlert('critical', 'Gemini API Error', 
        `Gemini API health check error: ${error}`, 'gemini');
    }
  }

  /**
   * Memory usage health check
   */
  private async checkMemoryUsage(): Promise<void> {
    try {
      const memoryUsage = process.memoryUsage();
      const totalMemory = memoryUsage.heapTotal;
      const usedMemory = memoryUsage.heapUsed;
      const memoryPercentage = (usedMemory / totalMemory) * 100;

      let status: HealthCheck['status'] = 'healthy';
      if (memoryPercentage > 90) status = 'unhealthy';
      else if (memoryPercentage > 75) status = 'degraded';

      this.healthChecks.set('memory', {
        name: 'memory',
        status,
        lastChecked: new Date().toISOString(),
        metadata: {
          usedMemory: Math.round(usedMemory / 1024 / 1024), // MB
          totalMemory: Math.round(totalMemory / 1024 / 1024), // MB
          percentage: Math.round(memoryPercentage),
        },
      });

      if (memoryPercentage > 85) {
        this.createAlert('warning', 'High Memory Usage', 
          `Memory usage at ${Math.round(memoryPercentage)}%`, 'memory');
      }

    } catch (error) {
      this.healthChecks.set('memory', {
        name: 'memory',
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Unknown error',
        lastChecked: new Date().toISOString(),
      });
    }
  }

  /**
   * Collect system metrics
   */
  private collectMetrics(): void {
    try {
      const memoryUsage = process.memoryUsage();
      
      const metrics: SystemMetrics = {
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: {
          used: memoryUsage.heapUsed,
          total: memoryUsage.heapTotal,
          percentage: (memoryUsage.heapUsed / memoryUsage.heapTotal) * 100,
        },
        requests: {
          total: 0, // Would be tracked by middleware
          errors: 0, // Would be tracked by error handler
          averageResponseTime: 0, // Would be calculated from logs
        },
        database: {
          connections: 0, // Would be tracked by database connection pool
          queryTime: 0, // Would be tracked by database queries
        },
        external: {
          geminiApiCalls: 0, // Would be tracked by Gemini service
          geminiErrors: 0, // Would be tracked by Gemini service
          geminiAverageResponseTime: 0, // Would be tracked by Gemini service
        },
      };

      // Keep only last 100 metrics entries
      this.metrics.push(metrics);
      if (this.metrics.length > 100) {
        this.metrics = this.metrics.slice(-100);
      }

    } catch (error) {
      logger.error('Failed to collect metrics', { error });
    }
  }

  /**
   * Check for alert conditions
   */
  private checkAlertConditions(): void {
    // Check for unhealthy services
    for (const [name, check] of this.healthChecks) {
      if (check.status === 'unhealthy') {
        const existingAlert = this.alerts.find(
          alert => alert.source === name && !alert.resolved
        );

        if (!existingAlert) {
          this.createAlert('critical', `${name} Service Unhealthy`, 
            `${name} service is reporting unhealthy status`, name);
        }
      }
    }

    // Auto-resolve alerts for healthy services
    this.alerts.forEach(alert => {
      if (!alert.resolved) {
        const healthCheck = this.healthChecks.get(alert.source);
        if (healthCheck && healthCheck.status === 'healthy') {
          this.resolveAlert(alert.id);
        }
      }
    });
  }

  /**
   * Create a new alert
   */
  createAlert(
    level: Alert['level'],
    title: string,
    message: string,
    source: string,
    metadata?: Record<string, any>
  ): void {
    const alert: Alert = {
      id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      level,
      title,
      message,
      timestamp: new Date().toISOString(),
      source,
      metadata,
    };

    this.alerts.push(alert);

    // Log the alert
    const logLevel = level === 'critical' ? 'fatal' : level === 'warning' ? 'warn' : 'info';
    logger[logLevel](`Alert created: ${title}`, {
      alertId: alert.id,
      alertLevel: level,
      alertSource: source,
      alertMessage: message,
      metadata,
    });

    // Send notifications for critical alerts
    if (level === 'critical') {
      this.sendCriticalAlertNotification(alert);
    }

    // Keep only last 1000 alerts
    if (this.alerts.length > 1000) {
      this.alerts = this.alerts.slice(-1000);
    }
  }

  /**
   * Resolve an alert
   */
  resolveAlert(alertId: string): void {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert && !alert.resolved) {
      alert.resolved = true;
      alert.resolvedAt = new Date().toISOString();

      logger.info(`Alert resolved: ${alert.title}`, {
        alertId: alert.id,
        alertLevel: alert.level,
        alertSource: alert.source,
        resolvedAt: alert.resolvedAt,
      });
    }
  }

  /**
   * Send critical alert notifications
   */
  private sendCriticalAlertNotification(alert: Alert): void {
    // In production, this would integrate with:
    // - Slack webhooks
    // - Email notifications
    // - SMS alerts
    // - PagerDuty
    // - Discord webhooks

    logger.fatal(`🚨 CRITICAL ALERT: ${alert.title}`, {
      alertId: alert.id,
      message: alert.message,
      source: alert.source,
      timestamp: alert.timestamp,
      metadata: alert.metadata,
    });

    // Example webhook call (would be implemented in production)
    // this.sendSlackAlert(alert);
    // this.sendEmailAlert(alert);
  }

  /**
   * Get current system health status
   */
  getHealthStatus(): { status: 'healthy' | 'degraded' | 'unhealthy'; checks: HealthCheck[] } {
    const checks = Array.from(this.healthChecks.values());
    
    let overallStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
    
    for (const check of checks) {
      if (check.status === 'unhealthy') {
        overallStatus = 'unhealthy';
        break;
      } else if (check.status === 'degraded' && overallStatus === 'healthy') {
        overallStatus = 'degraded';
      }
    }

    return { status: overallStatus, checks };
  }

  /**
   * Get recent metrics
   */
  getMetrics(limit: number = 10): SystemMetrics[] {
    return this.metrics.slice(-limit);
  }

  /**
   * Get recent alerts
   */
  getAlerts(limit: number = 50, includeResolved: boolean = false): Alert[] {
    let alerts = includeResolved 
      ? this.alerts 
      : this.alerts.filter(alert => !alert.resolved);
    
    return alerts.slice(-limit).reverse(); // Most recent first
  }
}

// Export singleton instance
export const monitoring = MonitoringService.getInstance();

// Export types
export type { HealthCheck, SystemMetrics, Alert };