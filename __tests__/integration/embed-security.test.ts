import { NextRequest } from 'next/server';
import { GET as getEmbedConfigHandler } from '../../app/api/embed/config/[chatbotId]/route';
import { GET as getEmbedScriptHandler } from '../../app/api/embed/script/[chatbotId]/route';
import { POST as rotateEmbedKeyHandler } from '../../app/api/embed/rotate-key/[chatbotId]/route';
import { PUT as updateEmbedSettingsHandler } from '../../app/api/embed/settings/[chatbotId]/route';
import { connectToDatabase } from '../../lib/database';
import { Chatbot } from '../../lib/models/Chatbot';
import { User } from '../../lib/models/User';
import mongoose from 'mongoose';

// Mock middleware and services
jest.mock('../../lib/embed-middleware');
jest.mock('../../lib/auth-middleware');
jest.mock('../../lib/rate-limiter');
jest.mock('../../lib/logger');

import { withEmbedValidation, withEmbedRateLimit, getValidatedChatbot } from '../../lib/embed-middleware';
import { getAuthenticatedUser } from '../../lib/auth-middleware';
import { checkEmbedRateLimit } from '../../lib/rate-limiter';

describe('Embed Security Integration Tests', () => {
  let testUser: any;
  let testChatbot: any;
  let unauthorizedChatbot: any;

  beforeAll(async () => {
    await connectToDatabase();
  });

  beforeEach(async () => {
    // Clear collections
    await User.deleteMany({});
    await Chatbot.deleteMany({});

    // Create test user
    testUser = new User({
      firebaseUid: 'test-firebase-uid',
      email: 'test@example.com',
      name: 'Test User',
      plan: 'free',
    });
    await testUser.save();

    // Create test chatbot with specific origin whitelist
    testChatbot = new Chatbot({
      ownerId: testUser._id,
      chatbotId: 'cb_test123',
      name: 'Test Chatbot',
      description: 'Integration test chatbot',
      originWhitelist: ['https://example.com', 'https://test.com', 'https://subdomain.example.com'],
      branding: {
        color: '#3B82F6',
        avatarUrl: '/default-avatar.png',
        botName: 'TestBot',
      },
      settings: {
        fallbackThreshold: 0.7,
        tone: 'casual',
      },
      embedKey: 'test-embed-key-123',
      embedKeyRotatedAt: new Date(),
      isActive: true,
    });
    await testChatbot.save();

    // Create unauthorized chatbot (different origin whitelist)
    unauthorizedChatbot = new Chatbot({
      ownerId: testUser._id,
      chatbotId: 'cb_unauthorized456',
      name: 'Unauthorized Chatbot',
      description: 'Chatbot with different origins',
      originWhitelist: ['https://other.com'],
      branding: {
        color: '#EF4444',
        avatarUrl: '/default-avatar.png',
        botName: 'UnauthorizedBot',
      },
      settings: {
        fallbackThreshold: 0.7,
        tone: 'formal',
      },
      embedKey: 'unauthorized-embed-key-456',
      embedKeyRotatedAt: new Date(),
      isActive: true,
    });
    await unauthorizedChatbot.save();

    // Setup mocks
    (getAuthenticatedUser as jest.Mock).mockReturnValue(testUser);
    (checkEmbedRateLimit as jest.Mock).mockResolvedValue({ allowed: true });
    
    // Mock embed middleware to simulate validation
    (withEmbedValidation as jest.Mock).mockImplementation((handler) => {
      return async (req: NextRequest, context: any) => {
        const origin = req.headers.get('origin') || req.headers.get('referer');
        const chatbotId = context.params.chatbotId;
        
        const chatbot = await Chatbot.findOne({ chatbotId, isActive: true });
        if (!chatbot) {
          return new Response(JSON.stringify({ error: 'Chatbot not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        if (!chatbot.isOriginAllowed(origin)) {
          return new Response(JSON.stringify({ error: 'Origin not authorized' }), {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        // Add chatbot to request for handler
        (req as any).validatedChatbot = chatbot;
        return handler(req, context);
      };
    });

    (withEmbedRateLimit as jest.Mock).mockImplementation((handler) => handler);
    (getValidatedChatbot as jest.Mock).mockImplementation((req) => (req as any).validatedChatbot);
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  describe('Origin Validation', () => {
    test('should allow requests from whitelisted origins', async () => {
      const allowedOrigins = [
        'https://example.com',
        'https://test.com',
        'https://subdomain.example.com',
      ];

      for (const origin of allowedOrigins) {
        const request = new NextRequest(`http://localhost:3000/api/embed/config/${testChatbot.chatbotId}`, {
          method: 'GET',
          headers: {
            'Origin': origin,
          },
        });

        const response = await getEmbedConfigHandler(request, {
          params: { chatbotId: testChatbot.chatbotId }
        });
        const responseData = await response.json();

        expect(response.status).toBe(200);
        expect(responseData.success).toBe(true);
        expect(responseData.config.chatbotId).toBe(testChatbot.chatbotId);
      }
    });

    test('should reject requests from non-whitelisted origins', async () => {
      const unauthorizedOrigins = [
        'https://malicious.com',
        'https://unauthorized.example.com',
        'http://example.com', // Different protocol
        'https://example.com.evil.com', // Subdomain attack
      ];

      for (const origin of unauthorizedOrigins) {
        const request = new NextRequest(`http://localhost:3000/api/embed/config/${testChatbot.chatbotId}`, {
          method: 'GET',
          headers: {
            'Origin': origin,
          },
        });

        const response = await getEmbedConfigHandler(request, {
          params: { chatbotId: testChatbot.chatbotId }
        });
        const responseData = await response.json();

        expect(response.status).toBe(403);
        expect(responseData.error).toContain('Origin not authorized');
      }
    });

    test('should handle missing origin header', async () => {
      const request = new NextRequest(`http://localhost:3000/api/embed/config/${testChatbot.chatbotId}`, {
        method: 'GET',
        // No origin header
      });

      const response = await getEmbedConfigHandler(request, {
        params: { chatbotId: testChatbot.chatbotId }
      });
      const responseData = await response.json();

      expect(response.status).toBe(403);
      expect(responseData.error).toContain('Origin not authorized');
    });

    test('should use referer header as fallback for origin', async () => {
      const request = new NextRequest(`http://localhost:3000/api/embed/config/${testChatbot.chatbotId}`, {
        method: 'GET',
        headers: {
          'Referer': 'https://example.com/page',
        },
      });

      const response = await getEmbedConfigHandler(request, {
        params: { chatbotId: testChatbot.chatbotId }
      });
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
    });

    test('should handle wildcard origin whitelist', async () => {
      // Create chatbot with wildcard origin
      const wildcardChatbot = new Chatbot({
        ownerId: testUser._id,
        chatbotId: 'cb_wildcard789',
        name: 'Wildcard Chatbot',
        description: 'Chatbot allowing all origins',
        originWhitelist: ['*'],
        branding: {
          color: '#10B981',
          avatarUrl: '/default-avatar.png',
          botName: 'WildcardBot',
        },
        settings: {
          fallbackThreshold: 0.7,
          tone: 'casual',
        },
        embedKey: 'wildcard-embed-key-789',
        embedKeyRotatedAt: new Date(),
        isActive: true,
      });
      await wildcardChatbot.save();

      const request = new NextRequest(`http://localhost:3000/api/embed/config/${wildcardChatbot.chatbotId}`, {
        method: 'GET',
        headers: {
          'Origin': 'https://any-domain.com',
        },
      });

      const response = await getEmbedConfigHandler(request, {
        params: { chatbotId: wildcardChatbot.chatbotId }
      });
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
    });
  });

  describe('Chatbot Validation', () => {
    test('should reject requests for non-existent chatbots', async () => {
      const request = new NextRequest('http://localhost:3000/api/embed/config/cb_nonexistent', {
        method: 'GET',
        headers: {
          'Origin': 'https://example.com',
        },
      });

      const response = await getEmbedConfigHandler(request, {
        params: { chatbotId: 'cb_nonexistent' }
      });
      const responseData = await response.json();

      expect(response.status).toBe(404);
      expect(responseData.error).toContain('Chatbot not found');
    });

    test('should reject requests for inactive chatbots', async () => {
      // Deactivate chatbot
      await Chatbot.findByIdAndUpdate(testChatbot._id, { isActive: false });

      const request = new NextRequest(`http://localhost:3000/api/embed/config/${testChatbot.chatbotId}`, {
        method: 'GET',
        headers: {
          'Origin': 'https://example.com',
        },
      });

      const response = await getEmbedConfigHandler(request, {
        params: { chatbotId: testChatbot.chatbotId }
      });
      const responseData = await response.json();

      expect(response.status).toBe(404);
      expect(responseData.error).toContain('Chatbot not found');
    });
  });

  describe('Embed Configuration Security', () => {
    test('should return only public configuration data', async () => {
      const request = new NextRequest(`http://localhost:3000/api/embed/config/${testChatbot.chatbotId}`, {
        method: 'GET',
        headers: {
          'Origin': 'https://example.com',
        },
      });

      const response = await getEmbedConfigHandler(request, {
        params: { chatbotId: testChatbot.chatbotId }
      });
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.config).toEqual({
        chatbotId: testChatbot.chatbotId,
        botName: testChatbot.branding.botName,
        branding: {
          color: testChatbot.branding.color,
          avatarUrl: testChatbot.branding.avatarUrl,
        },
      });

      // Ensure sensitive data is not exposed
      expect(responseData.config.embedKey).toBeUndefined();
      expect(responseData.config.ownerId).toBeUndefined();
      expect(responseData.config.originWhitelist).toBeUndefined();
    });

    test('should include security headers in response', async () => {
      const request = new NextRequest(`http://localhost:3000/api/embed/config/${testChatbot.chatbotId}`, {
        method: 'GET',
        headers: {
          'Origin': 'https://example.com',
        },
      });

      const response = await getEmbedConfigHandler(request, {
        params: { chatbotId: testChatbot.chatbotId }
      });

      // Check for security headers (these would be added by addEmbedSecurityHeaders)
      expect(response.headers.get('X-Frame-Options')).toBeTruthy();
      expect(response.headers.get('X-Content-Type-Options')).toBeTruthy();
    });
  });

  describe('Embed Script Security', () => {
    test('should generate secure embed script', async () => {
      const request = new NextRequest(`http://localhost:3000/api/embed/script/${testChatbot.chatbotId}`, {
        method: 'GET',
        headers: {
          'Origin': 'https://example.com',
        },
      });

      const response = await getEmbedScriptHandler(request, {
        params: { chatbotId: testChatbot.chatbotId }
      });

      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('application/javascript');

      const scriptContent = await response.text();
      expect(scriptContent).toContain(testChatbot.chatbotId);
      expect(scriptContent).toContain('ChatWidget');
      
      // Ensure script doesn't contain sensitive information
      expect(scriptContent).not.toContain(testChatbot.embedKey);
      expect(scriptContent).not.toContain('ownerId');
    });

    test('should validate origin for script requests', async () => {
      const request = new NextRequest(`http://localhost:3000/api/embed/script/${testChatbot.chatbotId}`, {
        method: 'GET',
        headers: {
          'Origin': 'https://unauthorized.com',
        },
      });

      const response = await getEmbedScriptHandler(request, {
        params: { chatbotId: testChatbot.chatbotId }
      });

      expect(response.status).toBe(403);
    });
  });

  describe('Embed Key Management', () => {
    test('should rotate embed key with proper authentication', async () => {
      const originalEmbedKey = testChatbot.embedKey;

      const request = new NextRequest(`http://localhost:3000/api/embed/rotate-key/${testChatbot.chatbotId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
      });

      const response = await rotateEmbedKeyHandler(request, {
        params: { chatbotId: testChatbot.chatbotId }
      });
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
      expect(responseData.message).toContain('rotated');

      // Verify key was actually changed in database
      const updatedChatbot = await Chatbot.findById(testChatbot._id);
      expect(updatedChatbot?.embedKey).not.toBe(originalEmbedKey);
      expect(updatedChatbot?.embedKeyRotatedAt).toBeInstanceOf(Date);
    });

    test('should validate ownership when rotating embed key', async () => {
      // Create another user
      const otherUser = new User({
        firebaseUid: 'other-firebase-uid',
        email: 'other@example.com',
        name: 'Other User',
        plan: 'free',
      });
      await otherUser.save();

      const otherChatbot = new Chatbot({
        ownerId: otherUser._id,
        chatbotId: 'cb_other123',
        name: 'Other Chatbot',
        originWhitelist: ['https://other.com'],
        branding: {
          color: '#EF4444',
          avatarUrl: '/default-avatar.png',
          botName: 'OtherBot',
        },
        settings: {
          fallbackThreshold: 0.7,
          tone: 'formal',
        },
        embedKey: 'other-embed-key',
        embedKeyRotatedAt: new Date(),
        isActive: true,
      });
      await otherChatbot.save();

      const request = new NextRequest(`http://localhost:3000/api/embed/rotate-key/${otherChatbot.chatbotId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
      });

      const response = await rotateEmbedKeyHandler(request, {
        params: { chatbotId: otherChatbot.chatbotId }
      });
      const responseData = await response.json();

      expect(response.status).toBe(404);
      expect(responseData.error).toContain('not found or access denied');
    });
  });

  describe('Embed Settings Security', () => {
    test('should update embed settings with proper validation', async () => {
      const request = new NextRequest(`http://localhost:3000/api/embed/settings/${testChatbot.chatbotId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
        body: JSON.stringify({
          originWhitelist: ['https://example.com', 'https://newdomain.com'],
          branding: {
            color: '#10B981',
            botName: 'UpdatedBot',
          },
        }),
      });

      const response = await updateEmbedSettingsHandler(request, {
        params: { chatbotId: testChatbot.chatbotId }
      });
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);

      // Verify settings were updated in database
      const updatedChatbot = await Chatbot.findById(testChatbot._id);
      expect(updatedChatbot?.originWhitelist).toEqual(['https://example.com', 'https://newdomain.com']);
      expect(updatedChatbot?.branding.color).toBe('#10B981');
      expect(updatedChatbot?.branding.botName).toBe('UpdatedBot');
    });

    test('should validate origin format when updating settings', async () => {
      const request = new NextRequest(`http://localhost:3000/api/embed/settings/${testChatbot.chatbotId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
        body: JSON.stringify({
          originWhitelist: ['invalid-url', 'https://valid.com'],
        }),
      });

      const response = await updateEmbedSettingsHandler(request, {
        params: { chatbotId: testChatbot.chatbotId }
      });
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Invalid origin format');
    });

    test('should validate color format when updating branding', async () => {
      const request = new NextRequest(`http://localhost:3000/api/embed/settings/${testChatbot.chatbotId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
        body: JSON.stringify({
          branding: {
            color: 'invalid-color',
          },
        }),
      });

      const response = await updateEmbedSettingsHandler(request, {
        params: { chatbotId: testChatbot.chatbotId }
      });
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Invalid hex color format');
    });
  });

  describe('Rate Limiting for Embed Endpoints', () => {
    test('should handle rate limit exceeded for embed config', async () => {
      (checkEmbedRateLimit as jest.Mock).mockResolvedValue({
        allowed: false,
        remaining: 0,
        resetTime: Date.now() + 60000,
      });

      const request = new NextRequest(`http://localhost:3000/api/embed/config/${testChatbot.chatbotId}`, {
        method: 'GET',
        headers: {
          'Origin': 'https://example.com',
        },
      });

      const response = await getEmbedConfigHandler(request, {
        params: { chatbotId: testChatbot.chatbotId }
      });
      const responseData = await response.json();

      expect(response.status).toBe(429);
      expect(responseData.error).toContain('rate limit');
    });
  });

  describe('Cross-Origin Resource Sharing (CORS)', () => {
    test('should handle preflight OPTIONS requests', async () => {
      const request = new NextRequest(`http://localhost:3000/api/embed/config/${testChatbot.chatbotId}`, {
        method: 'OPTIONS',
        headers: {
          'Origin': 'https://example.com',
          'Access-Control-Request-Method': 'GET',
          'Access-Control-Request-Headers': 'Content-Type',
        },
      });

      const response = await getEmbedConfigHandler(request, {
        params: { chatbotId: testChatbot.chatbotId }
      });

      expect(response.status).toBe(200);
      expect(response.headers.get('Access-Control-Allow-Origin')).toBeTruthy();
      expect(response.headers.get('Access-Control-Allow-Methods')).toBeTruthy();
    });

    test('should set appropriate CORS headers for allowed origins', async () => {
      const request = new NextRequest(`http://localhost:3000/api/embed/config/${testChatbot.chatbotId}`, {
        method: 'GET',
        headers: {
          'Origin': 'https://example.com',
        },
      });

      const response = await getEmbedConfigHandler(request, {
        params: { chatbotId: testChatbot.chatbotId }
      });

      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('https://example.com');
      expect(response.headers.get('Access-Control-Allow-Credentials')).toBe('false');
    });
  });
});