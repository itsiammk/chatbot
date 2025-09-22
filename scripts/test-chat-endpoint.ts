#!/usr/bin/env tsx

/**
 * Test script for the chat API endpoint
 * Tests security features, rate limiting, and functionality
 */

import { config } from '../lib/config';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const TEST_CHATBOT_ID = 'cb_test123'; // You'll need to create this in your database
const TEST_ORIGIN = 'http://localhost:3000';

interface TestResult {
  name: string;
  passed: boolean;
  message: string;
  responseTime?: number;
}

class ChatAPITester {
  private results: TestResult[] = [];
  
  async runAllTests(): Promise<void> {
    console.log('🚀 Starting Chat API Tests...\n');
    
    // Basic functionality tests
    await this.testBasicChatFlow();
    await this.testSessionManagement();
    await this.testInputValidation();
    
    // Security tests
    await this.testOriginValidation();
    await this.testRateLimiting();
    await this.testInputSanitization();
    
    // Error handling tests
    await this.testErrorHandling();
    
    this.printResults();
  }
  
  private async testBasicChatFlow(): Promise<void> {
    console.log('📝 Testing basic chat flow...');
    
    try {
      const response = await this.makeRequest('/api/chat', {
        message: 'Hello, how can you help me?',
        chatbotId: TEST_CHATBOT_ID,
      });
      
      if (response.ok) {
        const data = await response.json();
        
        if (data.reply && data.source && typeof data.responseTime === 'number') {
          this.addResult('Basic Chat Flow', true, 'Chat request successful', data.responseTime);
        } else {
          this.addResult('Basic Chat Flow', false, 'Invalid response structure');
        }
      } else {
        const error = await response.text();
        this.addResult('Basic Chat Flow', false, `HTTP ${response.status}: ${error}`);
      }
    } catch (error) {
      this.addResult('Basic Chat Flow', false, `Request failed: ${error}`);
    }
  }
  
  private async testSessionManagement(): Promise<void> {
    console.log('🔐 Testing session management...');
    
    try {
      // First request without session ID
      const response1 = await this.makeRequest('/api/chat', {
        message: 'First message',
        chatbotId: TEST_CHATBOT_ID,
      });
      
      if (!response1.ok) {
        this.addResult('Session Management', false, 'First request failed');
        return;
      }
      
      const data1 = await response1.json();
      const sessionId = data1.sessionId;
      
      if (!sessionId) {
        this.addResult('Session Management', false, 'No session ID returned');
        return;
      }
      
      // Second request with session ID
      const response2 = await this.makeRequest('/api/chat', {
        message: 'Second message',
        chatbotId: TEST_CHATBOT_ID,
        sessionId: sessionId,
      });
      
      if (response2.ok) {
        const data2 = await response2.json();
        
        if (data2.sessionId === sessionId) {
          this.addResult('Session Management', true, 'Session persistence works');
        } else {
          this.addResult('Session Management', false, 'Session ID changed unexpectedly');
        }
      } else {
        this.addResult('Session Management', false, 'Second request failed');
      }
    } catch (error) {
      this.addResult('Session Management', false, `Test failed: ${error}`);
    }
  }
  
  private async testInputValidation(): Promise<void> {
    console.log('✅ Testing input validation...');
    
    const testCases = [
      { message: '', expected: 400, name: 'Empty message' },
      { message: 'x'.repeat(1001), expected: 400, name: 'Message too long' },
      { chatbotId: '', expected: 400, name: 'Empty chatbot ID' },
      { message: 'Valid message', chatbotId: 'invalid_id', expected: 404, name: 'Invalid chatbot ID' },
    ];
    
    for (const testCase of testCases) {
      try {
        const response = await this.makeRequest('/api/chat', {
          message: testCase.message || 'test',
          chatbotId: testCase.chatbotId || TEST_CHATBOT_ID,
        });
        
        if (response.status === testCase.expected) {
          this.addResult(`Input Validation - ${testCase.name}`, true, `Correctly returned ${testCase.expected}`);
        } else {
          this.addResult(`Input Validation - ${testCase.name}`, false, `Expected ${testCase.expected}, got ${response.status}`);
        }
      } catch (error) {
        this.addResult(`Input Validation - ${testCase.name}`, false, `Test failed: ${error}`);
      }
    }
  }
  
