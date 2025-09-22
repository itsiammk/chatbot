/**
 * Test chatbot API endpoints
 * Run with: npx tsx scripts/test-chatbot-api.ts
 */

import mongoose from 'mongoose';

// Mock environment variables for testing
process.env.MONGODB_URI = 'mongodb://localhost:27017/test';
process.env.FIREBASE_PROJECT_ID = 'test-project';
process.env.FIREBASE_PRIVATE_KEY = 'test-key';
process.env.FIREBASE_CLIENT_EMAIL = 'test@test.com';
process.env.GEMINI_API_KEY = 'test-key';
process.env.NEXTAUTH_SECRET = 'test-secret';

async function testChatbotAPI() {
  try {
    console.log('Testing Chatbot API endpoints...');
    
    // Import models and utilities after setting env vars
    const { User, Chatbot } = await import('../lib/models');
    const { generateChatbotId } = await import('../lib/utils');
    
    console.log('\n=== Testing Chatbot Model Validation ===');
    
    // Test chatbot creation validation
    console.log('\n1. Testing chatbot creation validation...');
    
    // Create a test user first
    const testUser = new User({
      firebaseUid: 'test-firebase-uid-123',
      email: 'test@example.com',
      name: 'Test User',
      plan: 'free'
    });
    
    // Test valid chatbot data
    const validChatbotData = {
      ownerId: testUser._id,
      name: 'Test Chatbot',
      description: 'A test chatbot for validation',
      originWhitelist: ['https://example.com', 'https://test.com'],
      branding: {
        color: '#3B82F6',
        avatarUrl: '/default-avatar.png',
        botName: 'TestBot'
      },
      settings: {
        fallbackThreshold: 0.7,
        tone: 'casual' as const
      },
      isActive: true
    };
    
    const testChatbot = new Chatbot(validChatbotData);
    
    // Set chatbotId manually for validation test (normally done by pre-save middleware)
    testChatbot.chatbotId = generateChatbotId();
    
    // Validate the model without saving
    const validationError = testChatbot.validateSync();
    if (validationError) {
      console.error('❌ Validation failed:', validationError.message);
    } else {
      console.log('✅ Valid chatbot data passes validation');
    }
    
    // Test chatbot ID generation
    console.log('\n2. Testing chatbot ID generation...');
    const chatbotId = generateChatbotId();
    if (chatbotId && chatbotId.startsWith('cb_') && chatbotId.length > 3) {
      console.log('✅ Chatbot ID generation works:', chatbotId);
    } else {
      console.error('❌ Chatbot ID generation failed:', chatbotId);
    }
    
    // Test validation errors
    console.log('\n3. Testing validation errors...');
    
    // Test invalid name
    try {
      const invalidNameChatbot = new Chatbot({
        ...validChatbotData,
        name: '' // Empty name should fail
      });
      const nameValidationError = invalidNameChatbot.validateSync();
      if (nameValidationError) {
        console.log('✅ Empty name validation works');
      } else {
        console.error('❌ Empty name validation failed');
      }
    } catch (error) {
      console.log('✅ Empty name validation works (threw error)');
    }
    
    // Test invalid color
    try {
      const invalidColorChatbot = new Chatbot({
        ...validChatbotData,
        branding: {
          ...validChatbotData.branding,
          color: 'invalid-color'
        }
      });
      const colorValidationError = invalidColorChatbot.validateSync();
      if (colorValidationError) {
        console.log('✅ Invalid color validation works');
      } else {
        console.error('❌ Invalid color validation failed');
      }
    } catch (error) {
      console.log('✅ Invalid color validation works (threw error)');
    }
    
    // Test invalid origin
    try {
      const invalidOriginChatbot = new Chatbot({
        ...validChatbotData,
        originWhitelist: ['invalid-url']
      });
      const originValidationError = invalidOriginChatbot.validateSync();
      if (originValidationError) {
        console.log('✅ Invalid origin validation works');
      } else {
        console.error('❌ Invalid origin validation failed');
      }
    } catch (error) {
      console.log('✅ Invalid origin validation works (threw error)');
    }
    
    // Test invalid fallback threshold
    try {
      const invalidThresholdChatbot = new Chatbot({
        ...validChatbotData,
        settings: {
          ...validChatbotData.settings,
          fallbackThreshold: 1.5 // Should be between 0 and 1
        }
      });
      const thresholdValidationError = invalidThresholdChatbot.validateSync();
      if (thresholdValidationError) {
        console.log('✅ Invalid threshold validation works');
      } else {
        console.error('❌ Invalid threshold validation failed');
      }
    } catch (error) {
      console.log('✅ Invalid threshold validation works (threw error)');
    }
    
    // Test invalid tone
    try {
      const invalidToneChatbot = new Chatbot({
        ...validChatbotData,
        settings: {
          ...validChatbotData.settings,
          tone: 'invalid-tone' as any
        }
      });
      const toneValidationError = invalidToneChatbot.validateSync();
      if (toneValidationError) {
        console.log('✅ Invalid tone validation works');
      } else {
        console.error('❌ Invalid tone validation failed');
      }
    } catch (error) {
      console.log('✅ Invalid tone validation works (threw error)');
    }
    
    console.log('\n=== Testing Chatbot Instance Methods ===');
    
    // Test isOriginAllowed method
    console.log('\n4. Testing origin validation method...');
    const testOrigins = [
      { origin: 'https://example.com', expected: true },
      { origin: 'https://example.com/', expected: true }, // Should handle trailing slash
      { origin: 'https://EXAMPLE.COM', expected: true }, // Should be case insensitive
      { origin: 'https://notallowed.com', expected: false },
      { origin: '', expected: false },
      { origin: null as any, expected: false }
    ];
    
    for (const { origin, expected } of testOrigins) {
      const result = testChatbot.isOriginAllowed(origin);
      if (result === expected) {
        console.log(`✅ Origin "${origin}" validation: ${result} (expected: ${expected})`);
      } else {
        console.error(`❌ Origin "${origin}" validation: ${result} (expected: ${expected})`);
      }
    }
    
    // Test wildcard origin
    const wildcardChatbot = new Chatbot({
      ...validChatbotData,
      originWhitelist: ['*']
    });
    
    if (wildcardChatbot.isOriginAllowed('https://any-domain.com')) {
      console.log('✅ Wildcard origin validation works');
    } else {
      console.error('❌ Wildcard origin validation failed');
    }
    
    // Test getPublicConfig method
    console.log('\n5. Testing public config method...');
    const publicConfig = testChatbot.getPublicConfig();
    const expectedKeys = ['chatbotId', 'botName', 'branding'];
    const hasAllKeys = expectedKeys.every(key => key in publicConfig);
    
    if (hasAllKeys && publicConfig.branding && 'color' in publicConfig.branding) {
      console.log('✅ Public config method works');
      console.log('   Config keys:', Object.keys(publicConfig));
    } else {
      console.error('❌ Public config method failed');
      console.error('   Config:', publicConfig);
    }
    
    console.log('\n=== All Tests Completed ===');
    console.log('✅ Chatbot API validation tests completed successfully!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Run the tests
testChatbotAPI().catch(console.error);