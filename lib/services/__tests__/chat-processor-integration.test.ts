import { ChatProcessor } from '../chat-processor';
import { QueryProcessor } from '../query-processor';
import { ConfidenceScorer } from '../confidence-scorer';
import { geminiService } from '../gemini-service';

// Mock dependencies
jest.mock('../../models/KnowledgeItem');
jest.mock('../../models/Chatbot');
jest.mock('../../models/ChatMessage');
jest.mock('../../database');
jest.mock('../query-processor');
jest.mock('../confidence-scorer');
jest.mock('../gemini-service');

import { KnowledgeItem } from '../../models/KnowledgeItem';
import { Chatbot } from '../../models/Chatbot';
import { ChatMessage } from '../../models/ChatMessage';
import { connectToDatabase } from '../../database';

describe('ChatProcessor Integration Tests', () => {
  let chatProcessor: ChatProcessor;
  let mockChatbot: any;
  let mockKnowledgeItems: any[];
  let mockQueryAnalysis: any;

  beforeEach(() => {
    jest.clearAllMocks();
    
    chatProcessor = ChatProcessor.getInstance();

    mockChatbot = {
      _id: 'chatbot-id-123',
      chatbotId: 'cb_test123',
      name: 'Test Company',
      isActive: true,
      settings: {
        fallbackThreshold: 0.7,
        tone: 'casual',
      },
      branding: {
        botName: 'TestBot',
      },
    };

    mockKnowledgeItems = [
      {
        _id: 'kb1',
        question: 'What are your business hours?',
        answer: 'We are open Monday to Friday, 9 AM to 5 PM.',
        searchableText: 'business hours monday friday 9am 5pm',
        score: 1.5,
      },
      {
        _id: 'kb2',
        question: 'How do I contact support?',
        answer: 'You can contact support at support@example.com or call 1-800-123-4567.',
        searchableText: 'contact support email phone',
        score: 1.2,
      },
    ];

    mockQueryAnalysis = {
      originalQuery: 'What are your hours?',
      processedQuery: 'hours',
      intent: 'question',
      complexity: 'simple',
      keywords: ['hours'],
    };

    // Setup default mocks
    (connectToDatabase as jest.Mock).mockResolvedValue(undefined);
    (Chatbot.findByChatbotId as jest.Mock).mockResolvedValue(mockChatbot);
    (QueryProcessor.analyzeQuery as jest.Mock).mockReturnValue(mockQueryAnalysis);
    (QueryProcessor.generateSearchVariations as jest.Mock).mockReturnValue(['hours', 'business hours']);
    
    // Mock KnowledgeItem.find to return a query-like object
    const mockFind = jest.fn().mockReturnValue({
      sort: jest.fn().mockReturnValue({
        limit: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue(mockKnowledgeItems),
        }),
      }),
    });
    (KnowledgeItem.find as jest.Mock).mockImplementation(mockFind);

    (ConfidenceScorer.calculateConfidence as jest.Mock).mockReturnValue({
      overall: 0.9,
      textMatch: 0.95,
      semanticMatch: 0.85,
    });

    (ConfidenceScorer.analyzeResultSet as jest.Mock).mockReturnValue({
      strategy: 'single',
      bestResult: {
        item: mockKnowledgeItems[0],
        confidence: 0.9,
      },
    });

    // Mock ChatMessage constructor and save
    const mockChatMessageInstance = {
      save: jest.fn().mockResolvedValue(undefined),
    };
    (ChatMessage as any).mockImplementation(() => mockChatMessageInstance);
  });

  describe('processChat', () => {
    test('should process chat with high-confidence KB match', async () => {
      const query = {
        message: 'What are your hours?',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
        allowGemini: true,
      };

      const response = await chatProcessor.processChat(query);

      expect(response).toMatchObject({
        reply: 'We are open Monday to Friday, 9 AM to 5 PM.',
        source: 'kb',
        confidence: 0.9,
        fallback: false,
        responseTime: expect.any(Number),
        metadata: {
          knowledgeItemIds: ['kb1'],
          strategy: 'single',
          processedQuery: 'hours',
        },
      });

      expect(connectToDatabase).toHaveBeenCalled();
      expect(Chatbot.findByChatbotId).toHaveBeenCalledWith('cb_test123');
      expect(QueryProcessor.analyzeQuery).toHaveBeenCalledWith('What are your hours?');
    });

    test('should handle multiple KB matches with combination strategy', async () => {
      (ConfidenceScorer.analyzeResultSet as jest.Mock).mockReturnValue({
        strategy: 'multiple',
        combinableResults: [
          { item: mockKnowledgeItems[0], confidence: 0.8 },
          { item: mockKnowledgeItems[1], confidence: 0.75 },
        ],
      });

      const query = {
        message: 'What are your hours and how do I contact you?',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
      };

      const response = await chatProcessor.processChat(query);

      expect(response).toMatchObject({
        source: 'kb',
        confidence: expect.any(Number),
        fallback: false,
        metadata: {
          strategy: 'multiple',
          knowledgeItemIds: ['kb1', 'kb2'],
        },
      });
    });

    test('should fallback to Gemini for low-confidence matches', async () => {
      (ConfidenceScorer.analyzeResultSet as jest.Mock).mockReturnValue({
        strategy: 'fallback',
      });

      (geminiService.generateResponse as jest.Mock).mockResolvedValue({
        reply: 'I can help you with that. Let me provide some general information.',
        source: 'llm',
        confidence: 0.7,
        fallback: true,
        metadata: {
          model: 'gemini-1.5-flash',
          contextItems: [],
        },
      });

      const query = {
        message: 'Tell me about quantum computing',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
        allowGemini: true,
      };

      const response = await chatProcessor.processChat(query);

      expect(response).toMatchObject({
        reply: 'I can help you with that. Let me provide some general information.',
        source: 'llm',
        confidence: 0.7,
        fallback: true,
        metadata: {
          strategy: 'fallback',
          queryIntent: 'question',
          queryComplexity: 'simple',
        },
      });

      expect(geminiService.generateResponse).toHaveBeenCalledWith({
        query: 'Tell me about quantum computing',
        chatbot: mockChatbot,
        context: {
          knowledgeItems: expect.any(Array),
          searchResults: expect.any(Array),
        },
      });
    });

    test('should handle Gemini quota exceeded', async () => {
      (ConfidenceScorer.analyzeResultSet as jest.Mock).mockReturnValue({
        strategy: 'fallback',
      });

      const query = {
        message: 'Tell me about your services',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
        allowGemini: false, // Gemini usage not allowed
      };

      const response = await chatProcessor.processChat(query);

      expect(response).toMatchObject({
        source: 'llm',
        confidence: 0.1,
        fallback: true,
        metadata: {
          error: 'gemini_quota_exceeded',
          fallbackType: 'static',
        },
      });

      expect(response.reply).toContain('monthly AI response limit');
      expect(geminiService.generateResponse).not.toHaveBeenCalled();
    });

    test('should handle Gemini API failure gracefully', async () => {
      (ConfidenceScorer.analyzeResultSet as jest.Mock).mockReturnValue({
        strategy: 'fallback',
      });

      (geminiService.generateResponse as jest.Mock).mockRejectedValue(new Error('API Error'));

      const query = {
        message: 'Tell me about your services',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
        allowGemini: true,
      };

      const response = await chatProcessor.processChat(query);

      expect(response).toMatchObject({
        source: 'llm',
        confidence: 0.1,
        fallback: true,
        metadata: {
          error: 'gemini_api_failed',
          fallbackType: 'static',
        },
      });

      expect(response.reply).toContain('knowledge base');
    });

    test('should handle inactive chatbot', async () => {
      mockChatbot.isActive = false;
      (Chatbot.findByChatbotId as jest.Mock).mockResolvedValue(mockChatbot);

      const query = {
        message: 'Hello',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
      };

      const response = await chatProcessor.processChat(query);

      expect(response).toMatchObject({
        reply: expect.stringContaining('trouble processing'),
        source: 'llm',
        fallback: true,
        confidence: 0,
      });
    });

    test('should handle non-existent chatbot', async () => {
      (Chatbot.findByChatbotId as jest.Mock).mockResolvedValue(null);

      const query = {
        message: 'Hello',
        chatbotId: 'cb_nonexistent',
        sessionId: 'session-123',
      };

      const response = await chatProcessor.processChat(query);

      expect(response).toMatchObject({
        reply: expect.stringContaining('trouble processing'),
        source: 'llm',
        fallback: true,
        confidence: 0,
      });
    });

    test('should save chat message to database', async () => {
      const query = {
        message: 'What are your hours?',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
        metadata: {
          userAgent: 'Mozilla/5.0 Test Browser',
          ipAddress: '192.168.1.1',
        },
      };

      await chatProcessor.processChat(query);

      expect(ChatMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          chatbotId: expect.any(Object), // mongoose ObjectId
          sessionId: 'session-123',
          userMessage: 'What are your hours?',
          botResponse: 'We are open Monday to Friday, 9 AM to 5 PM.',
          source: 'kb',
          confidence: 0.9,
          fallback: false,
          responseTime: expect.any(Number),
          metadata: {
            knowledgeItemIds: expect.any(Array),
            userAgent: 'Mozilla/5.0 Test Browser',
            ipAddress: '192.168.1.1',
          },
        })
      );
    });

    test('should handle database save error gracefully', async () => {
      const mockChatMessageInstance = {
        save: jest.fn().mockRejectedValue(new Error('Database save failed')),
      };
      (ChatMessage as any).mockImplementation(() => mockChatMessageInstance);

      const query = {
        message: 'What are your hours?',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
      };

      // Should not throw error even if save fails
      const response = await chatProcessor.processChat(query);

      expect(response).toMatchObject({
        reply: 'We are open Monday to Friday, 9 AM to 5 PM.',
        source: 'kb',
        fallback: false,
      });
    });

    test('should handle database connection error', async () => {
      (connectToDatabase as jest.Mock).mockRejectedValue(new Error('Database connection failed'));

      const query = {
        message: 'Hello',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
      };

      const response = await chatProcessor.processChat(query);

      expect(response).toMatchObject({
        reply: expect.stringContaining('trouble processing'),
        source: 'llm',
        fallback: true,
        confidence: 0,
      });
    });
  });

  describe('Knowledge Base Search', () => {
    test('should search with multiple query variations', async () => {
      (QueryProcessor.generateSearchVariations as jest.Mock).mockReturnValue([
        'business hours',
        'hours',
        'open time',
      ]);

      const query = {
        message: 'What are your business hours?',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
      };

      await chatProcessor.processChat(query);

      // Should call KnowledgeItem.find for each search variation
      expect(KnowledgeItem.find).toHaveBeenCalledTimes(3);
    });

    test('should handle empty search results', async () => {
      const mockFind = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          limit: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue([]), // No results
          }),
        }),
      });
      (KnowledgeItem.find as jest.Mock).mockImplementation(mockFind);

      (ConfidenceScorer.analyzeResultSet as jest.Mock).mockReturnValue({
        strategy: 'fallback',
      });

      (geminiService.generateResponse as jest.Mock).mockResolvedValue({
        reply: 'I don\'t have specific information about that.',
        source: 'llm',
        confidence: 0.3,
        fallback: true,
        metadata: {},
      });

      const query = {
        message: 'What is the meaning of life?',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
      };

      const response = await chatProcessor.processChat(query);

      expect(response.source).toBe('llm');
      expect(response.fallback).toBe(true);
    });

    test('should handle search error gracefully', async () => {
      const mockFind = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          limit: jest.fn().mockReturnValue({
            lean: jest.fn().mockRejectedValue(new Error('Search failed')),
          }),
        }),
      });
      (KnowledgeItem.find as jest.Mock).mockImplementation(mockFind);

      const query = {
        message: 'What are your hours?',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
      };

      // Should not throw error
      const response = await chatProcessor.processChat(query);

      expect(response).toBeDefined();
      expect(response.source).toBe('llm');
    });
  });

  describe('Static Fallback Responses', () => {
    beforeEach(() => {
      (ConfidenceScorer.analyzeResultSet as jest.Mock).mockReturnValue({
        strategy: 'fallback',
      });
    });

    test('should provide greeting response for greeting intent', async () => {
      (QueryProcessor.analyzeQuery as jest.Mock).mockReturnValue({
        ...mockQueryAnalysis,
        intent: 'greeting',
      });

      const query = {
        message: 'Hello',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
        allowGemini: false,
      };

      const response = await chatProcessor.processChat(query);

      expect(response.reply).toContain('Hello!');
      expect(response.reply).toContain('TestBot');
    });

    test('should provide complaint response for complaint intent', async () => {
      (QueryProcessor.analyzeQuery as jest.Mock).mockReturnValue({
        ...mockQueryAnalysis,
        intent: 'complaint',
      });

      const query = {
        message: 'This is not working',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
        allowGemini: false,
      };

      const response = await chatProcessor.processChat(query);

      expect(response.reply).toContain('sorry to hear');
      expect(response.reply).toContain('support team');
    });

    test('should provide question response for question intent', async () => {
      (QueryProcessor.analyzeQuery as jest.Mock).mockReturnValue({
        ...mockQueryAnalysis,
        intent: 'question',
      });

      const query = {
        message: 'How does this work?',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
        allowGemini: false,
      };

      const response = await chatProcessor.processChat(query);

      expect(response.reply).toContain('don\'t have specific information');
      expect(response.reply).toContain('support team');
    });

    test('should provide request response for request intent', async () => {
      (QueryProcessor.analyzeQuery as jest.Mock).mockReturnValue({
        ...mockQueryAnalysis,
        intent: 'request',
      });

      const query = {
        message: 'Can you help me with setup?',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
        allowGemini: false,
      };

      const response = await chatProcessor.processChat(query);

      expect(response.reply).toContain('happy to help');
      expect(response.reply).toContain('support team');
    });
  });

  describe('Response Time Tracking', () => {
    test('should track response time accurately', async () => {
      const startTime = Date.now();
      
      const query = {
        message: 'What are your hours?',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
      };

      const response = await chatProcessor.processChat(query);
      const endTime = Date.now();

      expect(response.responseTime).toBeGreaterThan(0);
      expect(response.responseTime).toBeLessThan(endTime - startTime + 100); // Allow some margin
    });
  });

  describe('Metadata Handling', () => {
    test('should include comprehensive metadata in response', async () => {
      const query = {
        message: 'What are your hours?',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
      };

      const response = await chatProcessor.processChat(query);

      expect(response.metadata).toMatchObject({
        knowledgeItemIds: expect.any(Array),
        searchResults: expect.any(Array),
        processedQuery: 'hours',
        strategy: 'single',
        confidenceBreakdown: expect.any(Object),
      });
    });

    test('should limit search results in metadata', async () => {
      // Create more mock results than the limit
      const manyResults = Array.from({ length: 10 }, (_, i) => ({
        _id: `kb${i}`,
        question: `Question ${i}`,
        answer: `Answer ${i}`,
        score: 1.0 - (i * 0.1),
      }));

      const mockFind = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          limit: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue(manyResults),
          }),
        }),
      });
      (KnowledgeItem.find as jest.Mock).mockImplementation(mockFind);

      const query = {
        message: 'What are your hours?',
        chatbotId: 'cb_test123',
        sessionId: 'session-123',
      };

      const response = await chatProcessor.processChat(query);

      // Should limit to 3 results in metadata
      expect(response.metadata?.searchResults).toHaveLength(3);
    });
  });
});