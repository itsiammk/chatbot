import { GeminiService } from '../gemini-service';
import { IChatbot } from '../../models/Chatbot';
import { IKnowledgeItem } from '../../models/KnowledgeItem';

// Mock the Gemini API
jest.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
    getGenerativeModel: jest.fn().mockReturnValue({
      generateContent: jest.fn().mockResolvedValue({
        response: {
          text: () => 'This is a test response from Gemini API.',
        },
      }),
    }),
  })),
}));

describe('GeminiService', () => {
  let geminiService: GeminiService;
  let mockChatbot: IChatbot;
  let mockKnowledgeItems: IKnowledgeItem[];

  beforeEach(() => {
    geminiService = GeminiService.getInstance();
    
    mockChatbot = {
      _id: 'chatbot123' as any,
      ownerId: 'owner123' as any,
      chatbotId: 'cb_test123',
      name: 'Test Company',
      description: 'Test chatbot',
      originWhitelist: ['https://example.com'],
      branding: {
        color: '#007bff',
        avatarUrl: 'https://example.com/avatar.png',
        botName: 'TestBot',
      },
      settings: {
        fallbackThreshold: 0.7,
        tone: 'casual' as const,
      },
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    mockKnowledgeItems = [
      {
        _id: 'kb1' as any,
        chatbotId: 'chatbot123' as any,
        question: 'What are your business hours?',
        answer: 'We are open Monday to Friday, 9 AM to 5 PM.',
        searchableText: 'business hours monday friday 9am 5pm',
        tags: ['hours', 'schedule'],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        _id: 'kb2' as any,
        chatbotId: 'chatbot123' as any,
        question: 'How do I contact support?',
        answer: 'You can contact support at support@example.com or call 1-800-123-4567.',
        searchableText: 'contact support email phone',
        tags: ['support', 'contact'],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
  });

  describe('generateResponse', () => {
    it('should generate a response with context injection', async () => {
      const request = {
        query: 'What are your hours?',
        chatbot: mockChatbot,
        context: {
          knowledgeItems: mockKnowledgeItems,
        },
      };

      const response = await geminiService.generateResponse(request);

      expect(response).toMatchObject({
        reply: expect.any(String),
        source: 'llm',
        confidence: expect.any(Number),
        fallback: false,
        metadata: {
          model: expect.any(String),
          contextItems: expect.any(Array),
          promptTemplate: expect.any(String),
        },
      });

      expect(response.reply).toBe('This is a test response from Gemini API.');
      expect(response.confidence).toBeGreaterThan(0);
      expect(response.confidence).toBeLessThanOrEqual(1);
    });

    it('should handle API failures gracefully', async () => {
      // Mock API failure
      const mockModel = {
        generateContent: jest.fn().mockRejectedValue(new Error('API Error')),
      };
      
      const mockClient = {
        getGenerativeModel: jest.fn().mockReturnValue(mockModel),
      };

      // Replace the client temporarily
      (geminiService as any).client = mockClient;
      (geminiService as any).model = mockModel;

      const request = {
        query: 'Test query',
        chatbot: mockChatbot,
      };

      const response = await geminiService.generateResponse(request);

      expect(response).toMatchObject({
        reply: expect.any(String),
        source: 'llm',
        confidence: 0,
        fallback: true,
        metadata: {
          model: expect.any(String),
          contextItems: [],
          promptTemplate: 'fallback',
        },
      });

      expect(response.reply).toContain('technical difficulties');
    });

    it('should include knowledge base context in prompt', async () => {
      const request = {
        query: 'What are your business hours?',
        chatbot: mockChatbot,
        context: {
          knowledgeItems: [mockKnowledgeItems[0]],
        },
      };

      await geminiService.generateResponse(request);

      // Verify that the prompt includes the knowledge base context
      const mockGenerateContent = (geminiService as any).model.generateContent;
      expect(mockGenerateContent).toHaveBeenCalledWith(
        expect.stringContaining('What are your business hours?')
      );
      expect(mockGenerateContent).toHaveBeenCalledWith(
        expect.stringContaining('We are open Monday to Friday')
      );
    });

    it('should respect chatbot branding and tone', async () => {
      const request = {
        query: 'Hello',
        chatbot: mockChatbot,
      };

      await geminiService.generateResponse(request);

      const mockGenerateContent = (geminiService as any).model.generateContent;
      const calledPrompt = mockGenerateContent.mock.calls[0][0];
      
      expect(calledPrompt).toContain('TestBot');
      expect(calledPrompt).toContain('Test Company');
      expect(calledPrompt).toContain('casual tone');
    });
  });

  describe('prompt building', () => {
    it('should build proper prompt template', () => {
      const request = {
        query: 'Test query',
        chatbot: mockChatbot,
        context: {
          knowledgeItems: mockKnowledgeItems.slice(0, 1),
        },
      };

      const prompt = (geminiService as any).buildPrompt(request);

      expect(prompt.systemPrompt).toContain('TestBot');
      expect(prompt.systemPrompt).toContain('Test Company');
      expect(prompt.systemPrompt).toContain('casual');
      
      expect(prompt.contextSection).toContain('What are your business hours?');
      expect(prompt.contextSection).toContain('We are open Monday to Friday');
      
      expect(prompt.userQuery).toContain('Test query');
    });

    it('should handle empty context gracefully', () => {
      const request = {
        query: 'Test query',
        chatbot: mockChatbot,
      };

      const prompt = (geminiService as any).buildPrompt(request);

      expect(prompt.systemPrompt).toContain('TestBot');
      expect(prompt.contextSection).toBe('');
      expect(prompt.userQuery).toContain('Test query');
    });
  });

  describe('response processing', () => {
    it('should clean up response text', () => {
      const testCases = [
        { input: '**Bold text**', expected: 'Bold text' },
        { input: '# Header\nContent', expected: 'Content' },
        { input: 'Text without punctuation', expected: 'Text without punctuation.' },
        { input: 'Text with punctuation!', expected: 'Text with punctuation!' },
      ];

      testCases.forEach(({ input, expected }) => {
        const result = (geminiService as any).processResponse(input);
        expect(result).toBe(expected);
      });
    });

    it('should truncate overly long responses', () => {
      const longText = 'a'.repeat(1500);
      const result = (geminiService as any).processResponse(longText);
      
      expect(result.length).toBeLessThanOrEqual(1000);
      expect(result).toEndWith('...');
    });
  });

  describe('confidence calculation', () => {
    it('should calculate confidence based on context and response quality', () => {
      const request = {
        query: 'Test query',
        chatbot: mockChatbot,
        context: {
          knowledgeItems: mockKnowledgeItems,
        },
      };

      const goodResponse = 'This is a helpful response about your question.';
      const confidence = (geminiService as any).calculateConfidence(request, goodResponse);
      
      expect(confidence).toBeGreaterThan(0.5);
      expect(confidence).toBeLessThanOrEqual(1);
    });

    it('should lower confidence for uncertain responses', () => {
      const request = {
        query: 'Test query',
        chatbot: mockChatbot,
      };

      const uncertainResponse = 'I don\'t know about that, please contact support.';
      const confidence = (geminiService as any).calculateConfidence(request, uncertainResponse);
      
      expect(confidence).toBeLessThan(0.5);
    });
  });

  describe('error handling', () => {
    it('should identify non-retryable errors', () => {
      const retryableError = new Error('Network timeout');
      const nonRetryableError = new Error('Invalid API key');
      
      expect((geminiService as any).isNonRetryableError(retryableError)).toBe(false);
      expect((geminiService as any).isNonRetryableError(nonRetryableError)).toBe(true);
    });

    it('should provide appropriate fallback responses', () => {
      const fallback = (geminiService as any).getFallbackResponse(mockChatbot);
      
      expect(fallback).toContain('TestBot');
      expect(fallback).toContain('support');
    });
  });
});