  private async testOriginValidation(): Promise<void> {
    console.log('🛡️ Testing origin validation...');
    
    try {
      // Test with no origin header
      const response1 = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: 'Test message',
          chatbotId: TEST_CHATBOT_ID,
        }),
      });
      
      if (response1.status === 403) {
        this.addResult('Origin Validation - No Origin', true, 'Correctly blocked request without origin');
      } else {
        this.addResult('Origin Validation - No Origin', false, `Expected 403, got ${response1.status}`);
      }
      
      // Test with unauthorized origin
      const response2 = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': 'https://malicious-site.com',
        },
        body: JSON.stringify({
          message: 'Test message',
          chatbotId: TEST_CHATBOT_ID,
        }),
      });
      
      if (response2.status === 403) {
        this.addResult('Origin Validation - Unauthorized Origin', true, 'Correctly blocked unauthorized origin');
      } else {
        this.addResult('Origin Validation - Unauthorized Origin', false, `Expected 403, got ${response2.status}`);
      }
    } catch (error) {
      this.addResult('Origin Validation', false, `Test failed: ${error}`);
    }
  }
  
  private async testRateLimiting(): Promise<void> {
    console.log('⏱️ Testing rate limiting...');
    
    try {
      const requests = [];
      
      // Send multiple requests quickly to trigger rate limiting
      for (let i = 0; i < 25; i++) {
        requests.push(
          this.makeRequest('/api/chat', {
            message: `Rate limit test message ${i}`,
            chatbotId: TEST_CHATBOT_ID,
          })
        );
      }
      
      const responses = await Promise.all(requests);
      const rateLimitedResponses = responses.filter(r => r.status === 429);
      
      if (rateLimitedResponses.length > 0) {
        this.addResult('Rate Limiting', true, `Rate limiting triggered after ${responses.length - rateLimitedResponses.length} requests`);
      } else {
        this.addResult('Rate Limiting', false, 'Rate limiting not triggered (may need adjustment)');
      }
    } catch (error) {
      this.addResult('Rate Limiting', false, `Test failed: ${error}`);
    }
  }
  
  private async testInputSanitization(): Promise<void> {
    console.log('🧹 Testing input sanitization...');
    
    const maliciousInputs = [
      '<script>alert("xss")</script>',
      '<iframe src="javascript:alert(1)"></iframe>',
      'javascript:alert(1)',
      '<img src="x" onerror="alert(1)">',
    ];
    
    for (const input of maliciousInputs) {
      try {
        const response = await this.makeRequest('/api/chat', {
          message: input,
          chatbotId: TEST_CHATBOT_ID,
        });
        
        if (response.ok) {
          const data = await response.json();
          
          // Check if the malicious content was sanitized
          if (!data.reply.includes('<script>') && !data.reply.includes('javascript:')) {
            this.addResult('Input Sanitization', true, 'Malicious input sanitized');
          } else {
            this.addResult('Input Sanitization', false, 'Malicious input not properly sanitized');
          }
        } else {
          this.addResult('Input Sanitization', false, `Request failed: ${response.status}`);
        }
      } catch (error) {
        this.addResult('Input Sanitization', false, `Test failed: ${error}`);
      }
      
      break; // Only test one case to avoid spam
    }
  }
  
  private async testErrorHandling(): Promise<void> {
    console.log('🚨 Testing error handling...');
    
    try {
      // Test with invalid JSON
      const response = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': TEST_ORIGIN,
        },
        body: 'invalid json',
      });
      
      if (response.status === 400) {
        this.addResult('Error Handling - Invalid JSON', true, 'Correctly handled invalid JSON');
      } else {
        this.addResult('Error Handling - Invalid JSON', false, `Expected 400, got ${response.status}`);
      }
    } catch (error) {
      this.addResult('Error Handling', false, `Test failed: ${error}`);
    }
  }
  
  private async makeRequest(endpoint: string, body: any): Promise<Response> {
    return fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Origin': TEST_ORIGIN,
      },
      body: JSON.stringify(body),
    });
  }
  
  private addResult(name: string, passed: boolean, message: string, responseTime?: number): void {
    this.results.push({ name, passed, message, responseTime });
  }
  
  private printResults(): void {
    console.log('\n📊 Test Results:');
    console.log('================');
    
    let passed = 0;
    let total = 0;
    
    for (const result of this.results) {
      const status = result.passed ? '✅' : '❌';
      const timing = result.responseTime ? ` (${result.responseTime}ms)` : '';
      
      console.log(`${status} ${result.name}: ${result.message}${timing}`);
      
      if (result.passed) passed++;
      total++;
    }
    
    console.log(`\n📈 Summary: ${passed}/${total} tests passed (${Math.round((passed / total) * 100)}%)`);
    
    if (passed === total) {
      console.log('🎉 All tests passed!');
    } else {
      console.log('⚠️ Some tests failed. Check the implementation.');
    }
  }
}

// Run tests if this script is executed directly
if (require.main === module) {
  const tester = new ChatAPITester();
  tester.runAllTests().catch(console.error);
}

export { ChatAPITester };