#!/usr/bin/env tsx

/**
 * Validation script for Gemini API integration
 * Tests the Gemini service functionality and integration with chat processor
 */

import { geminiService } from '../lib/services/gemini-service';
import { chatProcessor } from '../lib/services/chat-processor';
import { connectToDatabase } from '../lib/database';
import { Chatbot } from '../lib/models/Chatbot';
import { KnowledgeItem } from '../lib/models/KnowledgeItem';
import { User } from '../lib/models/User';
import mongoose from 'mongoose';

interface TestResult {
  test: string;
  passed: boolean;
  message: string;
  duration?: number;
}

class GeminiIntegrationValidator {
  private results: TestResult[] = [];
  private testChatbotId: string = '';
  private testUserId: string = '';

  async runAllTests(): Promise<void> {
    console.log('🚀 Starting Gemini API Integration Validation\n');

    try {
      await this.setupTestData();
      await this.testGeminiConnection();
      await this.testPromptGeneration();
      await this.testResponseProcessing();
      await this.testErrorHandling();
      await this.testChatProcessorIntegration();
      await this.testContextInjection();
      await this.cleanupTestData();
    } catch (error) {
      console.error('❌ Validation failed with error:', error);
    } finally {
      await this.printResults();
      await mongoose.disconnect();
    }
  }

  private async setupTestData(): Promise<void> {
    console.log('📋 Setting up test data...');
    
    try {
      await connectToDatabase();

      // Create test user
      const testUser = new User({
        firebaseUid: 'test-gemini-user',
        email: 'test-gemini@example.com',
        name: 'Gemini Test User',
        plan: 'free',
      });
      await testUser.save();
      this.testUserId = testUser._id.toString();

      // Create test chatbot
      const testChatbot = new Chatbot({
        ownerId: testUser._id,
        chatbotId: 'cb_gemini_test',
        name: 'Gemini Test Company',
        description: 'Test chatbot for Gemini integration',
        originWhitelist: ['https://test.example.com'],
        branding: {
          color: '#007bff',
          avatarUrl: 'https://example.com/avatar.png',
          botName: 'GeminiBot',
        },
        settings: {
          fallbackThreshold: 0.7,
          tone: 'professional',
        },
        isActive: true,
      });
      await testChatbot.save();
      this.testChatbotId = testChatbot._id.toString();

      // Create test knowledge items
      const knowledgeItems = [
        {
          chatbotId: testChatbot._id,
          question: 'What are your business hours?',
          answer: 'We are open Monday to Friday from 9 AM to 5 PM EST.',
          searchableText: 'business hours monday friday 9am 5pm est',
          tags: ['hours', 'schedule'],
        },
        {
          chatbotId: testChatbot._id,
          question: 'How do I contact support?',
          answer: 'You can reach our support team at support@example.com or call 1-800-123-4567.',
          searchableText: 'contact support email phone help',
          tags: ['support', 'contact'],
        },
        {
          chatbotId: testChatbot._id,
          question: 'What is your return policy?',
          answer: 'We offer a 30-day return policy for all products. Items must be in original condition.',
          searchableText: 'return policy 30 days refund exchange',
          tags: ['returns', 'policy'],
        },
      ];

      for (const item of knowledgeItems) {
        const knowledgeItem = new KnowledgeItem(item);
        await knowledgeItem.save();
      }

      this.addResult('Setup test data', true, 'Test chatbot and knowledge base created');
    } catch (error) {
      this.addResult('Setup test data', false, `Failed: ${error}`);
      throw error;
    }
  }

  private async testGeminiConnection(): Promise<void> {
    console.log('🔌 Testing Gemini API connection...');
    
    const startTime = Date.now();
    try {
      const isConnected = await geminiService.validateConnection();
      const duration = Date.now() - startTime;
      
      if (isConnected) {
        this.addResult('Gemini API connection', true, 'Successfully connected to Gemini API', duration);
      } else {
        this.addResult('Gemini API connection', false, 'Failed to connect to Gemini API', duration);
      }
    } catch (error) {
      const duration = Date.now() - startTime;
      this.addResult('Gemini API connection', false, `Connection error: ${error}`, duration);
    }
  }

