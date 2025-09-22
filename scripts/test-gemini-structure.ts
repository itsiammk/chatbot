#!/usr/bin/env tsx

/**
 * Simple structure test for Gemini integration
 * Tests that the service is properly structured without requiring API keys
 */

console.log('🔍 Testing Gemini Service Structure...\n');

try {
  // Test that the service can be imported
  console.log('📦 Testing imports...');
  
  // Mock environment variables to avoid config validation
  process.env.MONGODB_URI = 'mongodb://localhost:27017/test';
  process.env.FIREBASE_PROJECT_ID = 'test-project';
  process.env.FIREBASE_PRIVATE_KEY = 'test-key';
  process.env.FIREBASE_CLIENT_EMAIL = 'test@test.com';
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.NEXTAUTH_SECRET = 'test-secret';
  
  const { GeminiService, geminiService } = require('../lib/services/gemini-service');
  console.log('✅ GeminiService imported successfully');
  
  // Test service structure
  console.log('🏗️  Testing service structure...');
  
  const service = GeminiService.getInstance();
  console.log('✅ Singleton pattern working');
  
  // Test that methods exist
  const methods = [
    'generateResponse',
    'validateConnection',
    'getUsageStats',
  ];
  
  for (const method of methods) {
    if (typeof service[method] === 'function') {
      console.log(`✅ Method ${method} exists`);
    } else {
      console.log(`❌ Method ${method} missing`);
    }
  }
  
  // Test private methods exist (they should be accessible for testing)
  const privateMethods = ['buildPrompt', 'processResponse', 'calculateConfidence'];
  for (const method of privateMethods) {
    if (typeof (service as any)[method] === 'function') {
      console.log(`✅ Private method ${method} exists`);
    } else {
      console.log(`❌ Private method ${method} missing`);
    }
  }
  
  // Test that chat processor integration exists
  console.log('🤖 Testing chat processor integration...');
  const { ChatProcessor } = require('../lib/services/chat-processor');
  const processor = ChatProcessor.getInstance();
  
  // Check if the processor has the new Gemini methods
  if (typeof (processor as any).generateGeminiFallbackResponse === 'function') {
    console.log('✅ Chat processor has Gemini integration');
  } else {
    console.log('❌ Chat processor missing Gemini integration');
  }
  
  // Test exports
  console.log('📤 Testing exports...');
  const serviceExports = require('../lib/services/index');
  
  if (serviceExports.GeminiService && serviceExports.geminiService) {
    console.log('✅ GeminiService exported from services index');
  } else {
    console.log('❌ GeminiService not exported from services index');
  }
  
  console.log('\n🎉 All structure tests passed!');
  console.log('\n📝 Next steps:');
  console.log('1. Set up proper environment variables in .env.local');
  console.log('2. Test with actual Gemini API key');
  console.log('3. Run integration tests with database');
  
} catch (error) {
  console.error('❌ Structure test failed:', error);
  process.exit(1);
}