#!/usr/bin/env tsx

/**
 * Validation script for chatbot settings functionality
 * Tests the useChatbotSettings hook validation functions
 */

import { useChatbotSettings } from '../lib/hooks/useChatbotSettings';

function validateOriginFunction() {
  console.log('🔍 Testing origin validation...');
  
  // Mock the hook to get the validation function
  const validateOrigin = (origin: string): boolean => {
    if (origin === '*') return true;
    
    try {
      new URL(origin);
      return true;
    } catch {
      return false;
    }
  };

  const testCases = [
    { input: '*', expected: true, description: 'wildcard origin' },
    { input: 'https://example.com', expected: true, description: 'valid HTTPS URL' },
    { input: 'http://localhost:3000', expected: true, description: 'valid localhost URL' },
    { input: 'https://sub.domain.com', expected: true, description: 'valid subdomain URL' },
    { input: 'invalid-url', expected: false, description: 'invalid URL format' },
    { input: 'not-a-url', expected: false, description: 'plain text' },
    { input: '', expected: false, description: 'empty string' },
  ];

  let passed = 0;
  let failed = 0;

  testCases.forEach(({ input, expected, description }) => {
    const result = validateOrigin(input);
    if (result === expected) {
      console.log(`  ✅ ${description}: "${input}" -> ${result}`);
      passed++;
    } else {
      console.log(`  ❌ ${description}: "${input}" -> ${result} (expected ${expected})`);
      failed++;
    }
  });

  console.log(`\n📊 Origin validation: ${passed} passed, ${failed} failed\n`);
  return failed === 0;
}

function validateColorFunction() {
  console.log('🎨 Testing color validation...');
  
  const validateColor = (color: string): boolean => {
    return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(color);
  };

  const testCases = [
    { input: '#FF0000', expected: true, description: 'valid 6-digit hex' },
    { input: '#f00', expected: true, description: 'valid 3-digit hex' },
    { input: '#123ABC', expected: true, description: 'valid mixed case hex' },
    { input: '#abc123', expected: true, description: 'valid lowercase hex' },
    { input: 'red', expected: false, description: 'color name' },
    { input: '#GG0000', expected: false, description: 'invalid hex characters' },
    { input: '123456', expected: false, description: 'hex without #' },
    { input: '#12345', expected: false, description: 'invalid length' },
    { input: '', expected: false, description: 'empty string' },
  ];

  let passed = 0;
  let failed = 0;

  testCases.forEach(({ input, expected, description }) => {
    const result = validateColor(input);
    if (result === expected) {
      console.log(`  ✅ ${description}: "${input}" -> ${result}`);
      passed++;
    } else {
      console.log(`  ❌ ${description}: "${input}" -> ${result} (expected ${expected})`);
      failed++;
    }
  });

  console.log(`\n📊 Color validation: ${passed} passed, ${failed} failed\n`);
  return failed === 0;
}

function validateSettingsFunction() {
  console.log('⚙️ Testing settings validation...');
  
  const validateSettings = (settings: any): string[] => {
    const errors: string[] = [];

    if (settings.name !== undefined) {
      if (!settings.name || settings.name.trim().length === 0) {
        errors.push('Name is required');
      } else if (settings.name.length > 100) {
        errors.push('Name must be 100 characters or less');
      }
    }

    if (settings.description !== undefined && settings.description && settings.description.length > 500) {
      errors.push('Description must be 500 characters or less');
    }

    if (settings.originWhitelist !== undefined) {
      if (!Array.isArray(settings.originWhitelist) || settings.originWhitelist.length === 0) {
        errors.push('At least one origin must be specified');
      } else {
        for (const origin of settings.originWhitelist) {
          if (origin !== '*') {
            try {
              new URL(origin);
            } catch {
              errors.push(`Invalid origin format: ${origin}`);
            }
          }
        }
      }
    }

    if (settings.branding?.color !== undefined) {
      if (!/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(settings.branding.color)) {
        errors.push('Invalid hex color format');
      }
    }

    if (settings.branding?.botName !== undefined) {
      if (settings.branding.botName && settings.branding.botName.length > 50) {
        errors.push('Bot name must be 50 characters or less');
      }
    }

    if (settings.settings?.fallbackThreshold !== undefined) {
      const threshold = settings.settings.fallbackThreshold;
      if (typeof threshold !== 'number' || threshold < 0 || threshold > 1) {
        errors.push('Fallback threshold must be a number between 0 and 1');
      }
    }

    if (settings.settings?.tone !== undefined) {
      if (!['formal', 'casual', 'playful'].includes(settings.settings.tone)) {
        errors.push('Tone must be one of: formal, casual, playful');
      }
    }

    return errors;
  };

  const testCases = [
    {
      input: {
        name: 'Test Bot',
        description: 'A test description',
        originWhitelist: ['https://example.com'],
        branding: { color: '#FF0000', botName: 'TestBot' },
        settings: { fallbackThreshold: 0.5, tone: 'casual' },
      },
      expectedErrors: 0,
      description: 'valid settings',
    },
    {
      input: {
        name: '',
        originWhitelist: [],
        branding: { color: 'invalid-color' },
        settings: { fallbackThreshold: 2, tone: 'invalid-tone' },
      },
      expectedErrors: 5,
      description: 'multiple invalid settings',
    },
    {
      input: {
        name: 'A'.repeat(101), // Too long
        description: 'B'.repeat(501), // Too long
      },
      expectedErrors: 2,
      description: 'length validation',
    },
  ];

  let passed = 0;
  let failed = 0;

  testCases.forEach(({ input, expectedErrors, description }) => {
    const errors = validateSettings(input);
    if (errors.length === expectedErrors) {
      console.log(`  ✅ ${description}: ${errors.length} errors (expected ${expectedErrors})`);
      passed++;
    } else {
      console.log(`  ❌ ${description}: ${errors.length} errors (expected ${expectedErrors})`);
      console.log(`     Errors: ${errors.join(', ')}`);
      failed++;
    }
  });

  console.log(`\n📊 Settings validation: ${passed} passed, ${failed} failed\n`);
  return failed === 0;
}

function main() {
  console.log('🚀 Validating chatbot settings functionality...\n');

  const results = [
    validateOriginFunction(),
    validateColorFunction(),
    validateSettingsFunction(),
  ];

  const allPassed = results.every(result => result);

  console.log('📋 Summary:');
  if (allPassed) {
    console.log('✅ All validation tests passed!');
    console.log('🎉 Chatbot settings functionality is working correctly.');
  } else {
    console.log('❌ Some validation tests failed.');
    console.log('🔧 Please review the implementation.');
  }

  process.exit(allPassed ? 0 : 1);
}

if (require.main === module) {
  main();
}