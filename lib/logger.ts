/**
 * Structured logging utility for the SaaS Chatbot Platform
 * Provides consistent logging across the application with different log levels
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal';

export interface LogContext {
  userId?: string;
  chatbotId?: string;
  sessionId?: string;
  requestId?: string;
  userAgent?: string;
  ipAddress?: string;
  origin?: string;
  endpoint?: string;
  method?: string;
  statusCode?: number;
  responseTime?: number;
  error?: Error | string;
  metadata?: Record<string, any>;
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: LogContext;
  stack?: string;
}

class Logger {
  private static instance: Logger;
  private isDevelopment: boolean;
  private logLevel: LogLevel;

  private constructor() {
    this.isDevelopment = process.env.NODE_ENV === 'development';
    this.logLevel = (process.env.LOG_LEVEL as LogLevel) || 'info';
  }

  public static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  /**
   * Log debug information (development only)
   */
  debug(message: string, context?: LogContext): void {
    if (this.shouldLog('debug')) {
      this.log('debug', message, context);
    }
  }

  /**
   * Log general information
   */
  info(message: string, context?: LogContext): void {
    if (this.shouldLog('info')) {
      this.log('info', message, context);
    }
  }

  /**
   * Log warnings
   */
  warn(message: string, context?: LogContext): void {
    if (this.shouldLog('warn')) {
      this.log('warn', message, context);
    }
  }

  /**
   * Log errors
   */
  error(message: string, context?: LogContext): void {
    if (this.shouldLog('error')) {
      this.log('error', message, context);
    }
  }

  /**
   * Log fatal errors that require immediate attention
   */
  fatal(message: string, context?: LogContext): void {
    if (this.shouldLog('fatal')) {
      this.log('fatal', message, context);
      
      // In production, this would trigger alerts
      if (!this.isDevelopment) {
        this.triggerAlert(message, context);
      }
    }
  }

  /**
   * Log API requests with structured data
   */
  apiRequest(message: string, context: LogContext): void {
    this.info(`API Request: ${message}`, {
      ...context,
      type: 'api_request',
    });
  }

  /**
   * Log API responses with structured data
   */
  apiResponse(message: string, context: LogContext): void {
    const level = this.getResponseLogLevel(context.statusCode);
    this.log(level, `API Response: ${message}`, {
      ...context,
      type: 'api_response',
    });
  }

  /**
   * Log security events
   */
  security(message: string, context?: LogContext): void {
    this.warn(`Security Event: ${message}`, {
      ...context,
      type: 'security',
    });
  }

  /**
   * Log business events (user actions, chatbot interactions)
   */
  business(message: string, context?: LogContext): void {
    this.info(`Business Event: ${message}`, {
      ...context,
      type: 'business',
    });
  }

  /**
   * Log performance metrics
   */
  performance(message: string, context?: LogContext): void {
    this.info(`Performance: ${message}`, {
      ...context,
      type: 'performance',
    });
  }

  /**
   * Core logging method
   */
  private log(level: LogLevel, message: string, context?: LogContext): void {
    const logEntry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      context,
    };

    // Add stack trace for errors
    if (level === 'error' || level === 'fatal') {
      if (context?.error instanceof Error) {
        logEntry.stack = context.error.stack;
      } else {
        logEntry.stack = new Error().stack;
      }
    }

    // Format output based on environment
    if (this.isDevelopment) {
      this.logToDevelopmentConsole(logEntry);
    } else {
      this.logToProduction(logEntry);
    }
  }

  /**
   * Development console logging with colors and formatting
   */
  private logToDevelopmentConsole(entry: LogEntry): void {
    const colors = {
      debug: '\x1b[36m', // Cyan
      info: '\x1b[32m',  // Green
      warn: '\x1b[33m',  // Yellow
      error: '\x1b[31m', // Red
      fatal: '\x1b[35m', // Magenta
    };

    const reset = '\x1b[0m';
    const color = colors[entry.level];

    const timestamp = entry.timestamp.split('T')[1].split('.')[0];
    const prefix = `${color}[${entry.level.toUpperCase()}]${reset} ${timestamp}`;
    
    console.log(`${prefix} ${entry.message}`);
    
    if (entry.context) {
      console.log('  Context:', JSON.stringify(entry.context, null, 2));
    }
    
    if (entry.stack && (entry.level === 'error' || entry.level === 'fatal')) {
      console.log('  Stack:', entry.stack);
    }
  }

  /**
   * Production logging (structured JSON)
   */
  private logToProduction(entry: LogEntry): void {
    // In production, this would send to a logging service like CloudWatch, Datadog, etc.
    console.log(JSON.stringify(entry));
  }

  /**
   * Check if we should log at this level
   */
  private shouldLog(level: LogLevel): boolean {
    const levels: Record<LogLevel, number> = {
      debug: 0,
      info: 1,
      warn: 2,
      error: 3,
      fatal: 4,
    };

    return levels[level] >= levels[this.logLevel];
  }

  /**
   * Get appropriate log level for HTTP status codes
   */
  private getResponseLogLevel(statusCode?: number): LogLevel {
    if (!statusCode) return 'info';
    
    if (statusCode >= 500) return 'error';
    if (statusCode >= 400) return 'warn';
    return 'info';
  }

  /**
   * Trigger alerts for critical errors (production only)
   */
  private triggerAlert(message: string, context?: LogContext): void {
    // In production, this would integrate with alerting systems like:
    // - PagerDuty
    // - Slack webhooks
    // - Email notifications
    // - SMS alerts
    
    console.error('🚨 CRITICAL ALERT:', message, context);
    
    // Example webhook call (would be implemented in production)
    // this.sendToSlack(message, context);
    // this.sendToEmail(message, context);
  }

  /**
   * Create a child logger with default context
   */
  child(defaultContext: LogContext): ChildLogger {
    return new ChildLogger(this, defaultContext);
  }
}

/**
 * Child logger that includes default context in all log calls
 */
class ChildLogger {
  constructor(
    private parent: Logger,
    private defaultContext: LogContext
  ) {}

  debug(message: string, context?: LogContext): void {
    this.parent.debug(message, { ...this.defaultContext, ...context });
  }

  info(message: string, context?: LogContext): void {
    this.parent.info(message, { ...this.defaultContext, ...context });
  }

  warn(message: string, context?: LogContext): void {
    this.parent.warn(message, { ...this.defaultContext, ...context });
  }

  error(message: string, context?: LogContext): void {
    this.parent.error(message, { ...this.defaultContext, ...context });
  }

  fatal(message: string, context?: LogContext): void {
    this.parent.fatal(message, { ...this.defaultContext, ...context });
  }

  apiRequest(message: string, context?: LogContext): void {
    this.parent.apiRequest(message, { ...this.defaultContext, ...context });
  }

  apiResponse(message: string, context?: LogContext): void {
    this.parent.apiResponse(message, { ...this.defaultContext, ...context });
  }

  security(message: string, context?: LogContext): void {
    this.parent.security(message, { ...this.defaultContext, ...context });
  }

  business(message: string, context?: LogContext): void {
    this.parent.business(message, { ...this.defaultContext, ...context });
  }

  performance(message: string, context?: LogContext): void {
    this.parent.performance(message, { ...this.defaultContext, ...context });
  }
}

// Export singleton instance
export const logger = Logger.getInstance();

// Export types for use in other modules
export type { LogContext, LogEntry };
export { ChildLogger };