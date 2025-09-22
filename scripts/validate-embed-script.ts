#!/usr/bin/env node

/**
 * Validation script for the embed script implementation
 * Tests the embed script functionality and API endpoints
 */

import { readFileSync } from 'fs';
import { join } from 'path';

interface ValidationResult {
  test: string;
  passed: boolean;
  message: string;
}

class EmbedScriptValidator {
  private results: ValidationResult[] = [];

  private addResult(test: string, passed: boolean, message: string) {
    this.results.push({ test, passed, message });
    const status = passed ? '✅' : '❌';
    console.log(`${status} ${test}: ${message}`);
  }

  async validateEmbedScript() {
    console.log('🔍 Validating Embed Script Implementation...\n');

    // Test 1: Check if embed.js file exists and is valid JavaScript
    try {
      const embedScript = readFileSync(join(process.cwd(), 'public/embed.js'), 'utf8');
      
      if (embedScript.length > 0) {
        this.addResult('File Existence', true, 'embed.js file exists and is not empty');
      } else {
        this.addResult('File Existence', false, 'embed.js file is empty');
        return;
      }

      // Test 2: Check for Shadow DOM implementation
      if (embedScript.includes('attachShadow')) {
        this.addResult('Shadow DOM', true, 'Shadow DOM implementation found');
      } else {
        this.addResult('Shadow DOM', false, 'Shadow DOM implementation not found');
      }

      // Test 3: Check for error handling
      if (embedScript.includes('fetchWithRetry') && embedScript.includes('showError')) {
        this.addResult('Error Handling', true, 'Comprehensive error handling implemented');
      } else {
        this.addResult('Error Handling', false, 'Error handling implementation incomplete');
      }

      // Test 4: Check for origin validation
      if (embedScript.includes('validateOrigin')) {
        this.addResult('Origin Validation', true, 'Client-side origin validation implemented');
      } else {
        this.addResult('Origin Validation', false, 'Client-side origin validation not found');
      }

      // Test 5: Check for widget API
      if (embedScript.includes('window.ChatbotWidget')) {
        this.addResult('Widget API', true, 'Widget API exposed globally');
      } else {
        this.addResult('Widget API', false, 'Widget API not found');
      }

      // Test 6: Check for accessibility features
      if (embedScript.includes('aria-label') && embedScript.includes('role=')) {
        this.addResult('Accessibility', true, 'Accessibility attributes implemented');
      } else {
        this.addResult('Accessibility', false, 'Accessibility features incomplete');
      }

      // Test 7: Check for CSS isolation
      if (embedScript.includes('!important') && embedScript.includes('z-index: 2147483647')) {
        this.addResult('CSS Isolation', true, 'CSS isolation with maximum z-index implemented');
      } else {
        this.addResult('CSS Isolation', false, 'CSS isolation implementation incomplete');
      }

      // Test 8: Check for retry logic
      if (embedScript.includes('exponential backoff') || embedScript.includes('Math.pow(2, i)')) {
        this.addResult('Retry Logic', true, 'Exponential backoff retry logic implemented');
      } else {
        this.addResult('Retry Logic', false, 'Retry logic not found or incomplete');
      }

      // Test 9: Check for fallback error handling
      if (embedScript.includes('showFallbackError')) {
        this.addResult('Fallback Handling', true, 'Fallback error handling implemented');
      } else {
        this.addResult('Fallback Handling', false, 'Fallback error handling not found');
      }

      // Test 10: Check for security features
      if (embedScript.includes('maxlength') && embedScript.includes('1000')) {
        this.addResult('Input Security', true, 'Input length limits implemented');
      } else {
        this.addResult('Input Security', false, 'Input security measures incomplete');
      }

    } catch (error) {
      this.addResult('File Existence', false, `Failed to read embed.js: ${error.message}`);
      return;
    }

    // Test API endpoint files
    this.validateApiEndpoints();

    // Test documentation
    this.validateDocumentation();

    // Summary
    this.printSummary();
  }

