import { NextRequest } from 'next/server';

// Mock all external dependencies
jest.mock('../../lib/database');
jest.mock('../../lib/models/Chatbot');
jest.mock('../../lib/models/User');
jest.mock('../../lib/models/KnowledgeItem');
jest.mock('../../lib/models/ChatMessage');
jest.mock('../../lib/services/gemini-service');
jest.mock('../../lib/firebase-admin');
jest.mock('../../lib/rate-limiter');
jest.mock('../../lib/session-manager');
jest.mock('../../lib/services/usage-tracker');
jest.mock('../../lib/services/cost-monitor');
jest.mock('../../lib/security/input-sanitizer');
jest.mock('../../lib/security/pii-detector');
jest.mock('../../lib/logger');
jest.mock('../../lib/auth-middleware');
jest.mock('../../lib/embed-middleware');
jest.mock('../../lib/services/chat-processor');

import { POST as chatHandler } from '../../app/api/chat/route';
import { POST as createChatbotHandler } from '../../app/api/chatbot/route';
import { POST as importKnowledgeHandler } from '../../app/api/knowledge/import/route';
import { GET as getEmbedConfigHandler } from '../../app/api/embed/config/[chatbotId]/route';

// Import mocked dependencies
import { connectToDatabase } from '../../lib/database';
import { Chatbot } from '../../lib/models/Chatbot';
import { User } from '../../lib/models/User';
import { checkChatRateLimit } from '../../lib/rate-limiter';
import { getOrCreateSession, validateSession } from '../../lib/session-manager';
import { UsageTracker } from '../../lib/services/usage-tracker';
import { InputSanitizer } from '../../lib/security/input-sanitizer';
import { PIIDetector } from '../../lib/security/pii-detector';
import { getAuthenticatedUser } from '../../lib/auth-middleware';
import { withEmbedValidation, getValidatedChatbot } from '../../lib/embed-middleware';
import { chatProcessor } from '../../lib/services/chat-processor';

