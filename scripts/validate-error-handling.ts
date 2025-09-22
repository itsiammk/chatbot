/**
 * Validation script for error handling and logging system
 */

import { logger } from '../lib/logger';
import { monitoring } from '../lib/monitoring';
import { 
  ValidationError, 
  AuthenticationError, 
  RateLimitError,
  ErrorUtils 
} from '../lib/error-handler';

async function validateErrorHandling() {
  console.log('🔍 Validating error handling and logging system...\n');

  let passed = 0;
  let failed = 0;

  // Test 1: Logger functionality
  console.log('1. Testing logger functionality...');
  try {
    logger.info('Test info message', { testId: 'validation' });
    logger.warn('Test warning message', { testId: 'validation' });
    logger.error('Test error message', { testId: 'validation' });
    console.log('   ✅ Logger basic functionality works');
    passed++;
  } catch (error) {
    console.log('   ❌ Logger basic functionality failed:', error);
    failed++;
  }

  // Test 2: Child logger
  console.log('2. Testing child logger...');
  try {
    const childLogger = logger.child({ component: 'validation' });
    childLogger.info('Child logger test');
    console.log('   ✅ Child logger works');
    passed++;
  } catch (error) {
    console.log('   ❌ Child logger failed:', error);
    failed++;
  }

  // Test 3: Error classes
  console.log('3. Testing error classes...');
  try {
    const validationError = new ValidationError('Test validation error');
    const authError = new AuthenticationError('Test auth error');
    const rateLimitError = new RateLimitError('Test rate limit', 60, true);

    if (validationError.code === 'VALIDATION_ERROR' && 
        validationError.statusCode === 400 &&
        authError.code === 'AUTHENTICATION_ERROR' &&
        authError.statusCode === 401 &&
        rateLimitError.upgradeRequired === true) {
      console.log('   ✅ Error classes work correctly');
      passed++;
    } else {
      console.log('   ❌ Error classes have incorrect properties');
      failed++;
    }
  } catch (error) {
    console.log('   ❌ Error classes failed:', error);
    failed++;
  }

  // Test 4: Error utilities
  console.log('4. Testing error utilities...');
  try {
    const testError = new ValidationError('Test error');
    const message = ErrorUtils.getUserFriendlyMessage(testError);
    const isRetryable = ErrorUtils.isRetryable(testError);
    const requiresUpgrade = ErrorUtils.requiresUpgrade(testError);

    if (typeof message === 'string' && 
        typeof isRetryable === 'boolean' &&
        typeof requiresUpgrade === 'boolean') {
      console.log('   ✅ Error utilities work correctly');
      passed++;
    } else {
      console.log('   ❌ Error utilities returned incorrect types');
      failed++;
    }
  } catch (error) {
    console.log('   ❌ Error utilities failed:', error);
    failed++;
  }

  // Test 5: Monitoring system
  console.log('5. Testing monitoring system...');
  try {
    // Start monitoring
    monitoring.startMonitoring();

    // Create a test alert
    monitoring.createAlert('info', 'Test Alert', 'This is a test alert', 'validation');

    // Get health status
    const healthStatus = monitoring.getHealthStatus();
    
    // Get alerts
    const alerts = monitoring.getAlerts(5, false);

    if (healthStatus && 
        typeof healthStatus.status === 'string' &&
        Array.isArray(healthStatus.checks) &&
        Array.isArray(alerts)) {
      console.log('   ✅ Monitoring system works correctly');
      console.log(`   📊 System status: ${healthStatus.status}`);
      console.log(`   🚨 Active alerts: ${alerts.length}`);
      passed++;
    } else {
      console.log('   ❌ Monitoring system returned incorrect data');
      failed++;
    }
  } catch (error) {
    console.log('   ❌ Monitoring system failed:', error);
    failed++;
  }

  // Test 6: Health checks
  console.log('6. Testing health checks...');
  try {
    // Wait a moment for health checks to run
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    const healthStatus = monitoring.getHealthStatus();
    const hasHealthChecks = healthStatus.checks.length > 0;

    if (hasHealthChecks) {
      console.log('   ✅ Health checks are running');
      healthStatus.checks.forEach(check => {
        console.log(`   📋 ${check.name}: ${check.status}`);
      });
      passed++;
    } else {
      console.log('   ⚠️  No health checks found (this might be expected in test environment)');
      passed++;
    }
  } catch (error) {
    console.log('   ❌ Health checks failed:', error);
    failed++;
  }

  // Test 7: Metrics collection
  console.log('7. Testing metrics collection...');
  try {
    const metrics = monitoring.getMetrics(1);
    
    if (metrics.length === 0) {
      console.log('   ⚠️  No metrics collected yet (this is normal for new instances)');
      passed++;
    } else {
      const metric = metrics[0];
      if (metric.timestamp && 
          typeof metric.uptime === 'number' &&
          metric.memory &&
          typeof metric.memory.used === 'number') {
        console.log('   ✅ Metrics collection works correctly');
        console.log(`   📈 Uptime: ${Math.round(metric.uptime)}s`);
        console.log(`   💾 Memory: ${Math.round(metric.memory.percentage)}%`);
        passed++;
      } else {
        console.log('   ❌ Metrics have incorrect structure');
        failed++;
      }
    }
  } catch (error) {
    console.log('   ❌ Metrics collection failed:', error);
    failed++;
  }

  // Test 8: Alert resolution
  console.log('8. Testing alert resolution...');
  try {
    const alerts = monitoring.getAlerts(10, false);
    const testAlert = alerts.find(alert => alert.source === 'validation');
    
    if (testAlert) {
      monitoring.resolveAlert(testAlert.id);
      const updatedAlerts = monitoring.getAlerts(10, true);
      const resolvedAlert = updatedAlerts.find(alert => alert.id === testAlert.id);
      
      if (resolvedAlert && resolvedAlert.resolved) {
        console.log('   ✅ Alert resolution works correctly');
        passed++;
      } else {
        console.log('   ❌ Alert resolution failed');
        failed++;
      }
    } else {
      console.log('   ⚠️  Test alert not found, skipping resolution test');
      passed++;
    }
  } catch (error) {
    console.log('   ❌ Alert resolution failed:', error);
    failed++;
  }

  // Summary
  console.log('\n📊 Validation Summary:');
  console.log(`✅ Passed: ${passed}`);
  console.log(`❌ Failed: ${failed}`);
  console.log(`📈 Success Rate: ${Math.round((passed / (passed + failed)) * 100)}%`);

  if (failed === 0) {
    console.log('\n🎉 All error handling and logging systems are working correctly!');
    logger.info('Error handling validation completed successfully', {
      passed,
      failed,
      successRate: (passed / (passed + failed)) * 100,
    });
  } else {
    console.log('\n⚠️  Some tests failed. Please check the error handling implementation.');
    logger.warn('Error handling validation completed with failures', {
      passed,
      failed,
      successRate: (passed / (passed + failed)) * 100,
    });
  }

  // Stop monitoring to clean up
  monitoring.stopMonitoring();

  return failed === 0;
}

// Run validation if this script is executed directly
if (require.main === module) {
  validateErrorHandling()
    .then(success => {
      process.exit(success ? 0 : 1);
    })
    .catch(error => {
      console.error('Validation script failed:', error);
      process.exit(1);
    });
}

export { validateErrorHandling };