  private async testPromptGeneration(): Promise<void> {
    console.log('📝 Testing prompt generation...');
    
    try {
      const chatbot = await Chatbot.findById(this.testChatbotId);
      if (!chatbot) throw new Error('Test chatbot not found');

      const knowledgeItems = await KnowledgeItem.find({ chatbotId: chatbot._id }).limit(2);
      
      const request = {
        query: 'What are your business hours?',
        chatbot,
        context: {
          knowledgeItems,
        },
      };

      // Access private method for testing
      const prompt = (geminiService as any).buildPrompt(request);
      
      const checks = [
        { condition: prompt.systemPrompt.includes('GeminiBot'), message: 'Bot name in system prompt' },
        { condition: prompt.systemPrompt.includes('professional'), message: 'Tone in system prompt' },
        { condition: prompt.contextSection.includes('business hours'), message: 'Knowledge context included' },
        { condition: prompt.userQuery.includes('What are your business hours?'), message: 'User query included' },
      ];

      let allPassed = true;
      for (const check of checks) {
        if (!check.condition) {
          allPassed = false;
          this.addResult(`Prompt generation - ${check.message}`, false, 'Missing expected content');
        }
      }

      if (allPassed) {
        this.addResult('Prompt generation', true, 'All prompt components generated correctly');
      }
    } catch (error) {
      this.addResult('Prompt generation', false, `Error: ${error}`);
    }
  }

  private async testResponseProcessing(): Promise<void> {
    console.log('🔄 Testing response processing...');
    
    try {
      const testCases = [
        { input: '**Bold text**', expected: 'Bold text' },
        { input: '# Header\nContent here', expected: 'Content here' },
        { input: 'Text without punctuation', expected: 'Text without punctuation.' },
        { input: 'a'.repeat(1500), expectedLength: 1000 },
      ];

      let allPassed = true;
      for (const testCase of testCases) {
        const result = (geminiService as any).processResponse(testCase.input);
        
        if (testCase.expected && result !== testCase.expected) {
          allPassed = false;
          this.addResult('Response processing', false, `Expected "${testCase.expected}", got "${result}"`);
        }
        
        if (testCase.expectedLength && result.length > testCase.expectedLength) {
          allPassed = false;
          this.addResult('Response processing', false, `Response too long: ${result.length} chars`);
        }
      }

      if (allPassed) {
        this.addResult('Response processing', true, 'All response processing tests passed');
      }
    } catch (error) {
      this.addResult('Response processing', false, `Error: ${error}`);
    }
  }

  private async testErrorHandling(): Promise<void> {
    console.log('⚠️ Testing error handling...');
    
    try {
      const chatbot = await Chatbot.findById(this.testChatbotId);
      if (!chatbot) throw new Error('Test chatbot not found');

      // Test with invalid API key scenario (simulate by using invalid model)
      const originalModel = (geminiService as any).model;
      (geminiService as any).model = {
        generateContent: jest.fn().mockRejectedValue(new Error('API key invalid')),
      };

      const request = {
        query: 'Test error handling',
        chatbot,
      };

      const response = await geminiService.generateResponse(request);
      
      // Restore original model
      (geminiService as any).model = originalModel;

      if (response.fallback && response.confidence === 0) {
        this.addResult('Error handling', true, 'Gracefully handled API failure with fallback');
      } else {
        this.addResult('Error handling', false, 'Did not handle API failure correctly');
      }
    } catch (error) {
      this.addResult('Error handling', false, `Error: ${error}`);
    }
  }

