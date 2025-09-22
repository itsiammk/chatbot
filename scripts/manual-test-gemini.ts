#!/usr/bin/env tsx

/**
 * Manual test for Gemini service functionality
 * Tests core methods without requiring Jest
 */

// Mock environment variables
process.env.MONGODB_URI = 'mongodb://localhost:27017/test';
process.env.FIREBASE_PROJECT_ID = 'test-project';
process.env.FIREBASE_PRIVATE_KEY = 'test-key';
process.env.FIREBASE_CLIENT_EMAIL = 'test@test.com';
process.env.GEMINI_API_KEY = 'test-key';
process.env.NEXTAUTH_SECRET = 'test-secret';

console.log('🧪 Manual Gemini Service Tests\n');

async function runTests() {
  try {
    const { GeminiService } = require('../lib/services/gemini-service');
    const service = GeminiService.getInstance();
    
    // Test 1: Prompt building
    console.log('📝 Test 1: Prompt Building');
    const mockChatbot = {
      _id: 'test-id',
      name: 'Test Company',
      branding: {
        botName: 'TestBot',
      },
      settings: {
        tone: 'professional',
      },
    };
    
    const mockKnowledgeItems = [
      {
        _id: 'kb1',
        question: 'What are your hours?',
        answer: 'We are open 9-5 Monday to Friday.',
      },
    ];
    
    const request = {
      query: 'What are your business hours?',
      chatbot: mockChatbot,
      context: {
        knowledgeItems: mockKnowledgeItems,
      },
    };
    
    const prompt = (service as any).buildPrompt(request);
    
    // Verify prompt structure
    const checks = [
      { name: 'System prompt includes bot name', pass: prompt.systemPrompt.includes('TestBot') },
      { name: 'System prompt includes tone', pass: prompt.systemPrompt.includes('professional') },
      { name: 'Context section includes knowledge', pass: prompt.contextSection.includes('What are your hours?') },
      { name: 'User query included', pass: prompt.userQuery.includes('What are your business hours?') },
    ];
    
    checks.forEach(check => {
      console.log(`  ${check.pass ? '✅' : '❌'} ${check.name}`);
    });
    
    // Test 2: Response processing
    console.log('\n🔄 Test 2: Response Processing');
    const testCases = [
      { input: '**Bold text**', expected: 'Bold text.' },
      { input: '# Header\nContent', expected: 'Header\nContent.' },
      { input: 'No punctuation', expected: 'No punctuation.' },
      { input: 'Has punctuation!', expected: 'Has punctuation!' },
    ];
    
    testCases.forEach(testCase => {
      const result = (service as any).processResponse(testCase.input);
      const pass = result === testCase.expected;
      console.log(`  ${pass ? '✅' : '❌'} "${testCase.input}" → "${result}"`);
      if (!pass) {
        console.log(`    Expected: "${testCase.expected}"`);
      }
    });
    
    // Test 3: Confidence calculation
    console.log('\n📊 Test 3: Confidence Calculation');
    const confidenceTests = [
      {
        name: 'With context and good response',
        request: { ...request },
        response: 'We are open Monday to Friday from 9 AM to 5 PM.',
        expectedRange: [0.6, 1.0],
      },
      {
        name: 'Without context',
        request: { query: 'Test', chatbot: mockChatbot },
        response: 'I can help you with that.',
        expectedRange: [0.4, 0.8],
      },
      {
        name: 'Uncertain response',
        request: { query: 'Test', chatbot: mockChatbot },
        response: 'I don\'t know about that, please contact support.',
        expectedRange: [0.1, 0.4],
      },
    ];
    
    confidenceTests.forEach(test => {
      const confidence = (service as any).calculateConfidence(test.request, test.response);
      const inRange = confidence >= test.expectedRange[0] && confidence <= test.expectedRange[1];
      console.log(`  ${inRange ? '✅' : '❌'} ${test.name}: ${confidence.toFixed(2)}`);
      if (!inRange) {
        console.log(`    Expected range: ${test.expectedRange[0]}-${test.expectedRange[1]}`);
      }
    });
    
    // Test 4: Error handling
    console.log('\n⚠️  Test 4: Error Handling');
    const errorTests = [
      { error: new Error('Network timeout'), shouldRetry: true },
      { error: new Error('Invalid API key'), shouldRetry: false },
      { error: new Error('Quota exceeded'), shouldRetry: false },
      { error: new Error('500 Internal Server Error'), shouldRetry: true },
    ];
    
    errorTests.forEach(test => {
      const shouldRetry = !(service as any).isNonRetryableError(test.error);
      const pass = shouldRetry === test.shouldRetry;
      console.log(`  ${pass ? '✅' : '❌'} "${test.error.message}" - Retry: ${shouldRetry}`);
    });
    
    // Test 5: Fallback responses
    console.log('\n🔄 Test 5: Fallback Responses');
    const fallback = (service as any).getFallbackResponse(mockChatbot);
    const fallbackChecks = [
      { name: 'Contains bot name', pass: fallback.includes('TestBot') },
      { name: 'Contains support reference', pass: fallback.toLowerCase().includes('support') },
      { name: 'Is reasonable length', pass: fallback.length > 20 && fallback.length < 300 },
    ];
    
    fallbackChecks.forEach(check => {
      console.log(`  ${check.pass ? '✅' : '❌'} ${check.name}`);
    });
    
    console.log('\n🎉 Manual tests completed!');
    
    // Summary
    const allChecks = [
      ...checks,
      ...testCases.map(tc => ({ pass: (service as any).processResponse(tc.input) === tc.expected })),
      ...confidenceTests.map(ct => {
        const conf = (service as any).calculateConfidence(ct.request, ct.response);
        return { pass: conf >= ct.expectedRange[0] && conf <= ct.expectedRange[1] };
      }),
      ...errorTests.map(et => ({ pass: !(service as any).isNonRetryableError(et.error) === et.shouldRetry })),
      ...fallbackChecks,
    ];
    
    const passed = allChecks.filter(c => c.pass).length;
    const total = allChecks.length;
    
    console.log(`\n📈 Results: ${passed}/${total} tests passed`);
    
    if (passed === total) {
      console.log('✨ All Gemini service functionality tests passed!');
    } else {
      console.log('⚠️  Some tests failed - please review the implementation.');
    }
    
  } catch (error) {
    console.error('❌ Test execution failed:', error);
  }
}

runTests();