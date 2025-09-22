import { NextRequest } from 'next/server';
import { POST as chatHandler } from '../../app/api/chat/route';
import { POST as createChatbotHandler } from '../../app/api/chatbot/route';
import { POST as importKnowledgeHandler } from '../../app/api/knowledge/import/route';
import { GET as getEmbedConfigHandler } from '../../app/api/embed/config/[chatbotId]/route';
import { connectToDatabase } from '../../lib/database';
import { Chatbot } from '../../lib/models/Chatbot';
import { User } from '../../lib/models/User';
import { KnowledgeItem } from '../../lib/models/KnowledgeItem';
import { ChatMessage } from '../../lib/models/ChatMessage';
import mongoose from 'mongoose';

// Mock external services
jest.mock('../../lib/services/gemini-service');
jest.mock('../../lib/firebase-admin');
jest.mock('../../lib/rate-limiter');
jest.mock('../../lib/session-manager');
jest.mock('../../lib/services/usage-tracker');
jest.mock('../../lib/services/cost-monitor');
jest.mock('../../lib/security/input-sanitizer');
jest.mock('../../lib/security/pii-detector');
jest.mock('../../lib/logger');
jest.mock('../../lib/database');
jest.mock('../../lib/models/Chatbot');
jest.mock('../../lib/models/User');
jest.mock('../../lib/models/KnowledgeItem');
jest.mock('../../lib/models/ChatMessage');

import { geminiService } from '../../lib/services/gemini-service';
import { checkChatRateLimit } from '../../lib/rate-limiter';
import { getOrCreateSession, validateSession } from '../../lib/session-manager';
import { UsageTracker } from '../../lib/services/usage-tracker';
import { CostMonitor } from '../../lib/services/cost-monitor';
import { InputSanitizer } from '../../lib/security/input-sanitizer';
import { PIIDetector } from '../../lib/security/pii-detector';

