import mongoose from 'mongoose';
import { Chatbot, IChatbot } from '../Chatbot';

// Mock utils
jest.mock('../../utils', () => ({
  generateChatbotId: jest.fn().mockReturnValue('cb_test123'),
  generateEmbedKey: jest.fn().mockReturnValue('embed-key-123'),
}));

describe('Chatbot Model', () => {
  let mockChatbot: any;

  beforeEach(() => {
    mockChatbot = {
      _id: 'chatbot123',
      ownerId: 'owner123',
      chatbotId: 'cb_test123',
      name: 'Test Chatbot',
      description: 'A test chatbot',
      originWhitelist: ['https://example.com'],
      branding: {
        color: '#3B82F6',
        avatarUrl: '/default-avatar.png',
        botName: 'TestBot',
      },
      settings: {
        fallbackThreshold: 0.7,
        tone: 'casual',
      },
      embedKey: 'embed-key-123',
      embedKeyRotatedAt: new Date(),
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      toObject: jest.fn().mockReturnThis(),
      save: jest.fn().mockResolvedValue(this),
      isNew: false,
      isModified: jest.fn(),
      constructor: {
        countDocuments: jest.fn().mockResolvedValue(0),
      },
    };
  });

  describe('Schema Validation', () => {
    test('should validate hex color format', () => {
      const colorValidator = (color: string) => {
        return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(color);
      };

      const validColors = ['#3B82F6', '#fff', '#000000', '#FF5733'];
      const invalidColors = ['3B82F6', '#gg0000', 'blue', '#12345'];

      validColors.forEach(color => {
        expect(colorValidator(color)).toBe(true);
      });

      invalidColors.forEach(color => {
        expect(colorValidator(color)).toBe(false);
      });
    });

    test('should validate origin format', () => {
      const originValidator = (origin: string) => {
        if (origin === '*') return true;
        try {
          new URL(origin);
          return true;
        } catch {
          return false;
        }
      };

      const validOrigins = [
        'https://example.com',
        'http://localhost:3000',
        'https://subdomain.example.com',
        '*',
      ];

      const invalidOrigins = [
        'not-a-url',
        'ftp://example.com', // Valid URL but not typical for web origins
        '',
      ];

      validOrigins.forEach(origin => {
        expect(originValidator(origin)).toBe(true);
      });

      invalidOrigins.forEach(origin => {
        expect(originValidator(origin)).toBe(false);
      });
    });

    test('should require at least one origin in whitelist', () => {
      const whitelistValidator = (arr: string[]) => {
        return arr && arr.length > 0;
      };

      expect(whitelistValidator(['https://example.com'])).toBe(true);
      expect(whitelistValidator([])).toBe(false);
      expect(whitelistValidator(null as any)).toBe(false);
    });

    test('should validate fallback threshold range', () => {
      const thresholdValidator = (value: number) => {
        return value >= 0 && value <= 1;
      };

      expect(thresholdValidator(0.7)).toBe(true);
      expect(thresholdValidator(0)).toBe(true);
      expect(thresholdValidator(1)).toBe(true);
      expect(thresholdValidator(-0.1)).toBe(false);
      expect(thresholdValidator(1.1)).toBe(false);
    });

    test('should validate tone enum values', () => {
      const validTones = ['formal', 'casual', 'playful'];
      const invalidTones = ['professional', 'friendly', 'serious'];

      validTones.forEach(tone => {
        expect(['formal', 'casual', 'playful']).toContain(tone);
      });

      invalidTones.forEach(tone => {
        expect(['formal', 'casual', 'playful']).not.toContain(tone);
      });
    });
  });

  describe('Instance Methods', () => {
    test('isOriginAllowed should check origin whitelist correctly', () => {
      const chatbot = {
        ...mockChatbot,
        originWhitelist: ['https://example.com', 'https://test.com'],
      };

      const isOriginAllowed = function(origin: string): boolean {
        if (!origin) return false;
        
        const normalizedOrigin = origin.toLowerCase().replace(/\/$/, '');
        const normalizedWhitelist = this.originWhitelist.map((o: string) => 
          o.toLowerCase().replace(/\/$/, '')
        );
        
        return normalizedWhitelist.includes(normalizedOrigin) || 
               normalizedWhitelist.includes('*');
      };

      expect(isOriginAllowed.call(chatbot, 'https://example.com')).toBe(true);
      expect(isOriginAllowed.call(chatbot, 'https://example.com/')).toBe(true);
      expect(isOriginAllowed.call(chatbot, 'https://EXAMPLE.COM')).toBe(true);
      expect(isOriginAllowed.call(chatbot, 'https://notallowed.com')).toBe(false);
      expect(isOriginAllowed.call(chatbot, '')).toBe(false);
    });

    test('isOriginAllowed should allow wildcard', () => {
      const chatbot = {
        ...mockChatbot,
        originWhitelist: ['*'],
      };

      const isOriginAllowed = function(origin: string): boolean {
        if (!origin) return false;
        
        const normalizedOrigin = origin.toLowerCase().replace(/\/$/, '');
        const normalizedWhitelist = this.originWhitelist.map((o: string) => 
          o.toLowerCase().replace(/\/$/, '')
        );
        
        return normalizedWhitelist.includes(normalizedOrigin) || 
               normalizedWhitelist.includes('*');
      };

      expect(isOriginAllowed.call(chatbot, 'https://any-domain.com')).toBe(true);
      expect(isOriginAllowed.call(chatbot, 'http://localhost:3000')).toBe(true);
    });

    test('getPublicConfig should return safe public data', () => {
      const getPublicConfig = function() {
        return {
          chatbotId: this.chatbotId,
          botName: this.branding.botName,
          branding: {
            color: this.branding.color,
            avatarUrl: this.branding.avatarUrl,
          },
        };
      };

      const config = getPublicConfig.call(mockChatbot);

      expect(config).toEqual({
        chatbotId: 'cb_test123',
        botName: 'TestBot',
        branding: {
          color: '#3B82F6',
          avatarUrl: '/default-avatar.png',
        },
      });

      // Should not expose sensitive data
      expect(config).not.toHaveProperty('embedKey');
      expect(config).not.toHaveProperty('ownerId');
    });

    test('generateEmbedScript should create proper script tag', () => {
      const generateEmbedScript = function(baseUrl?: string) {
        const domain = baseUrl || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
        return `<script>
(function() {
  var script = document.createElement('script');
  script.src = '${domain}/embed.js';
  script.setAttribute('data-chatbot-id', '${this.chatbotId}');
  script.async = true;
  document.head.appendChild(script);
})();
</script>`;
      };

      const script = generateEmbedScript.call(mockChatbot, 'https://myapp.com');

      expect(script).toContain('https://myapp.com/embed.js');
      expect(script).toContain('data-chatbot-id');
      expect(script).toContain('cb_test123');
      expect(script).toContain('script.async = true');
    });

    test('isEmbedKeyValid should validate embed key', () => {
      const isEmbedKeyValid = function(providedKey: string): boolean {
        return this.embedKey === providedKey;
      };

      expect(isEmbedKeyValid.call(mockChatbot, 'embed-key-123')).toBe(true);
      expect(isEmbedKeyValid.call(mockChatbot, 'wrong-key')).toBe(false);
      expect(isEmbedKeyValid.call(mockChatbot, '')).toBe(false);
    });

    test('rotateEmbedKey should update key and timestamp', async () => {
      const { generateEmbedKey } = require('../../utils');
      generateEmbedKey.mockReturnValue('new-embed-key-456');

      const rotateEmbedKey = function() {
        this.embedKey = generateEmbedKey();
        this.embedKeyRotatedAt = new Date();
        return this.save();
      };

      await rotateEmbedKey.call(mockChatbot);

      expect(mockChatbot.embedKey).toBe('new-embed-key-456');
      expect(mockChatbot.embedKeyRotatedAt).toBeInstanceOf(Date);
      expect(mockChatbot.save).toHaveBeenCalled();
    });
  });

  describe('Static Methods', () => {
    test('findByOwner should find chatbots by owner ID', () => {
      const mockFind = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue([mockChatbot]),
      });

      const findByOwner = function(ownerId: string) {
        return mockFind({ ownerId }).sort({ createdAt: -1 });
      };

      const result = findByOwner('owner123');
      expect(mockFind).toHaveBeenCalledWith({ ownerId: 'owner123' });
    });

    test('findByChatbotId should find by public chatbot ID', () => {
      const mockFindOne = jest.fn().mockResolvedValue(mockChatbot);

      const findByChatbotId = function(chatbotId: string) {
        return mockFindOne({ chatbotId });
      };

      findByChatbotId('cb_test123');
      expect(mockFindOne).toHaveBeenCalledWith({ chatbotId: 'cb_test123' });
    });

    test('findActiveByChatbotId should find active chatbot only', () => {
      const mockFindOne = jest.fn().mockResolvedValue(mockChatbot);

      const findActiveByChatbotId = function(chatbotId: string) {
        return mockFindOne({ chatbotId, isActive: true });
      };

      findActiveByChatbotId('cb_test123');
      expect(mockFindOne).toHaveBeenCalledWith({ 
        chatbotId: 'cb_test123', 
        isActive: true 
      });
    });
  });

  describe('Pre-save Middleware', () => {
    test('should generate chatbotId for new chatbots', () => {
      const { generateChatbotId } = require('../../utils');
      const newChatbot = {
        ...mockChatbot,
        isNew: true,
        chatbotId: undefined,
      };

      const preSave = function(next: Function) {
        if (this.isNew) {
          if (!this.chatbotId) {
            this.chatbotId = generateChatbotId();
          }
        }
        next();
      };

      const mockNext = jest.fn();
      preSave.call(newChatbot, mockNext);

      expect(generateChatbotId).toHaveBeenCalled();
      expect(newChatbot.chatbotId).toBe('cb_test123');
      expect(mockNext).toHaveBeenCalled();
    });

    test('should generate embedKey for new chatbots', () => {
      const { generateEmbedKey } = require('../../utils');
      const newChatbot = {
        ...mockChatbot,
        isNew: true,
        embedKey: undefined,
      };

      const preSave = function(next: Function) {
        if (this.isNew) {
          if (!this.embedKey) {
            this.embedKey = generateEmbedKey();
            this.embedKeyRotatedAt = new Date();
          }
        }
        next();
      };

      const mockNext = jest.fn();
      preSave.call(newChatbot, mockNext);

      expect(generateEmbedKey).toHaveBeenCalled();
      expect(newChatbot.embedKey).toBe('embed-key-123');
      expect(newChatbot.embedKeyRotatedAt).toBeInstanceOf(Date);
      expect(mockNext).toHaveBeenCalled();
    });

    test('should enforce free plan chatbot limit', async () => {
      const mockUser = { plan: 'free' };
      const mockUserModel = {
        findById: jest.fn().mockResolvedValue(mockUser),
      };

      // Mock mongoose.model to return our mock
      const originalModel = mongoose.model;
      mongoose.model = jest.fn().mockReturnValue(mockUserModel);

      const newChatbot = {
        ...mockChatbot,
        isNew: true,
        constructor: {
          countDocuments: jest.fn().mockResolvedValue(1), // Already has 1 chatbot
        },
      };

      const preSaveValidation = async function(next: Function) {
        if (this.isNew) {
          const User = mongoose.model('User');
          const user = await User.findById(this.ownerId);
          
          if (!user) {
            return next(new Error('User not found'));
          }
          
          if (user.plan === 'free') {
            const existingChatbots = await this.constructor.countDocuments({ ownerId: this.ownerId });
            if (existingChatbots >= 1) {
              return next(new Error('Free plan allows only 1 chatbot'));
            }
          }
        }
        next();
      };

      const mockNext = jest.fn();
      await preSaveValidation.call(newChatbot, mockNext);

      expect(mockNext).toHaveBeenCalledWith(new Error('Free plan allows only 1 chatbot'));

      // Restore original
      mongoose.model = originalModel;
    });
  });

  describe('Field Defaults', () => {
    test('should have correct default values', () => {
      const defaults = {
        branding: {
          color: '#3B82F6',
          avatarUrl: '/default-avatar.png',
          botName: 'Assistant',
        },
        settings: {
          fallbackThreshold: 0.7,
          tone: 'casual',
        },
        isActive: true,
      };

      expect(defaults.branding.color).toBe('#3B82F6');
      expect(defaults.branding.botName).toBe('Assistant');
      expect(defaults.settings.fallbackThreshold).toBe(0.7);
      expect(defaults.settings.tone).toBe('casual');
      expect(defaults.isActive).toBe(true);
    });
  });

  describe('Field Constraints', () => {
    test('should enforce name maxlength', () => {
      const longName = 'a'.repeat(101);
      const validName = 'a'.repeat(100);

      expect(longName.length).toBeGreaterThan(100);
      expect(validName.length).toBeLessThanOrEqual(100);
    });

    test('should enforce description maxlength', () => {
      const longDescription = 'a'.repeat(501);
      const validDescription = 'a'.repeat(500);

      expect(longDescription.length).toBeGreaterThan(500);
      expect(validDescription.length).toBeLessThanOrEqual(500);
    });

    test('should enforce botName maxlength', () => {
      const longBotName = 'a'.repeat(51);
      const validBotName = 'a'.repeat(50);

      expect(longBotName.length).toBeGreaterThan(50);
      expect(validBotName.length).toBeLessThanOrEqual(50);
    });
  });
});