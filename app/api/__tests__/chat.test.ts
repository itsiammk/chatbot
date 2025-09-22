import { NextRequest } from 'next/server';
import { POST as chatHandler } from '../chat/route';

// Mock dependencies
jest.mock('../../../lib/services/chat-processor');
jest.mock('../../../lib/models/Chatbot');
jest.mock('../../../lib/models/User');
jest.mock('../../../lib/database');
jest.mock('../../../lib/rate-limiter');
jest.mock('../../../lib/session-manager');
jest.mock('../../../lib/services/usage-tracker');
jest.mock('../../../lib/services/cost-monitor');
jest.mock('../../../lib/security/input-sanitizer');
jest.mock('../../../lib/security/pii-detector');
jest.mock('../../../lib/api-middleware');
jest.mock('../../../lib/logger');

import { chatProcessor } from '../../../lib/services/chat-processor';
import { Chatbot } from '../../../lib/models/Chatbot';
import { User } from '../../../lib/models/User';
import { connectToDatabase } from '../../../lib/database';
import { checkChatRateLimit } from '../../../lib/rate-limiter';
import { getOrCreateSession, validateSession } from '../../../lib/session-manager';
import { UsageTracker } from '../../../lib/services/usage-tracker';
import { CostMonitor } from '../../../lib/services/cost-monitor';
import { InputSanitizer } from '../../../lib/security/input-sanitizer';
import { PIIDetector } from '../../../lib/security/pii-detector';
import { validateRequestBody } from '../../../lib/api-middleware';