describe('API Integration Tests', () => {
  let mockUser: any;
  let mockChatbot: any;
  let mockSession: any;

  beforeEach(() => {
    jest.clearAllMocks();

    // Setup mock user
    mockUser = {
      _id: 'user-id-123',
      firebaseUid: 'test-firebase-uid',
      email: 'test@example.com',
      name: 'Test User',
      plan: 'free',
    };

    // Setup mock chatbot
    mockChatbot = {
      _id: 'chatbot-id-123',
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
      ownerId: mockUser._id,
      isOriginAllowed: jest.fn().mockImplementation((origin) => {
        return ['https://example.com', 'https://test.com'].includes(origin);
      }),
    };

    // Setup mock session
    mockSession = {
      sessionId: 'test-session-123',
      metadata: {
        ipAddress: '192.168.1.1',
      },
    };

    // Setup default mocks
    (connectToDatabase as jest.Mock).mockResolvedValue(undefined);
    (Chatbot.findByChatbotId as jest.Mock).mockResolvedValue(mockChatbot);
    (User.findById as jest.Mock).mockResolvedValue(mockUser);
    (checkChatRateLimit as jest.Mock).mockResolvedValue({ allowed: true });
    (getOrCreateSession as jest.Mock).mockReturnValue(mockSession);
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
    (getAuthenticatedUser as jest.Mock).mockReturnValue(mockUser);
    (getValidatedChatbot as jest.Mock).mockReturnValue(mockChatbot);
    
    // Mock chat processor
    (chatProcessor.processChat as jest.Mock).mockResolvedValue({
      reply: 'We are open Monday to Friday, 9 AM to 5 PM.',
      source: 'kb',
      confidence: 0.95,
      fallback: false,
      responseTime: 250,
      metadata: {
        knowledgeItemIds: ['kb1'],
        processedQuery: 'business hours',
      },
    });

    // Mock embed middleware
    (withEmbedValidation as jest.Mock).mockImplementation((handler) => {
      return async (req: NextRequest, context: any) => {
        const origin = req.headers.get('origin') || req.headers.get('referer');
        
        if (!mockChatbot.isOriginAllowed(origin)) {
          return new Response(JSON.stringify({ error: 'Origin not authorized' }), {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        return handler(req, context);
      };
    });
  });

  describe('Chat API Integration', () => {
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

      // Verify dependencies were called
      expect(connectToDatabase).toHaveBeenCalled();
      expect(Chatbot.findByChatbotId).toHaveBeenCalledWith('cb_test123');
      expect(chatProcessor.processChat).toHaveBeenCalled();
    });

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

    test('should handle rate limiting', async () => {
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
  });

  describe('Chatbot Management Integration', () => {
    test('should create chatbot with valid authentication', async () => {
      (UsageTracker.canCreateChatbot as jest.Mock).mockResolvedValue({ allowed: true });
      
      // Mock Chatbot constructor and save
      const mockChatbotInstance = {
        _id: 'chatbot-id-123',
        chatbotId: 'cb_test123',
        name: 'Test Chatbot',
        save: jest.fn().mockResolvedValue(undefined),
        toJSON: jest.fn().mockReturnValue({
          _id: 'chatbot-id-123',
          chatbotId: 'cb_test123',
          name: 'Test Chatbot',
          description: 'A test chatbot for integration testing',
          isActive: true,
        }),
      };

      (Chatbot as any).mockImplementation(() => mockChatbotInstance);

      const request = new NextRequest('http://localhost:3000/api/chatbot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-firebase-token',
        },
        body: JSON.stringify({
          name: 'Test Chatbot',
          description: 'A test chatbot for integration testing',
          originWhitelist: ['https://example.com', 'https://test.com'],
          branding: {
            color: '#3B82F6',
            avatarUrl: '/custom-avatar.png',
            botName: 'TestBot',
          },
          settings: {
            fallbackThreshold: 0.8,
            tone: 'casual',
          },
        }),
      });

      const response = await createChatbotHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(201);
      expect(responseData.success).toBe(true);
      expect(responseData.chatbot).toMatchObject({
        chatbotId: 'cb_test123',
        name: 'Test Chatbot',
        description: 'A test chatbot for integration testing',
        isActive: true,
      });

      expect(connectToDatabase).toHaveBeenCalled();
      expect(UsageTracker.canCreateChatbot).toHaveBeenCalledWith('user-id-123');
    });

    test('should enforce free plan chatbot limit', async () => {
      (UsageTracker.canCreateChatbot as jest.Mock).mockResolvedValue({
        allowed: false,
        upgradeRequired: true,
        reason: 'Free plan allows only 1 chatbot',
        currentUsage: 1,
        limit: 1,
      });

      const request = new NextRequest('http://localhost:3000/api/chatbot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-firebase-token',
        },
        body: JSON.stringify({
          name: 'Second Chatbot',
          originWhitelist: ['https://second.com'],
        }),
      });

      const response = await createChatbotHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(403);
      expect(responseData.error).toBe('Free plan allows only 1 chatbot');
      expect(responseData.upgradeRequired).toBe(true);
    });
  });

  describe('Knowledge Import Integration', () => {
    test('should import knowledge from text format', async () => {
      (UsageTracker.canAddKnowledgeItems as jest.Mock).mockResolvedValue({ allowed: true });
      (InputSanitizer.sanitizeFileContent as jest.Mock).mockImplementation((content) => content);
      (InputSanitizer.sanitizeHtml as jest.Mock).mockImplementation((html) => html);
      
      // Mock Chatbot.findOne for ownership validation
      (Chatbot.findOne as jest.Mock).mockResolvedValue(mockChatbot);
      
      // Mock KnowledgeItem constructor and save
      const mockKnowledgeItemInstance = {
        _id: 'knowledge-id-1',
        save: jest.fn().mockResolvedValue(undefined),
        toJSON: jest.fn().mockReturnValue({
          _id: 'knowledge-id-1',
          question: 'What are your business hours?',
          answer: 'We are open Monday to Friday, 9 AM to 5 PM.',
        }),
      };

      const { KnowledgeItem } = require('../../lib/models/KnowledgeItem');
      (KnowledgeItem as any).mockImplementation(() => mockKnowledgeItemInstance);

      const textContent = `Q: What are your business hours?
A: We are open Monday to Friday, 9 AM to 5 PM.

Q: How can I contact support?
A: You can contact support at support@example.com or call 1-800-123-4567.`;

      const request = new NextRequest('http://localhost:3000/api/knowledge/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
        body: JSON.stringify({
          chatbotId: 'cb_test123',
          content: textContent,
          format: 'text',
        }),
      });

      const response = await importKnowledgeHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(201);
      expect(responseData.success).toBe(true);
      expect(responseData.imported).toBe(2);
      expect(responseData.total).toBe(2);

      expect(Chatbot.findOne).toHaveBeenCalledWith({
        chatbotId: 'cb_test123',
        ownerId: mockUser._id,
      });
    });

    test('should handle usage quota exceeded during import', async () => {
      (UsageTracker.canAddKnowledgeItems as jest.Mock).mockResolvedValue({
        allowed: false,
        upgradeRequired: true,
        reason: 'Free plan allows only 50 knowledge items',
        currentUsage: 50,
        limit: 50,
      });

      const request = new NextRequest('http://localhost:3000/api/knowledge/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
        body: JSON.stringify({
          chatbotId: 'cb_test123',
          content: 'Q: Test?\nA: Test answer.',
          format: 'text',
        }),
      });

      const response = await importKnowledgeHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(403);
      expect(responseData.error).toBe('Free plan allows only 50 knowledge items');
      expect(responseData.upgradeRequired).toBe(true);
    });
  });

  describe('Embed Security Integration', () => {
    test('should allow requests from whitelisted origins', async () => {
      const request = new NextRequest(`http://localhost:3000/api/embed/config/${mockChatbot.chatbotId}`, {
        method: 'GET',
        headers: {
          'Origin': 'https://example.com',
        },
      });

      const response = await getEmbedConfigHandler(request, {
        params: { chatbotId: mockChatbot.chatbotId }
      });
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
      expect(responseData.config.chatbotId).toBe(mockChatbot.chatbotId);
    });

    test('should reject requests from non-whitelisted origins', async () => {
      const request = new NextRequest(`http://localhost:3000/api/embed/config/${mockChatbot.chatbotId}`, {
        method: 'GET',
        headers: {
          'Origin': 'https://malicious.com',
        },
      });

      const response = await getEmbedConfigHandler(request, {
        params: { chatbotId: mockChatbot.chatbotId }
      });
      const responseData = await response.json();

      expect(response.status).toBe(403);
      expect(responseData.error).toContain('Origin not authorized');
    });

    test('should return only public configuration data', async () => {
      const request = new NextRequest(`http://localhost:3000/api/embed/config/${mockChatbot.chatbotId}`, {
        method: 'GET',
        headers: {
          'Origin': 'https://example.com',
        },
      });

      const response = await getEmbedConfigHandler(request, {
        params: { chatbotId: mockChatbot.chatbotId }
      });
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.config).toEqual({
        chatbotId: mockChatbot.chatbotId,
        botName: mockChatbot.branding.botName,
        branding: {
          color: mockChatbot.branding.color,
          avatarUrl: mockChatbot.branding.avatarUrl,
        },
      });

      // Ensure sensitive data is not exposed
      expect(responseData.config.embedKey).toBeUndefined();
      expect(responseData.config.ownerId).toBeUndefined();
      expect(responseData.config.originWhitelist).toBeUndefined();
    });
  });
});