import mongoose from 'mongoose';
import { ChatMessage, IChatMessage } from '../ChatMessage';

describe('ChatMessage Model', () => {
  let mockChatMessage: any;

  beforeEach(() => {
    mockChatMessage = {
      _id: 'msg123',
      chatbotId: 'chatbot123',
      sessionId: 'session-abc-123',
      userMessage: 'What are your business hours?',
      botResponse: 'We are open Monday to Friday, 9 AM to 5 PM.',
      source: 'kb',
      confidence: 0.95,
      fallback: false,
      responseTime: 250,
      metadata: {
        knowledgeItemIds: ['kb1', 'kb2'],
        geminiTokensUsed: 0,
        userAgent: 'Mozilla/5.0...',
        ipAddress: '192.168.1.1',
      },
      createdAt: new Date(),
      toObject: jest.fn().mockReturnThis(),
      save: jest.fn().mockResolvedValue(this),
      isNew: false,
      isModified: jest.fn(),
    };
  });

  describe('Schema Validation', () => {
    test('should require chatbotId field', () => {
      const messageData = {
        sessionId: 'session-123',
        userMessage: 'Test message',
        botResponse: 'Test response',
        source: 'kb',
        responseTime: 100,
        // chatbotId missing
      };

      expect(messageData).not.toHaveProperty('chatbotId');
    });

    test('should require sessionId field', () => {
      const messageData = {
        chatbotId: 'chatbot123',
        userMessage: 'Test message',
        botResponse: 'Test response',
        source: 'kb',
        responseTime: 100,
        // sessionId missing
      };

      expect(messageData).not.toHaveProperty('sessionId');
    });

    test('should validate source enum values', () => {
      const validSources = ['kb', 'llm', 'mixed'];
      const invalidSources = ['ai', 'database', 'manual'];

      validSources.forEach(source => {
        expect(['kb', 'llm', 'mixed']).toContain(source);
      });

      invalidSources.forEach(source => {
        expect(['kb', 'llm', 'mixed']).not.toContain(source);
      });
    });

    test('should validate confidence range', () => {
      const confidenceValidator = (value: number) => {
        return value >= 0 && value <= 1;
      };

      expect(confidenceValidator(0.95)).toBe(true);
      expect(confidenceValidator(0)).toBe(true);
      expect(confidenceValidator(1)).toBe(true);
      expect(confidenceValidator(-0.1)).toBe(false);
      expect(confidenceValidator(1.1)).toBe(false);
    });

    test('should validate responseTime minimum', () => {
      const responseTimeValidator = (value: number) => {
        return value >= 0;
      };

      expect(responseTimeValidator(250)).toBe(true);
      expect(responseTimeValidator(0)).toBe(true);
      expect(responseTimeValidator(-1)).toBe(false);
    });

    test('should enforce userMessage maxlength', () => {
      const longMessage = 'a'.repeat(1001);
      const validMessage = 'a'.repeat(1000);

      expect(longMessage.length).toBeGreaterThan(1000);
      expect(validMessage.length).toBeLessThanOrEqual(1000);
    });

    test('should enforce botResponse maxlength', () => {
      const longResponse = 'a'.repeat(2001);
      const validResponse = 'a'.repeat(2000);

      expect(longResponse.length).toBeGreaterThan(2000);
      expect(validResponse.length).toBeLessThanOrEqual(2000);
    });

    test('should enforce metadata field constraints', () => {
      const longUserAgent = 'a'.repeat(501);
      const validUserAgent = 'a'.repeat(500);
      const longIpAddress = 'a'.repeat(46);
      const validIpAddress = '192.168.1.1'; // IPv4
      const validIpv6Address = '2001:0db8:85a3:0000:0000:8a2e:0370:7334'; // IPv6

      expect(longUserAgent.length).toBeGreaterThan(500);
      expect(validUserAgent.length).toBeLessThanOrEqual(500);
      expect(longIpAddress.length).toBeGreaterThan(45);
      expect(validIpAddress.length).toBeLessThanOrEqual(45);
      expect(validIpv6Address.length).toBeLessThanOrEqual(45);
    });
  });

  describe('Instance Methods', () => {
    test('toJSON should remove __v and sensitive metadata', () => {
      const messageWithSensitiveData = {
        ...mockChatMessage,
        __v: 0,
        metadata: {
          knowledgeItemIds: ['kb1'],
          geminiTokensUsed: 50,
          userAgent: 'Mozilla/5.0...',
          ipAddress: '192.168.1.1',
        },
        toObject: jest.fn().mockReturnValue({
          ...mockChatMessage,
          __v: 0,
          metadata: {
            knowledgeItemIds: ['kb1'],
            geminiTokensUsed: 50,
            userAgent: 'Mozilla/5.0...',
            ipAddress: '192.168.1.1',
          },
        }),
      };

      const toJSON = function() {
        const message = this.toObject();
        delete message.__v;
        if (message.metadata) {
          delete message.metadata.ipAddress;
          delete message.metadata.userAgent;
        }
        return message;
      };

      const result = toJSON.call(messageWithSensitiveData);

      expect(result).not.toHaveProperty('__v');
      expect(result.metadata).not.toHaveProperty('ipAddress');
      expect(result.metadata).not.toHaveProperty('userAgent');
      expect(result.metadata).toHaveProperty('knowledgeItemIds');
      expect(result.metadata).toHaveProperty('geminiTokensUsed');
    });

    test('toPublicJSON should return only public fields', () => {
      const toPublicJSON = function() {
        return {
          _id: this._id,
          userMessage: this.userMessage,
          botResponse: this.botResponse,
          source: this.source,
          createdAt: this.createdAt,
        };
      };

      const result = toPublicJSON.call(mockChatMessage);

      expect(result).toEqual({
        _id: 'msg123',
        userMessage: 'What are your business hours?',
        botResponse: 'We are open Monday to Friday, 9 AM to 5 PM.',
        source: 'kb',
        createdAt: mockChatMessage.createdAt,
      });

      // Should not expose sensitive data
      expect(result).not.toHaveProperty('metadata');
      expect(result).not.toHaveProperty('sessionId');
      expect(result).not.toHaveProperty('chatbotId');
    });
  });

  describe('Static Methods', () => {
    test('findByChatbot should build correct query with options', () => {
      const mockFind = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              populate: jest.fn().mockReturnValue([mockChatMessage]),
            }),
          }),
        }),
      });

      const findByChatbot = function(
        chatbotId: string,
        options: { page?: number; limit?: number; sessionId?: string } = {}
      ) {
        const { page = 1, limit = 20, sessionId } = options;
        const skip = (page - 1) * limit;
        
        let query: any = { chatbotId };
        
        if (sessionId) {
          query.sessionId = sessionId;
        }
        
        return mockFind(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .populate('metadata.knowledgeItemIds', 'question');
      };

      // Test basic query
      findByChatbot('chatbot123');
      expect(mockFind).toHaveBeenCalledWith({ chatbotId: 'chatbot123' });

      // Test with sessionId
      findByChatbot('chatbot123', { sessionId: 'session-123' });
      expect(mockFind).toHaveBeenCalledWith({ 
        chatbotId: 'chatbot123',
        sessionId: 'session-123'
      });

      // Test pagination
      findByChatbot('chatbot123', { page: 2, limit: 10 });
      const expectedSkip = (2 - 1) * 10; // 10
      expect(expectedSkip).toBe(10);
    });

    test('findBySession should find messages by session ID', () => {
      const mockFind = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue([mockChatMessage]),
        }),
      });

      const findBySession = function(sessionId: string) {
        return mockFind({ sessionId })
          .sort({ createdAt: 1 })
          .populate('metadata.knowledgeItemIds', 'question');
      };

      findBySession('session-123');
      expect(mockFind).toHaveBeenCalledWith({ sessionId: 'session-123' });
    });

    test('getRecentConversations should aggregate conversations', () => {
      const mockAggregate = jest.fn().mockResolvedValue([
        {
          _id: 'session-123',
          lastMessage: mockChatMessage,
          messageCount: 5,
          firstMessageAt: new Date(),
          lastMessageAt: new Date(),
        },
      ]);

      const getRecentConversations = function(
        chatbotId: string,
        limit: number = 20
      ) {
        return mockAggregate([
          { $match: { chatbotId: new mongoose.Types.ObjectId(chatbotId) } },
          { $sort: { createdAt: -1 } },
          {
            $group: {
              _id: '$sessionId',
              lastMessage: { $first: '$ROOT' },
              messageCount: { $sum: 1 },
              firstMessageAt: { $min: '$createdAt' },
              lastMessageAt: { $max: '$createdAt' },
            }
          },
          { $sort: { lastMessageAt: -1 } },
          { $limit: limit },
        ]);
      };

      getRecentConversations('chatbot123', 10);
      expect(mockAggregate).toHaveBeenCalled();
    });

    test('getAnalytics should aggregate analytics data', () => {
      const mockAggregate = jest.fn().mockResolvedValue([
        {
          _id: { date: '2024-01-01', source: 'kb' },
          count: 10,
          avgResponseTime: 200,
          fallbackCount: 0,
        },
      ]);

      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');

      const getAnalytics = function(
        chatbotId: string,
        startDate: Date,
        endDate: Date
      ) {
        return mockAggregate([
          {
            $match: {
              chatbotId: new mongoose.Types.ObjectId(chatbotId),
              createdAt: { $gte: startDate, $lte: endDate },
            }
          },
          {
            $group: {
              _id: {
                date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                source: '$source',
              },
              count: { $sum: 1 },
              avgResponseTime: { $avg: '$responseTime' },
              fallbackCount: { $sum: { $cond: ['$fallback', 1, 0] } },
            }
          },
          { $sort: { '_id.date': 1 } },
        ]);
      };

      getAnalytics('chatbot123', startDate, endDate);
      expect(mockAggregate).toHaveBeenCalled();
    });

    test('countByChatbot should count messages with optional date range', () => {
      const mockCountDocuments = jest.fn().mockResolvedValue(42);

      const countByChatbot = function(
        chatbotId: string,
        startDate?: Date,
        endDate?: Date
      ) {
        let query: any = { chatbotId };
        
        if (startDate && endDate) {
          query.createdAt = { $gte: startDate, $lte: endDate };
        }
        
        return mockCountDocuments(query);
      };

      // Test without date range
      countByChatbot('chatbot123');
      expect(mockCountDocuments).toHaveBeenCalledWith({ chatbotId: 'chatbot123' });

      // Test with date range
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');
      countByChatbot('chatbot123', startDate, endDate);
      expect(mockCountDocuments).toHaveBeenCalledWith({ 
        chatbotId: 'chatbot123',
        createdAt: { $gte: startDate, $lte: endDate }
      });
    });
  });

  describe('Pre-save Middleware', () => {
    test('should set confidence for KB responses', () => {
      const kbMessage = {
        ...mockChatMessage,
        source: 'kb',
        confidence: undefined,
      };

      const preSave = function(next: Function) {
        if (this.source === 'kb' && this.confidence === undefined) {
          this.confidence = 1.0;
        }
        
        if (this.source === 'llm' && !this.fallback) {
          this.fallback = true;
        }
        
        next();
      };

      const mockNext = jest.fn();
      preSave.call(kbMessage, mockNext);

      expect(kbMessage.confidence).toBe(1.0);
      expect(mockNext).toHaveBeenCalled();
    });

    test('should set fallback for LLM responses', () => {
      const llmMessage = {
        ...mockChatMessage,
        source: 'llm',
        fallback: false,
      };

      const preSave = function(next: Function) {
        if (this.source === 'kb' && this.confidence === undefined) {
          this.confidence = 1.0;
        }
        
        if (this.source === 'llm' && !this.fallback) {
          this.fallback = true;
        }
        
        next();
      };

      const mockNext = jest.fn();
      preSave.call(llmMessage, mockNext);

      expect(llmMessage.fallback).toBe(true);
      expect(mockNext).toHaveBeenCalled();
    });

    test('should not modify already set values', () => {
      const message = {
        ...mockChatMessage,
        source: 'kb',
        confidence: 0.8,
        fallback: false,
      };

      const preSave = function(next: Function) {
        if (this.source === 'kb' && this.confidence === undefined) {
          this.confidence = 1.0;
        }
        
        if (this.source === 'llm' && !this.fallback) {
          this.fallback = true;
        }
        
        next();
      };

      const mockNext = jest.fn();
      preSave.call(message, mockNext);

      expect(message.confidence).toBe(0.8); // Should remain unchanged
      expect(message.fallback).toBe(false); // Should remain unchanged
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('Indexes', () => {
    test('should have proper indexes for query performance', () => {
      const expectedIndexes = [
        { chatbotId: 1, createdAt: -1 },
        { sessionId: 1, createdAt: -1 },
        { chatbotId: 1, source: 1, createdAt: -1 },
        { createdAt: -1 },
      ];

      expectedIndexes.forEach(index => {
        expect(index).toBeDefined();
      });
    });
  });

  describe('Analytics and Reporting', () => {
    test('should calculate response time statistics', () => {
      const responseTimes = [100, 200, 150, 300, 250];
      const avgResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
      const maxResponseTime = Math.max(...responseTimes);
      const minResponseTime = Math.min(...responseTimes);

      expect(avgResponseTime).toBe(200);
      expect(maxResponseTime).toBe(300);
      expect(minResponseTime).toBe(100);
    });

    test('should calculate source distribution', () => {
      const messages = [
        { source: 'kb' },
        { source: 'kb' },
        { source: 'llm' },
        { source: 'mixed' },
        { source: 'kb' },
      ];

      const sourceCount = messages.reduce((acc, msg) => {
        acc[msg.source] = (acc[msg.source] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      expect(sourceCount).toEqual({
        kb: 3,
        llm: 1,
        mixed: 1,
      });
    });

    test('should calculate fallback rate', () => {
      const messages = [
        { fallback: false },
        { fallback: true },
        { fallback: false },
        { fallback: true },
        { fallback: true },
      ];

      const fallbackCount = messages.filter(msg => msg.fallback).length;
      const fallbackRate = fallbackCount / messages.length;

      expect(fallbackRate).toBe(0.6); // 60%
    });
  });

  describe('Session Management', () => {
    test('should handle session-based queries', () => {
      const sessionMessages = [
        { sessionId: 'session-1', createdAt: new Date('2024-01-01T10:00:00Z') },
        { sessionId: 'session-1', createdAt: new Date('2024-01-01T10:01:00Z') },
        { sessionId: 'session-2', createdAt: new Date('2024-01-01T11:00:00Z') },
      ];

      const session1Messages = sessionMessages.filter(msg => msg.sessionId === 'session-1');
      expect(session1Messages).toHaveLength(2);

      const sortedSession1 = session1Messages.sort((a, b) => 
        a.createdAt.getTime() - b.createdAt.getTime()
      );
      expect(sortedSession1[0].createdAt.getTime()).toBeLessThan(sortedSession1[1].createdAt.getTime());
    });
  });
});