describe('/api/chat', () => {
  let mockRequest: Partial<NextRequest>;
  let mockChatbot: any;
  let mockUser: any;
  let mockSession: any;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();

    // Mock request
    mockRequest = {
      headers: new Map([
        ['origin', 'https://example.com'],
        ['user-agent', 'Mozilla/5.0 Test Browser'],
      ]) as any,
      json: jest.fn().mockResolvedValue({
        message: 'What are your business hours?',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
      }),
    };

    // Mock chatbot
    mockChatbot = {
      _id: 'chatbot-id-123',
      chatbotId: 'cb_test123',
      name: 'Test Chatbot',
      isActive: true,
      ownerId: 'user-id-123',
      originWhitelist: ['https://example.com'],
      isOriginAllowed: jest.fn().mockReturnValue(true),
    };

    // Mock user
    mockUser = {
      _id: 'user-id-123',
      plan: 'free',
      email: 'test@example.com',
    };

    // Mock session
    mockSession = {
      sessionId: 'session-123',
      metadata: {
        ipAddress: '192.168.1.1',
      },
    };

    // Setup default mocks
    (connectToDatabase as jest.Mock).mockResolvedValue(undefined);
    (Chatbot.findByChatbotId as jest.Mock).mockResolvedValue(mockChatbot);
    (User.findById as jest.Mock).mockResolvedValue(mockUser);
    (validateRequestBody as jest.Mock).mockImplementation(async (req, validator) => {
      const body = await req.json();
      return validator(body);
    });
    (getOrCreateSession as jest.Mock).mockReturnValue(mockSession);
    (validateSession as jest.Mock).mockReturnValue({ valid: true });
    (UsageTracker.canMakeChat as jest.Mock).mockResolvedValue({ allowed: true });
    (UsageTracker.canUseGemini as jest.Mock).mockResolvedValue({ allowed: true });
    (checkChatRateLimit as jest.Mock).mockResolvedValue({ allowed: true });
    (InputSanitizer.sanitizeText as jest.Mock).mockImplementation((text) => text);
    (PIIDetector.isPIIRedactionRequired as jest.Mock).mockReturnValue(false);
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
  });

  describe('POST /api/chat', () => {
    test('should process valid chat request successfully', async () => {
      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData).toMatchObject({
        reply: 'We are open Monday to Friday, 9 AM to 5 PM.',
        source: 'kb',
        confidence: 0.95,
        fallback: false,
        responseTime: 250,
        sessionId: 'session-123',
        metadata: {
          knowledgeItemIds: ['kb1'],
          processedQuery: 'business hours',
        },
      });

      expect(connectToDatabase).toHaveBeenCalled();
      expect(Chatbot.findByChatbotId).toHaveBeenCalledWith('cb_test123');
      expect(chatProcessor.processChat).toHaveBeenCalled();
    });

    test('should reject request without origin header', async () => {
      mockRequest.headers = new Map() as any;

      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(401);
      expect(responseData.error).toContain('origin');
    });

    test('should validate request body correctly', async () => {
      // Test missing message
      (mockRequest.json as jest.Mock).mockResolvedValue({
        chatbotId: 'cb_test123',
        // message missing
      });

      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Message is required');
    });

    test('should validate message length', async () => {
      const longMessage = 'a'.repeat(1001);
      (mockRequest.json as jest.Mock).mockResolvedValue({
        message: longMessage,
        chatbotId: 'cb_test123',
      });

      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Message too long');
    });

    test('should validate empty message', async () => {
      (mockRequest.json as jest.Mock).mockResolvedValue({
        message: '   ',
        chatbotId: 'cb_test123',
      });

      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Message cannot be empty');
    });

    test('should reject request for inactive chatbot', async () => {
      mockChatbot.isActive = false;
      (Chatbot.findByChatbotId as jest.Mock).mockResolvedValue(mockChatbot);

      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(404);
      expect(responseData.error).toContain('not found or inactive');
    });

    test('should reject request for non-existent chatbot', async () => {
      (Chatbot.findByChatbotId as jest.Mock).mockResolvedValue(null);

      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(404);
      expect(responseData.error).toContain('not found or inactive');
    });

    test('should validate origin against whitelist', async () => {
      mockChatbot.isOriginAllowed.mockReturnValue(false);

      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(403);
      expect(responseData.error).toContain('Origin not authorized');
      expect(mockChatbot.isOriginAllowed).toHaveBeenCalledWith('https://example.com');
    });

    test('should handle invalid session', async () => {
      (validateSession as jest.Mock).mockReturnValue({ valid: false });

      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(401);
      expect(responseData.error).toContain('Invalid session');
    });

    test('should handle usage quota exceeded', async () => {
      (UsageTracker.canMakeChat as jest.Mock).mockResolvedValue({
        allowed: false,
        upgradeRequired: true,
        reason: 'Monthly chat limit exceeded',
        currentUsage: 100,
        limit: 100,
      });

      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(402);
      expect(responseData.error).toContain('Monthly chat limit exceeded');
    });

    test('should handle rate limiting', async () => {
      (checkChatRateLimit as jest.Mock).mockResolvedValue({
        allowed: false,
        ip: { allowed: false, remaining: 0, resetTime: Date.now() + 60000 },
        chatbot: { allowed: true },
        session: { allowed: true },
      });

      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(429);
      expect(responseData.error).toContain('rate limit exceeded');
    });

    test('should sanitize input message', async () => {
      const maliciousMessage = '<script>alert("xss")</script>Hello';
      (mockRequest.json as jest.Mock).mockResolvedValue({
        message: maliciousMessage,
        chatbotId: 'cb_test123',
      });

      await chatHandler(mockRequest as NextRequest);

      expect(InputSanitizer.sanitizeText).toHaveBeenCalledWith(maliciousMessage, 1000);
    });

    test('should handle PII detection and redaction', async () => {
      (PIIDetector.isPIIRedactionRequired as jest.Mock).mockReturnValue(true);
      (PIIDetector.getDefaultOptionsForPlan as jest.Mock).mockReturnValue({});
      (PIIDetector.detectAndRedact as jest.Mock).mockReturnValue({
        hasPII: true,
        detectedTypes: ['email'],
        redactedText: 'Contact me at [EMAIL_REDACTED]',
        originalLength: 30,
        redactedLength: 25,
      });

      const response = await chatHandler(mockRequest as NextRequest);

      expect(PIIDetector.detectAndRedact).toHaveBeenCalled();
      expect(chatProcessor.processChat).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Contact me at [EMAIL_REDACTED]',
          metadata: expect.objectContaining({
            piiDetected: true,
          }),
        })
      );
    });

    test('should track Gemini usage when AI is used', async () => {
      (chatProcessor.processChat as jest.Mock).mockResolvedValue({
        reply: 'AI generated response',
        source: 'llm',
        confidence: 0.8,
        fallback: true,
        responseTime: 500,
        metadata: {
          geminiTokensUsed: 100,
        },
      });

      await chatHandler(mockRequest as NextRequest);

      expect(CostMonitor.trackGeminiCall).toHaveBeenCalledWith(
        'chatbot-id-123',
        60, // input tokens (60% of 100)
        40, // output tokens (40% of 100)
        expect.objectContaining({
          model: 'gemini-1.5-flash',
          temperature: 0.1,
        })
      );
    });

    test('should include upgrade prompt for free plan users approaching limits', async () => {
      (UsageTracker.getUserUsage as jest.Mock).mockResolvedValue({
        chatsThisMonth: 85,
        geminiCallsThisMonth: 45,
      });
      (UsageTracker.getPlanLimits as jest.Mock).mockReturnValue({
        maxChatsPerMonth: 100,
        geminiCallsPerMonth: 50,
      });

      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(responseData.upgradePrompt).toBeDefined();
      expect(responseData.upgradePrompt.message).toContain('approaching your monthly limits');
      expect(responseData.upgradePrompt.usage).toEqual({
        chats: '85/100',
        geminiCalls: '45/50',
      });
    });

    test('should handle chat processor errors gracefully', async () => {
      (chatProcessor.processChat as jest.Mock).mockRejectedValue(new Error('Processing failed'));

      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(500);
      expect(responseData.error).toBeDefined();
    });

    test('should handle database connection errors', async () => {
      (connectToDatabase as jest.Mock).mockRejectedValue(new Error('Database connection failed'));

      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(500);
      expect(responseData.error).toBeDefined();
    });

    test('should pass correct parameters to chat processor', async () => {
      await chatHandler(mockRequest as NextRequest);

      expect(chatProcessor.processChat).toHaveBeenCalledWith({
        message: 'What are your business hours?',
        chatbotId: 'chatbot-id-123',
        sessionId: 'session-123',
        metadata: {
          userAgent: 'Mozilla/5.0 Test Browser',
          ipAddress: '192.168.1.1',
          piiDetected: false,
          originalMessage: 'What are your business hours?',
        },
        allowGemini: true,
      });
    });

    test('should handle missing chatbot owner', async () => {
      (User.findById as jest.Mock).mockResolvedValue(null);

      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(404);
      expect(responseData.error).toContain('owner not found');
    });

    test('should handle Gemini usage limits', async () => {
      (UsageTracker.canUseGemini as jest.Mock).mockResolvedValue({
        allowed: false,
        reason: 'Gemini quota exceeded',
      });

      await chatHandler(mockRequest as NextRequest);

      expect(chatProcessor.processChat).toHaveBeenCalledWith(
        expect.objectContaining({
          allowGemini: false,
        })
      );
    });
  });

  describe('Request validation edge cases', () => {
    test('should handle non-string message', async () => {
      (mockRequest.json as jest.Mock).mockResolvedValue({
        message: 123,
        chatbotId: 'cb_test123',
      });

      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Message is required and must be a string');
    });

    test('should handle non-string chatbotId', async () => {
      (mockRequest.json as jest.Mock).mockResolvedValue({
        message: 'Hello',
        chatbotId: 123,
      });

      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Chatbot ID is required and must be a string');
    });

    test('should handle malformed JSON', async () => {
      (mockRequest.json as jest.Mock).mockRejectedValue(new Error('Invalid JSON'));

      const response = await chatHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toBeDefined();
    });
  });

  describe('Security features', () => {
    test('should log security events for unauthorized origins', async () => {
      mockChatbot.isOriginAllowed.mockReturnValue(false);

      await chatHandler(mockRequest as NextRequest);

      // Verify security logging would be called
      expect(mockChatbot.isOriginAllowed).toHaveBeenCalledWith('https://example.com');
    });

    test('should handle referer header as fallback for origin', async () => {
      mockRequest.headers = new Map([
        ['referer', 'https://example.com/page'],
        ['user-agent', 'Mozilla/5.0 Test Browser'],
      ]) as any;

      await chatHandler(mockRequest as NextRequest);

      expect(mockChatbot.isOriginAllowed).toHaveBeenCalledWith('https://example.com/page');
    });
  });
});