  private async testChatProcessorIntegration(): Promise<void> {
    console.log('🤖 Testing chat processor integration...');
    
    const startTime = Date.now();
    try {
      const chatbot = await Chatbot.findById(this.testChatbotId);
      if (!chatbot) throw new Error('Test chatbot not found');

      // Test with a query that should trigger Gemini fallback
      const query = {
        message: 'Tell me about your company history and founding story',
        chatbotId: chatbot.chatbotId,
        sessionId: 'test-session-gemini',
        metadata: {
          userAgent: 'test-agent',
          ipAddress: '127.0.0.1',
        },
      };

      const response = await chatProcessor.processChat(query);
      const duration = Date.now() - startTime;

      const checks = [
        { condition: response.reply && response.reply.length > 0, message: 'Response generated' },
        { condition: response.source === 'llm', message: 'Source marked as LLM' },
        { condition: response.responseTime > 0, message: 'Response time recorded' },
        { condition: response.metadata, message: 'Metadata included' },
      ];

      let allPassed = true;
      for (const check of checks) {
        if (!check.condition) {
          allPassed = false;
          this.addResult(`Chat processor integration - ${check.message}`, false, 'Check failed');
        }
      }

      if (allPassed) {
        this.addResult('Chat processor integration', true, `Successfully processed chat with Gemini fallback`, duration);
      }
    } catch (error) {
      const duration = Date.now() - startTime;
      this.addResult('Chat processor integration', false, `Error: ${error}`, duration);
    }
  }

  private async testContextInjection(): Promise<void> {
    console.log('📚 Testing context injection...');
    
    try {
      const chatbot = await Chatbot.findById(this.testChatbotId);
      if (!chatbot) throw new Error('Test chatbot not found');

      const knowledgeItems = await KnowledgeItem.find({ chatbotId: chatbot._id });
      
      const request = {
        query: 'What are your hours?',
        chatbot,
        context: {
          knowledgeItems: knowledgeItems.slice(0, 2),
        },
      };

      const response = await geminiService.generateResponse(request);
      
      const checks = [
        { condition: response.metadata.contextItems.length > 0, message: 'Context items included in metadata' },
        { condition: response.confidence > 0.5, message: 'Higher confidence with context' },
        { condition: !response.fallback, message: 'Not marked as fallback' },
      ];

      let allPassed = true;
      for (const check of checks) {
        if (!check.condition) {
          allPassed = false;
          this.addResult(`Context injection - ${check.message}`, false, 'Check failed');
        }
      }

      if (allPassed) {
        this.addResult('Context injection', true, 'Context properly injected and processed');
      }
    } catch (error) {
      this.addResult('Context injection', false, `Error: ${error}`);
    }
  }

  private async cleanupTestData(): Promise<void> {
    console.log('🧹 Cleaning up test data...');
    
    try {
      await KnowledgeItem.deleteMany({ chatbotId: this.testChatbotId });
      await Chatbot.findByIdAndDelete(this.testChatbotId);
      await User.findByIdAndDelete(this.testUserId);
      
      this.addResult('Cleanup test data', true, 'Test data cleaned up successfully');
    } catch (error) {
      this.addResult('Cleanup test data', false, `Cleanup error: ${error}`);
    }
  }

  private addResult(test: string, passed: boolean, message: string, duration?: number): void {
    this.results.push({ test, passed, message, duration });
  }

  private async printResults(): Promise<void> {
    console.log('\n📊 Validation Results:');
    console.log('=' .repeat(80));
    
    let passedCount = 0;
    let totalCount = this.results.length;
    
    for (const result of this.results) {
      const status = result.passed ? '✅' : '❌';
      const duration = result.duration ? ` (${result.duration}ms)` : '';
      console.log(`${status} ${result.test}${duration}`);
      console.log(`   ${result.message}`);
      
      if (result.passed) passedCount++;
    }
    
    console.log('=' .repeat(80));
    console.log(`📈 Summary: ${passedCount}/${totalCount} tests passed`);
    
    if (passedCount === totalCount) {
      console.log('🎉 All Gemini integration tests passed!');
    } else {
      console.log('⚠️  Some tests failed. Please check the configuration and try again.');
    }
  }
}

// Run validation if called directly
if (require.main === module) {
  const validator = new GeminiIntegrationValidator();
  validator.runAllTests().catch(console.error);
}

export { GeminiIntegrationValidator };