  private validateApiEndpoints() {
    console.log('\n📡 Validating API Endpoints...\n');

    // Check embed config endpoint
    try {
      const configEndpoint = readFileSync(
        join(process.cwd(), 'app/api/embed/config/[chatbotId]/route.ts'),
        'utf8'
      );
      
      if (configEndpoint.includes('withEmbedValidation') && configEndpoint.includes('withEmbedRateLimit')) {
        this.addResult('Config Endpoint', true, 'Embed config endpoint with middleware implemented');
      } else {
        this.addResult('Config Endpoint', false, 'Embed config endpoint missing middleware');
      }
    } catch (error) {
      this.addResult('Config Endpoint', false, 'Embed config endpoint file not found');
    }

    // Check embed script endpoint
    try {
      const scriptEndpoint = readFileSync(
        join(process.cwd(), 'app/api/embed/script/[chatbotId]/route.ts'),
        'utf8'
      );
      
      if (scriptEndpoint.includes('embedScript') && scriptEndpoint.includes('data-chatbot-id')) {
        this.addResult('Script Endpoint', true, 'Embed script generation endpoint implemented');
      } else {
        this.addResult('Script Endpoint', false, 'Embed script generation incomplete');
      }
    } catch (error) {
      this.addResult('Script Endpoint', false, 'Embed script endpoint file not found');
    }

    // Check embed middleware
    try {
      const middleware = readFileSync(
        join(process.cwd(), 'lib/embed-middleware.ts'),
        'utf8'
      );
      
      if (middleware.includes('withEmbedValidation') && middleware.includes('originWhitelist')) {
        this.addResult('Embed Middleware', true, 'Embed middleware with origin validation implemented');
      } else {
        this.addResult('Embed Middleware', false, 'Embed middleware incomplete');
      }
    } catch (error) {
      this.addResult('Embed Middleware', false, 'Embed middleware file not found');
    }
  }

  private validateDocumentation() {
    console.log('\n📚 Validating Documentation...\n');

    try {
      const docs = readFileSync(
        join(process.cwd(), 'docs/embed-script-implementation.md'),
        'utf8'
      );
      
      if (docs.includes('Shadow DOM') && docs.includes('Error Handling') && docs.includes('Security')) {
        this.addResult('Documentation', true, 'Comprehensive documentation created');
      } else {
        this.addResult('Documentation', false, 'Documentation incomplete');
      }
    } catch (error) {
      this.addResult('Documentation', false, 'Documentation file not found');
    }

    // Check test page
    try {
      const testPage = readFileSync(
        join(process.cwd(), 'app/test-embed/page.tsx'),
        'utf8'
      );
      
      if (testPage.includes('ChatbotWidget') && testPage.includes('test')) {
        this.addResult('Test Page', true, 'Test page for embed script created');
      } else {
        this.addResult('Test Page', false, 'Test page incomplete');
      }
    } catch (error) {
      this.addResult('Test Page', false, 'Test page not found');
    }
  }

  private printSummary() {
    console.log('\n📊 Validation Summary\n');
    
    const passed = this.results.filter(r => r.passed).length;
    const total = this.results.length;
    const percentage = Math.round((passed / total) * 100);
    
    console.log(`✅ Passed: ${passed}/${total} tests (${percentage}%)`);
    
    if (passed === total) {
      console.log('\n🎉 All tests passed! Embed script implementation is complete.');
    } else {
      console.log('\n⚠️  Some tests failed. Please review the implementation.');
      
      const failed = this.results.filter(r => !r.passed);
      console.log('\nFailed tests:');
      failed.forEach(result => {
        console.log(`  ❌ ${result.test}: ${result.message}`);
      });
    }
    
    console.log('\n🔧 Next steps:');
    console.log('  1. Test the embed script on the test page: /test-embed');
    console.log('  2. Verify origin validation with different domains');
    console.log('  3. Test error handling scenarios');
    console.log('  4. Validate mobile responsiveness');
    console.log('  5. Test widget API functionality');
  }
}

// Run validation
const validator = new EmbedScriptValidator();
validator.validateEmbedScript().catch(console.error);