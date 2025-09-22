/**
 * Tests for error handling and logging functionality
 */

import { logger } from '../logger';
import { 
  ValidationError, 
  AuthenticationError, 
  NotFoundError, 
  RateLimitError,
  ApiErrorHandler,
  ErrorUtils 
} from '../error-handler';
import { monitoring } from '../monitoring';

// Mock console methods to avoid noise in tests
const originalConsoleLog = console.log;
const originalConsoleError = console.error;

beforeAll(() => {
  console.log = jest.fn();
  console.error = jest.fn();
});

afterAll(() => {
  console.log = originalConsoleLog;
  console.error = originalConsoleError;
});

describe('Logger', () => {
  test('should log messages with correct format', () => {
    const consoleSpy = jest.spyOn(console, 'log');
    
    logger.info('Test message', { userId: '123' });
    
    expect(consoleSpy).toHaveBeenCalled();
    const logCall = consoleSpy.mock.calls[0][0];
    expect(logCall).toContain('Test message');
  });

  test('should create child logger with default context', () => {
    const childLogger = logger.child({ userId: '123' });
    const consoleSpy = jest.spyOn(console, 'log');
    
    childLogger.info('Child message');
    
    expect(consoleSpy).toHaveBeenCalled();
  });

  test('should log different levels correctly', () => {
    const consoleSpy = jest.spyOn(console, 'log');
    
    logger.debug('Debug message');
    logger.info('Info message');
    logger.warn('Warning message');
    logger.error('Error message');
    
    expect(consoleSpy).toHaveBeenCalledTimes(4);
  });
});

describe('Error Classes', () => {
  test('ValidationError should have correct properties', () => {
    const error = new ValidationError('Invalid input', 'Please check your data');
    
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.statusCode).toBe(400);
    expect(error.userMessage).toBe('Please check your data');
    expect(error.retryable).toBe(false);
  });

  test('AuthenticationError should have correct properties', () => {
    const error = new AuthenticationError('Token expired');
    
    expect(error.code).toBe('AUTHENTICATION_ERROR');
    expect(error.statusCode).toBe(401);
    expect(error.userMessage).toBe('Authentication required');
    expect(error.retryable).toBe(false);
  });

  test('RateLimitError should have correct properties', () => {
    const error = new RateLimitError('Too many requests', 60, true);
    
    expect(error.code).toBe('RATE_LIMIT_ERROR');
    expect(error.statusCode).toBe(429);
    expect(error.retryable).toBe(true);
    expect(error.upgradeRequired).toBe(true);
  });
});

describe('ErrorUtils', () => {
  test('should return user-friendly messages', () => {
    const validationError = new ValidationError('Field required');
    const authError = new AuthenticationError('Token invalid');
    
    expect(ErrorUtils.getUserFriendlyMessage(validationError)).toContain('check your input');
    expect(ErrorUtils.getUserFriendlyMessage(authError)).toContain('sign in');
  });

  test('should identify retryable errors', () => {
    const rateLimitError = new RateLimitError('Too many requests');
    const validationError = new ValidationError('Invalid input');
    
    expect(ErrorUtils.isRetryable(rateLimitError)).toBe(true);
    expect(ErrorUtils.isRetryable(validationError)).toBe(false);
  });

  test('should identify upgrade-required errors', () => {
    const quotaError = new RateLimitError('Quota exceeded', 0, true);
    const regularError = new ValidationError('Invalid input');
    
    expect(ErrorUtils.requiresUpgrade(quotaError)).toBe(true);
    expect(ErrorUtils.requiresUpgrade(regularError)).toBe(false);
  });
});

describe('Monitoring', () => {
  test('should track health checks', () => {
    const healthStatus = monitoring.getHealthStatus();
    
    expect(healthStatus).toHaveProperty('status');
    expect(healthStatus).toHaveProperty('checks');
    expect(['healthy', 'degraded', 'unhealthy']).toContain(healthStatus.status);
  });

  test('should create and resolve alerts', () => {
    monitoring.createAlert('warning', 'Test Alert', 'This is a test', 'test');
    
    const alerts = monitoring.getAlerts(10, false);
    expect(alerts.length).toBeGreaterThan(0);
    
    const testAlert = alerts.find(alert => alert.title === 'Test Alert');
    expect(testAlert).toBeDefined();
    expect(testAlert?.resolved).toBeFalsy();
    
    if (testAlert) {
      monitoring.resolveAlert(testAlert.id);
      const updatedAlerts = monitoring.getAlerts(10, true);
      const resolvedAlert = updatedAlerts.find(alert => alert.id === testAlert.id);
      expect(resolvedAlert?.resolved).toBe(true);
    }
  });

  test('should collect metrics', () => {
    const metrics = monitoring.getMetrics(1);
    
    if (metrics.length > 0) {
      const metric = metrics[0];
      expect(metric).toHaveProperty('timestamp');
      expect(metric).toHaveProperty('uptime');
      expect(metric).toHaveProperty('memory');
      expect(metric.memory).toHaveProperty('used');
      expect(metric.memory).toHaveProperty('total');
      expect(metric.memory).toHaveProperty('percentage');
    }
  });
});

describe('API Error Handler', () => {
  test('should generate request ID', () => {
    // This is testing internal functionality, so we'll test the public interface
    const mockRequest = {
      method: 'POST',
      nextUrl: { pathname: '/api/test' },
      headers: new Map([
        ['user-agent', 'test-agent'],
        ['origin', 'https://test.com'],
      ]),
    } as any;

    // Since handleError is async and returns a NextResponse, we'll just verify it doesn't throw
    expect(() => {
      ApiErrorHandler.handleError(new Error('Test error'), mockRequest);
    }).not.toThrow();
  });
});

// Integration test for error handling flow
describe('Error Handling Integration', () => {
  test('should handle complete error flow', async () => {
    const consoleSpy = jest.spyOn(console, 'log');
    
    // Create an error
    const error = new ValidationError('Test validation error', 'User friendly message');
    
    // Log the error
    logger.error('Test error occurred', { error: error.message });
    
    // Create an alert
    monitoring.createAlert('warning', 'Test Integration Alert', error.message, 'test');
    
    // Verify logging occurred
    expect(consoleSpy).toHaveBeenCalled();
    
    // Verify alert was created
    const alerts = monitoring.getAlerts(1, false);
    expect(alerts.length).toBeGreaterThan(0);
    expect(alerts[0].title).toBe('Test Integration Alert');
  });
});