describe('Chat Workflow Integration Tests', () => {
  let testUser: any;
  let testChatbot: any;
  let testKnowledgeItems: any[];
  let testSession: any;

  beforeAll(async () => {
    // Mock database connection
    (connectToDatabase as jest.Mock).mockResolvedValue(undefined);
  });

  beforeEach(async () => {
    // Mock database operations
    jest.clearAllMocks();

    // Create mock test user
    testUser = {
      _id: 'user-id-123',
      firebaseUid: 'test-firebase-uid',
      email: 'test@example.com',
      name: 'Test User',
      plan: 'free',
    };

    // Create mock test chatbot
    testChatbot = {
      _id: 'chatbot-id-123',
      ownerId: testUser._id,
      chatbotId: 'cb_test123',
      name: 'Test Chatbot',
      description: 'Integration test chatbot',
      originWhitelist: ['https://example.com', 'https://test.com'],
      branding: {
        color: '#3B82F6',
        avatarUrl: '/default-avatar.png',
        botName: 'TestBot',
      },
      settings: {
        fallbackThreshold: 0.7,
        tone: 'casual',
      },
      embedKey: 'test-embed-key',
      isActive: true,
      isOriginAllowed: jest.fn().mockImplementation((origin) => {
        return ['https://example.com', 'https://test.com'].includes(origin);
      }),
    };

    // Create mock test knowledge items
    testKnowledgeItems = [
      {
        _id: 'knowledge-id-1',
        chatbotId: testChatbot._id,
        question: 'What are your business hours?',
        answer: 'We are open Monday to Friday, 9 AM to 5 PM.',
        searchableText: 'What are your business hours? We are open Monday to Friday, 9 AM to 5 PM.',
      },
      {
        _id: 'knowledge-id-2',
        chatbotId: testChatbot._id,
        question: 'How can I contact support?',
        answer: 'You can contact support at support@example.com or call 1-800-123-4567.',
        searchableText: 'How can I contact support? You can contact support at support@example.com or call 1-800-123-4567.',
      },
      {
        _id: 'knowledge-id-3',
        chatbotId: testChatbot._id,
        question: 'What is your return policy?',
        answer: 'We offer a 30-day return policy for all items in original condition.',
        searchableText: 'What is your return policy? We offer a 30-day return policy for all items in original condition.',
      },
    ];

    // Mock database queries
    (Chatbot.findByChatbotId as jest.Mock).mockResolvedValue(testChatbot);
    (User.findById as jest.Mock).mockResolvedValue(testUser);
    (ChatMessage.prototype.save as jest.Mock).mockResolvedValue(undefined);
    (ChatMessage.findOne as jest.Mock).mockResolvedValue({
      chatbotId: testChatbot._id,
      sessionId: 'test-session-123',
      userMessage: 'What are your business hours?',
      source: 'kb',
    });

    // Setup test session
    testSession = {
      sessionId: 'test-session-123',
      metadata: {
        ipAddress: '192.168.1.1',
      },
    };

    // Setup default mocks
    (checkChatRateLimit as jest.Mock).mockResolvedValue({ allowed: true });
    (getOrCreateSession as jest.Mock).mockReturnValue(testSession);
    (validateSession as jest.Mock).mockReturnValue({ valid: true });
    (UsageTracker.canMakeChat as jest.Mock).mockResolvedValue({ allowed: true });
    (UsageTracker.canUseGemini as jest.Mock).mockResolvedValue({ allowed: true });
    (UsageTracker.getUserUsage as jest.Mock).mockResolvedValue({
      chatsThisMonth: 10,
      geminiCallsThisMonth: 5,
    });
    (UsageTracker.getPlanLimits as jest.Mock).mockReturnValue({
      maxChatsPerMonth: 100,
      geminiCallsPerMonth: 50,
    });
    (InputSanitizer.sanitizeText as jest.Mock).mockImplementation((text) => text);
    (PIIDetector.isPIIRedactionRequired as jest.Mock).mockReturnValue(false);
    (CostMonitor.trackGeminiCall as jest.Mock).mockResolvedValue(undefined);
  });

  afterAll(async () => {
    // Cleanup mocks
    jest.restoreAllMocks();
  });

  describe('Complete Chat Flow - Knowledge Base Match', () => {
    test('should process chat request and return knowledge base answer', async () => {
      const request = new NextRequest('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': 'https://example.com',
          'User-Agent': 'Mozilla/5.0 Test Browser',
        },
        body: JSON.stringify({
          message: 'What are your business hours?',
          chatbotId: 'cb_test123',
          sessionId: 'test-session-123',
        }),
      });

      const response = await chatHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData).toMatchObject({
        reply: expect.stringContaining('Monday to Friday, 9 AM to 5 PM'),
        source: 'kb',
        fallback: false,
        sessionId: 'test-session-123',
      });

      // Verify chat message was saved
      const savedMessage = await ChatMessage.findOne({
        chatbotId: testChatbot._id,
        sessionId: 'test-session-123',
      });
      expect(savedMessage).toBeTruthy();
      expect(savedMessage?.userMessage).toBe('What are your business hours?');
      expect(savedMessage?.source).toBe('kb');
    });

    test('should handle partial knowledge base matches', async () => {
      const request = new NextRequest('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': 'https://example.com',
        },
        body: JSON.stringify({
          message: 'business hours today',
          chatbotId: 'cb_test123',
        }),
      });

      const response = await chatHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.source).toBe('kb');
      expect(responseData.reply).toContain('Monday to Friday');
    });
  });

  describe('Complete Chat Flow - Gemini Fallback', () => {
    test('should fallback to Gemini for unknown queries', async () => {
      // Mock Gemini response
      (geminiService.generateResponse as jest.Mock).mockResolvedValue({
        text: 'I apologize, but I don\'t have specific information about that topic. Please contact our support team for assistance.',
        tokensUsed: 150,
        model: 'gemini-1.5-flash',
      });

      const request = new NextRequest('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': 'https://example.com',
        },
        body: JSON.stringify({
          message: 'What is the meaning of life?',
          chatbotId: 'cb_test123',
        }),
      });

      const response = await chatHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData).toMatchObject({
        source: 'llm',
        fallback: true,
        reply: expect.stringContaining('don\'t have specific information'),
      });

      // Verify Gemini was called
      expect(geminiService.generateResponse).toHaveBeenCalled();

      // Verify cost tracking
      expect(CostMonitor.trackGeminiCall).toHaveBeenCalledWith(
        testChatbot._id.toString(),
        expect.any(Number),
        expect.any(Number),
        expect.objectContaining({
          model: 'gemini-1.5-flash',
        })
      );
    });

    test('should handle Gemini API failures gracefully', async () => {
      // Mock Gemini failure
      (geminiService.generateResponse as jest.Mock).mockRejectedValue(
        new Error('Gemini API unavailable')
      );

      const request = new NextRequest('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': 'https://example.com',
        },
        body: JSON.stringify({
          message: 'Unknown question',
          chatbotId: 'cb_test123',
        }),
      });

      const response = await chatHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.fallback).toBe(true);
      expect(responseData.reply).toContain('having trouble');
    });
  });

  describe('Chat Flow Security Validation', () => {
    test('should reject requests from unauthorized origins', async () => {
      const request = new NextRequest('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': 'https://unauthorized.com',
        },
        body: JSON.stringify({
          message: 'Test message',
          chatbotId: 'cb_test123',
        }),
      });

      const response = await chatHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(403);
      expect(responseData.error).toContain('Origin not authorized');
    });

    test('should reject requests without origin header', async () => {
      const request = new NextRequest('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: 'Test message',
          chatbotId: 'cb_test123',
        }),
      });

      const response = await chatHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(401);
      expect(responseData.error).toContain('origin');
    });

    test('should handle inactive chatbots', async () => {
      // Deactivate chatbot
      await Chatbot.findByIdAndUpdate(testChatbot._id, { isActive: false });

      const request = new NextRequest('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': 'https://example.com',
        },
        body: JSON.stringify({
          message: 'Test message',
          chatbotId: 'cb_test123',
        }),
      });

      const response = await chatHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(404);
      expect(responseData.error).toContain('not found or inactive');
    });
  });

  describe('Chat Flow Rate Limiting', () => {
    test('should handle rate limit exceeded', async () => {
      (checkChatRateLimit as jest.Mock).mockResolvedValue({
        allowed: false,
        ip: { allowed: false, remaining: 0, resetTime: Date.now() + 60000 },
        chatbot: { allowed: true },
        session: { allowed: true },
      });

      const request = new NextRequest('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': 'https://example.com',
        },
        body: JSON.stringify({
          message: 'Test message',
          chatbotId: 'cb_test123',
        }),
      });

      const response = await chatHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(429);
      expect(responseData.error).toContain('rate limit exceeded');
    });

    test('should handle usage quota exceeded', async () => {
      (UsageTracker.canMakeChat as jest.Mock).mockResolvedValue({
        allowed: false,
        upgradeRequired: true,
        reason: 'Monthly chat limit exceeded',
        currentUsage: 100,
        limit: 100,
      });

      const request = new NextRequest('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': 'https://example.com',
        },
        body: JSON.stringify({
          message: 'Test message',
          chatbotId: 'cb_test123',
        }),
      });

      const response = await chatHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(402);
      expect(responseData.error).toContain('Monthly chat limit exceeded');
    });
  });

  describe('Chat Flow Input Validation', () => {
    test('should validate message length', async () => {
      const longMessage = 'a'.repeat(1001);
      const request = new NextRequest('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': 'https://example.com',
        },
        body: JSON.stringify({
          message: longMessage,
          chatbotId: 'cb_test123',
        }),
      });

      const response = await chatHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Message too long');
    });

    test('should validate empty messages', async () => {
      const request = new NextRequest('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': 'https://example.com',
        },
        body: JSON.stringify({
          message: '   ',
          chatbotId: 'cb_test123',
        }),
      });

      const response = await chatHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Message cannot be empty');
    });

    test('should sanitize input messages', async () => {
      const maliciousMessage = '<script>alert("xss")</script>Hello';
      (InputSanitizer.sanitizeText as jest.Mock).mockReturnValue('Hello');

      const request = new NextRequest('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': 'https://example.com',
        },
        body: JSON.stringify({
          message: maliciousMessage,
          chatbotId: 'cb_test123',
        }),
      });

      const response = await chatHandler(request);

      expect(InputSanitizer.sanitizeText).toHaveBeenCalledWith(maliciousMessage, 1000);
      expect(response.status).toBe(200);
    });
  });

  describe('Chat Flow Session Management', () => {
    test('should create new session when not provided', async () => {
      const newSession = {
        sessionId: 'new-session-456',
        metadata: { ipAddress: '192.168.1.1' },
      };
      (getOrCreateSession as jest.Mock).mockReturnValue(newSession);

      const request = new NextRequest('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': 'https://example.com',
        },
        body: JSON.stringify({
          message: 'Hello',
          chatbotId: 'cb_test123',
          // No sessionId provided
        }),
      });

      const response = await chatHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.sessionId).toBe('new-session-456');
    });

    test('should handle invalid sessions', async () => {
      (validateSession as jest.Mock).mockReturnValue({ valid: false });

      const request = new NextRequest('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': 'https://example.com',
        },
        body: JSON.stringify({
          message: 'Hello',
          chatbotId: 'cb_test123',
          sessionId: 'invalid-session',
        }),
      });

      const response = await chatHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(401);
      expect(responseData.error).toContain('Invalid session');
    });
  });

  describe('Chat Flow Upgrade Prompts', () => {
    test('should show upgrade prompt for free users approaching limits', async () => {
      (UsageTracker.getUserUsage as jest.Mock).mockResolvedValue({
        chatsThisMonth: 85,
        geminiCallsThisMonth: 45,
      });

      const request = new NextRequest('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': 'https://example.com',
        },
        body: JSON.stringify({
          message: 'What are your business hours?',
          chatbotId: 'cb_test123',
        }),
      });

      const response = await chatHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.upgradePrompt).toBeDefined();
      expect(responseData.upgradePrompt.message).toContain('approaching your monthly limits');
      expect(responseData.upgradePrompt.usage).toEqual({
        chats: '85/100',
        geminiCalls: '45/50',
      });
    });
  });
});