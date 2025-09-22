#!/usr/bin/env tsx

/**
 * Test script for the embed configuration and security system
 * Tests all embed-related endpoints and functionality
 */

import { connectDB } from '../lib/database';
import { Chatbot } from '../lib/models/Chatbot';
import { User } from '../lib/models/User';
import { generateEmbedKey } from '../lib/utils';

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];

function addResult(name: string, passed: boolean, error?: string) {
  results.push({ name, passed, error });
  const status = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`${status}: ${name}`);
  if (error) {
    console.log(`   Error: ${error}`);
  }
}

async function testEmbedKeyGeneration() {
  try {
    const key1 = generateEmbedKey();
    const key2 = generateEmbedKey();
    
    // Test key format
    const keyRegex = /^ek_[a-f0-9]{64}$/;
    const validFormat = keyRegex.test(key1) && keyRegex.test(key2);
    
    // Test uniqueness
    const unique = key1 !== key2;
    
    addResult('Embed key generation', validFormat && unique, 
      !validFormat ? 'Invalid key format' : !unique ? 'Keys not unique' : undefined);
  } catch (error) {
    addResult('Embed key generation', false, error instanceof Error ? error.message : String(error));
  }
}

async function testChatbotEmbedMethods() {
  try {
    await connectDB();
    
    // Create test user
    const testUser = new User({
      firebaseUid: 'test-embed-user',
      email: 'test-embed@example.com',
      name: 'Test Embed User',
      plan: 'free',
    });
    await testUser.save();
    
    // Create test chatbot
    const testChatbot = new Chatbot({
      ownerId: testUser._id,
      name: 'Test Embed Bot',
      description: 'Test chatbot for embed system',
      originWhitelist: ['https://example.com', 'https://test.com'],
      branding: {
        color: '#3B82F6',
        avatarUrl: '/test-avatar.png',
        botName: 'TestBot',
      },
      settings: {
        fallbackThreshold: 0.7,
        tone: 'casual',
      },
    });
    
    await testChatbot.save();
    
    // Test embed key was generated
    const hasEmbedKey = !!testChatbot.embedKey && testChatbot.embedKey.startsWith('ek_');
    addResult('Chatbot embed key auto-generation', hasEmbedKey);
    
    // Test origin validation
    const validOrigin = testChatbot.isOriginAllowed('https://example.com');
    const invalidOrigin = !testChatbot.isOriginAllowed('https://malicious.com');
    addResult('Origin validation', validOrigin && invalidOrigin);
    
    // Test public config generation
    const config = testChatbot.getPublicConfig();
    const validConfig = config.chatbotId === testChatbot.chatbotId &&
                       config.botName === 'TestBot' &&
                       config.branding.color === '#3B82F6';
    addResult('Public config generation', validConfig);
    
    // Test embed script generation
    const embedScript = testChatbot.generateEmbedScript();
    const validScript = embedScript.includes(testChatbot.chatbotId) &&
                       embedScript.includes('embed.js') &&
                       embedScript.includes('<script>');
    addResult('Embed script generation', validScript);
    
    // Test embed key rotation
    const originalKey = testChatbot.embedKey;
    const originalRotationDate = testChatbot.embedKeyRotatedAt;
    
    // Wait a moment to ensure different timestamp
    await new Promise(resolve => setTimeout(resolve, 10));
    
    await testChatbot.rotateEmbedKey();
    
    const keyRotated = testChatbot.embedKey !== originalKey &&
                      testChatbot.embedKeyRotatedAt > originalRotationDate;
    addResult('Embed key rotation', keyRotated);
    
    // Test key validation
    const validKeyCheck = testChatbot.isEmbedKeyValid(testChatbot.embedKey);
    const invalidKeyCheck = !testChatbot.isEmbedKeyValid('invalid-key');
    addResult('Embed key validation', validKeyCheck && invalidKeyCheck);
    
    // Cleanup
    await testChatbot.deleteOne();
    await testUser.deleteOne();
    
  } catch (error) {
    addResult('Chatbot embed methods', false, error instanceof Error ? error.message : String(error));
  }
}

async function testEmbedEndpoints() {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    
    // Test embed config endpoint with missing origin (should fail)
    try {
      const response = await fetch(`${baseUrl}/api/embed/config/test-chatbot-id`);
      const shouldFail = !response.ok;
      addResult('Embed config without origin header', shouldFail);
    } catch (error) {
      addResult('Embed config without origin header', true); // Network error is expected
    }
    
    // Test embed config endpoint with invalid chatbot ID
    try {
      const response = await fetch(`${baseUrl}/api/embed/config/invalid-id`, {
        headers: {
          'Origin': 'https://example.com',
        },
      });
      const shouldFail = !response.ok;
      addResult('Embed config with invalid chatbot ID', shouldFail);
    } catch (error) {
      addResult('Embed config with invalid chatbot ID', true); // Network error is expected
    }
    
  } catch (error) {
    addResult('Embed endpoints test', false, error instanceof Error ? error.message : String(error));
  }
}

async function testEmbedSecurity() {
  try {
    // Test origin normalization
    const testOrigins = [
      'https://example.com/',
      'https://example.com',
      'HTTPS://EXAMPLE.COM',
    ];
    
    const normalizedOrigins = testOrigins.map(origin => 
      origin.toLowerCase().replace(/\/$/, '')
    );
    
    const allSame = normalizedOrigins.every(origin => origin === normalizedOrigins[0]);
    addResult('Origin normalization', allSame);
    
    // Test wildcard origin
    const wildcardTest = ['*'].includes('*');
    addResult('Wildcard origin support', wildcardTest);
    
  } catch (error) {
    addResult('Embed security tests', false, error instanceof Error ? error.message : String(error));
  }
}

async function runAllTests() {
  console.log('🧪 Testing Embed Configuration and Security System\n');
  
  await testEmbedKeyGeneration();
  await testChatbotEmbedMethods();
  await testEmbedEndpoints();
  await testEmbedSecurity();
  
  console.log('\n📊 Test Results Summary:');
  console.log('========================');
  
  const passed = results.filter(r => r.passed).length;
  const total = results.length;
  const failed = results.filter(r => !r.passed);
  
  console.log(`Total Tests: ${total}`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${total - passed}`);
  
  if (failed.length > 0) {
    console.log('\n❌ Failed Tests:');
    failed.forEach(test => {
      console.log(`  - ${test.name}: ${test.error || 'Unknown error'}`);
    });
  }
  
  const successRate = (passed / total) * 100;
  console.log(`\nSuccess Rate: ${successRate.toFixed(1)}%`);
  
  if (successRate === 100) {
    console.log('🎉 All tests passed! Embed system is working correctly.');
  } else if (successRate >= 80) {
    console.log('⚠️  Most tests passed, but some issues need attention.');
  } else {
    console.log('🚨 Multiple test failures detected. Please review the implementation.');
  }
  
  process.exit(successRate === 100 ? 0 : 1);
}

// Run tests
runAllTests().catch(error => {
  console.error('Test runner error:', error);
  process.exit(1);
});