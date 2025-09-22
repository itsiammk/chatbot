import { NextResponse } from 'next/server';
import { POST as createChatbotHandler } from '../chatbot/route';

// Mock dependencies
jest.mock('../../../lib/auth-middleware');
jest.mock('../../../lib/models/Chatbot');
jest.mock('../../../lib/database');
jest.mock('../../../lib/utils');
jest.mock('../../../lib/services/usage-tracker');

import { getAuthenticatedUser } from '../../../lib/auth-middleware';
import { Chatbot } from '../../../lib/models/Chatbot';
import { connectToDatabase } from '../../../lib/database';
import { UsageTracker } from '../../../lib/services/usage-tracker';

describe('/api/chatbot', () => {
  let mockRequest: any;
  let mockUser: any;

  beforeEach(() => {
    jest.clearAllMocks();

    mockUser = {
      _id: 'user-id-123',
      email: 'test@example.com',
      plan: 'free',
    };

    mockRequest = {
      json: jest.fn().mockResolvedValue({
        name: 'Test Chatbot',
        description: 'A test chatbot for unit testing',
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
    };

    // Setup default mocks
    (getAuthenticatedUser as jest.Mock).mockReturnValue(mockUser);
    (connectToDatabase as jest.Mock).mockResolvedValue(undefined);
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
        description: 'A test chatbot for unit testing',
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
        isActive: true,
      }),
    };

    (Chatbot as any).mockImplementation(() => mockChatbotInstance);
  });

  describe('POST /api/chatbot', () => {
    test('should create chatbot with valid data', async () => {
      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(201);
      expect(responseData.success).toBe(true);
      expect(responseData.chatbot).toMatchObject({
        chatbotId: 'cb_test123',
        name: 'Test Chatbot',
        description: 'A test chatbot for unit testing',
        branding: {
          color: '#3B82F6',
          botName: 'TestBot',
        },
      });

      expect(connectToDatabase).toHaveBeenCalled();
      expect(UsageTracker.canCreateChatbot).toHaveBeenCalledWith('user-id-123');
    });

    test('should validate required name field', async () => {
      mockRequest.json.mockResolvedValue({
        // name missing
        originWhitelist: ['https://example.com'],
      });

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Name is required');
    });

    test('should validate name is non-empty string', async () => {
      mockRequest.json.mockResolvedValue({
        name: '   ', // empty after trim
        originWhitelist: ['https://example.com'],
      });

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Name is required and must be a non-empty string');
    });

    test('should validate name type', async () => {
      mockRequest.json.mockResolvedValue({
        name: 123, // not a string
        originWhitelist: ['https://example.com'],
      });

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Name is required and must be a non-empty string');
    });

    test('should validate name length', async () => {
      const longName = 'a'.repeat(101);
      mockRequest.json.mockResolvedValue({
        name: longName,
        originWhitelist: ['https://example.com'],
      });

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Name must be 100 characters or less');
    });

    test('should validate description type', async () => {
      mockRequest.json.mockResolvedValue({
        name: 'Test Chatbot',
        description: 123, // not a string
        originWhitelist: ['https://example.com'],
      });

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Description must be a string');
    });

    test('should validate description length', async () => {
      const longDescription = 'a'.repeat(501);
      mockRequest.json.mockResolvedValue({
        name: 'Test Chatbot',
        description: longDescription,
        originWhitelist: ['https://example.com'],
      });

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Description must be 500 characters or less');
    });

    test('should require origin whitelist', async () => {
      mockRequest.json.mockResolvedValue({
        name: 'Test Chatbot',
        // originWhitelist missing
      });

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Origin whitelist is required');
    });

    test('should validate origin whitelist is non-empty array', async () => {
      mockRequest.json.mockResolvedValue({
        name: 'Test Chatbot',
        originWhitelist: [], // empty array
      });

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Origin whitelist is required and must be a non-empty array');
    });

    test('should validate origin whitelist is array', async () => {
      mockRequest.json.mockResolvedValue({
        name: 'Test Chatbot',
        originWhitelist: 'https://example.com', // not an array
      });

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Origin whitelist is required and must be a non-empty array');
    });

    test('should validate origin format', async () => {
      mockRequest.json.mockResolvedValue({
        name: 'Test Chatbot',
        originWhitelist: ['invalid-url', 'https://valid.com'],
      });

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Invalid origin format: invalid-url');
    });

    test('should allow wildcard origin', async () => {
      mockRequest.json.mockResolvedValue({
        name: 'Test Chatbot',
        originWhitelist: ['*'],
      });

      const response = await createChatbotHandler(mockRequest);

      expect(response.status).toBe(201);
    });

    test('should validate origin strings', async () => {
      mockRequest.json.mockResolvedValue({
        name: 'Test Chatbot',
        originWhitelist: [123, 'https://valid.com'], // non-string in array
      });

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('All origins must be strings');
    });

    test('should validate branding color format', async () => {
      mockRequest.json.mockResolvedValue({
        name: 'Test Chatbot',
        originWhitelist: ['https://example.com'],
        branding: {
          color: 'invalid-color', // not hex format
        },
      });

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Invalid hex color format');
    });

    test('should validate branding botName', async () => {
      const longBotName = 'a'.repeat(51);
      mockRequest.json.mockResolvedValue({
        name: 'Test Chatbot',
        originWhitelist: ['https://example.com'],
        branding: {
          botName: longBotName,
        },
      });

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Bot name must be a string with 50 characters or less');
    });

    test('should validate fallback threshold range', async () => {
      mockRequest.json.mockResolvedValue({
        name: 'Test Chatbot',
        originWhitelist: ['https://example.com'],
        settings: {
          fallbackThreshold: 1.5, // out of range
        },
      });

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Fallback threshold must be a number between 0 and 1');
    });

    test('should validate tone enum', async () => {
      mockRequest.json.mockResolvedValue({
        name: 'Test Chatbot',
        originWhitelist: ['https://example.com'],
        settings: {
          tone: 'invalid-tone',
        },
      });

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Tone must be one of: formal, casual, playful');
    });

    test('should handle usage quota exceeded', async () => {
      (UsageTracker.canCreateChatbot as jest.Mock).mockResolvedValue({
        allowed: false,
        upgradeRequired: true,
        reason: 'Free plan allows only 1 chatbot',
        currentUsage: 1,
        limit: 1,
      });

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(403);
      expect(responseData.error).toBe('Free plan allows only 1 chatbot');
      expect(responseData.upgradeRequired).toBe(true);
      expect(responseData.currentUsage).toBe(1);
      expect(responseData.limit).toBe(1);
    });

    test('should handle database connection error', async () => {
      (connectToDatabase as jest.Mock).mockRejectedValue(new Error('Database connection failed'));

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(500);
      expect(responseData.error).toBe('Failed to create chatbot');
    });

    test('should handle chatbot save error', async () => {
      const mockChatbotInstance = {
        save: jest.fn().mockRejectedValue(new Error('Save failed')),
      };
      (Chatbot as any).mockImplementation(() => mockChatbotInstance);

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(500);
      expect(responseData.error).toBe('Failed to create chatbot');
    });

    test('should handle plan validation error from pre-save middleware', async () => {
      const mockChatbotInstance = {
        save: jest.fn().mockRejectedValue(new Error('Free plan allows only 1 chatbot')),
      };
      (Chatbot as any).mockImplementation(() => mockChatbotInstance);

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(403);
      expect(responseData.error).toBe('Free plan allows only 1 chatbot. Please upgrade to create more.');
    });

    test('should handle user not found error', async () => {
      const mockChatbotInstance = {
        save: jest.fn().mockRejectedValue(new Error('User not found')),
      };
      (Chatbot as any).mockImplementation(() => mockChatbotInstance);

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(404);
      expect(responseData.error).toBe('User not found');
    });

    test('should handle mongoose validation error', async () => {
      const validationError = new Error('Validation failed');
      validationError.name = 'ValidationError';
      
      const mockChatbotInstance = {
        save: jest.fn().mockRejectedValue(validationError),
      };
      (Chatbot as any).mockImplementation(() => mockChatbotInstance);

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toBe('Validation failed');
    });

    test('should use default values for optional fields', async () => {
      mockRequest.json.mockResolvedValue({
        name: 'Minimal Chatbot',
        originWhitelist: ['https://example.com'],
        // No branding or settings provided
      });

      const response = await createChatbotHandler(mockRequest);

      expect(response.status).toBe(201);
      
      // Verify Chatbot constructor was called with defaults
      expect(Chatbot).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Minimal Chatbot',
          description: '',
          branding: {
            color: '#3B82F6',
            avatarUrl: '/default-avatar.png',
            botName: 'Assistant',
          },
          settings: {
            fallbackThreshold: 0.7,
            tone: 'casual',
          },
        })
      );
    });

    test('should trim whitespace from string fields', async () => {
      mockRequest.json.mockResolvedValue({
        name: '  Test Chatbot  ',
        description: '  A test description  ',
        originWhitelist: ['https://example.com'],
        branding: {
          botName: '  TestBot  ',
        },
      });

      const response = await createChatbotHandler(mockRequest);

      expect(response.status).toBe(201);
      
      // Verify trimming occurred
      expect(Chatbot).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Test Chatbot',
          description: 'A test description',
          branding: expect.objectContaining({
            botName: 'TestBot',
          }),
        })
      );
    });

    test('should handle JSON parsing error', async () => {
      mockRequest.json.mockRejectedValue(new Error('Invalid JSON'));

      const response = await createChatbotHandler(mockRequest);
      const responseData = await response.json();

      expect(response.status).toBe(500);
      expect(responseData.error).toBe('Failed to create chatbot');
    });

    test('should validate hex color formats', async () => {
      const validColors = ['#3B82F6', '#fff', '#000000'];
      const invalidColors = ['3B82F6', '#gg0000', 'blue', '#12345'];

      // Test valid colors
      for (const color of validColors) {
        mockRequest.json.mockResolvedValue({
          name: 'Test Chatbot',
          originWhitelist: ['https://example.com'],
          branding: { color },
        });

        const response = await createChatbotHandler(mockRequest);
        expect(response.status).toBe(201);
      }

      // Test invalid colors
      for (const color of invalidColors) {
        mockRequest.json.mockResolvedValue({
          name: 'Test Chatbot',
          originWhitelist: ['https://example.com'],
          branding: { color },
        });

        const response = await createChatbotHandler(mockRequest);
        expect(response.status).toBe(400);
      }
    });

    test('should validate fallback threshold edge cases', async () => {
      const validThresholds = [0, 0.5, 1];
      const invalidThresholds = [-0.1, 1.1, 'not-a-number'];

      // Test valid thresholds
      for (const threshold of validThresholds) {
        mockRequest.json.mockResolvedValue({
          name: 'Test Chatbot',
          originWhitelist: ['https://example.com'],
          settings: { fallbackThreshold: threshold },
        });

        const response = await createChatbotHandler(mockRequest);
        expect(response.status).toBe(201);
      }

      // Test invalid thresholds
      for (const threshold of invalidThresholds) {
        mockRequest.json.mockResolvedValue({
          name: 'Test Chatbot',
          originWhitelist: ['https://example.com'],
          settings: { fallbackThreshold: threshold },
        });

        const response = await createChatbotHandler(mockRequest);
        expect(response.status).toBe(400);
      }
    });
  });
});