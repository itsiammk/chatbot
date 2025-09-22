import { ChatProcessor } from '../chat-processor';
import { QueryProcessor } from '../query-processor';
import { ConfidenceScorer } from '../confidence-scorer';

// Mock the database models
jest.mock('../../models/KnowledgeItem');
jest.mock('../../models/Chatbot');
jest.mock('../../models/ChatMessage');
jest.mock('../../database');

describe('ChatProcessor', () => {
  let chatProcessor: ChatProcessor;

  beforeEach(() => {
    chatProcessor = ChatProcessor.getInstance();
  });

  describe('Query Processing', () => {
    test('should analyze query correctly', () => {
      const query = "How do I reset my password?";
      const analysis = QueryProcessor.analyzeQuery(query);
      
      expect(analysis.originalQuery).toBe(query);
      expect(analysis.intent).toBe('question');
      expect(analysis.keywords).toContain('reset');
      expect(analysis.keywords).toContain('password');
    });

    test('should preprocess query correctly', () => {
      const query = "What is the best way to contact support?";
      const processed = QueryProcessor.preprocessQuery(query);
      
      expect(processed).toContain('contact');
      expect(processed).toContain('support');
      expect(processed).not.toContain('the');
      expect(processed).not.toContain('is');
    });

    test('should sanitize malicious input', () => {
      const maliciousQuery = "<script>alert('xss')</script>How do I login?";
      const sanitized = QueryProcessor.sanitizeQuery(maliciousQuery);
      
      expect(sanitized).not.toContain('<script>');
      expect(sanitized).not.toContain('alert');
      expect(sanitized).toContain('How do I login?');
    });
  });

  describe('Confidence Scoring', () => {
    test('should calculate text match score correctly', () => {
      const mockContext = {
        query: 'reset password',
        queryAnalysis: QueryProcessor.analyzeQuery('reset password'),
        knowledgeItem: {
          _id: 'test-id',
          question: 'How to reset your password?',
          answer: 'To reset your password, go to settings...',
          searchableText: 'how to reset your password to reset your password go to settings',
          tags: ['password', 'reset'],
          createdAt: new Date(),
          updatedAt: new Date(),
        } as any,
        textScore: 1.5,
      };

      const confidence = ConfidenceScorer.calculateConfidence(mockContext);
      
      expect(confidence.overall).toBeGreaterThan(0.5);
      expect(confidence.textMatch).toBeGreaterThan(0.8);
      expect(confidence.semanticMatch).toBeGreaterThan(0.3);
    });

    test('should determine correct strategy for result set', () => {
      const highConfidenceResults = [
        { confidence: 0.9, item: { _id: '1' } as any },
        { confidence: 0.7, item: { _id: '2' } as any },
      ];

      const analysis = ConfidenceScorer.analyzeResultSet(highConfidenceResults);
      expect(analysis.strategy).toBe('single');
      expect(analysis.bestResult?.confidence).toBe(0.9);
    });

    test('should recommend multiple strategy for moderate results', () => {
      const moderateResults = [
        { confidence: 0.65, item: { _id: '1' } as any },
        { confidence: 0.62, item: { _id: '2' } as any },
        { confidence: 0.60, item: { _id: '3' } as any },
      ];

      const analysis = ConfidenceScorer.analyzeResultSet(moderateResults);
      expect(analysis.strategy).toBe('multiple');
      expect(analysis.combinableResults?.length).toBe(3);
    });

    test('should recommend fallback for low confidence results', () => {
      const lowConfidenceResults = [
        { confidence: 0.3, item: { _id: '1' } as any },
        { confidence: 0.2, item: { _id: '2' } as any },
      ];

      const analysis = ConfidenceScorer.analyzeResultSet(lowConfidenceResults);
      expect(analysis.strategy).toBe('fallback');
    });
  });

  describe('Query Intent Detection', () => {
    test('should detect greeting intent', () => {
      const greetings = ['Hello', 'Hi there', 'Good morning', 'Hey'];
      
      greetings.forEach(greeting => {
        const intent = QueryProcessor.detectIntent(greeting);
        expect(intent).toBe('greeting');
      });
    });

    test('should detect question intent', () => {
      const questions = [
        'What is your return policy?',
        'How do I cancel my subscription?',
        'Where can I find my order?',
        'Can you help me with billing?'
      ];
      
      questions.forEach(question => {
        const intent = QueryProcessor.detectIntent(question);
        expect(intent).toBe('question');
      });
    });

    test('should detect complaint intent', () => {
      const complaints = [
        'This is not working',
        'I have a problem with my order',
        'Your service is broken',
        'I am frustrated with the app'
      ];
      
      complaints.forEach(complaint => {
        const intent = QueryProcessor.detectIntent(complaint);
        expect(intent).toBe('complaint');
      });
    });
  });

  describe('Search Variations', () => {
    test('should generate multiple search variations', () => {
      const query = "How do I reset my password for my account?";
      const variations = QueryProcessor.generateSearchVariations(query);
      
      expect(variations.length).toBeGreaterThan(1);
      expect(variations).toContain(query); // Original query
      expect(variations.some(v => v.includes('reset password'))).toBe(true);
    });

    test('should handle short queries', () => {
      const query = "help";
      const variations = QueryProcessor.generateSearchVariations(query);
      
      expect(variations).toContain(query);
      expect(variations.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Semantic Similarity', () => {
    test('should calculate similarity between related texts', () => {
      const query = "reset password";
      const text = "how to reset your password";
      
      const similarity = QueryProcessor.calculateSimilarity(query, text);
      expect(similarity).toBeGreaterThan(0.3);
    });

    test('should return low similarity for unrelated texts', () => {
      const query = "reset password";
      const text = "shipping information and delivery times";
      
      const similarity = QueryProcessor.calculateSimilarity(query, text);
      expect(similarity).toBeLessThan(0.2);
    });
  });
});

describe('Integration Tests', () => {
  test('should handle complete query analysis workflow', () => {
    const query = "I'm having trouble logging into my account. Can you help?";
    const analysis = QueryProcessor.analyzeQuery(query);
    
    expect(analysis.intent).toBe('complaint');
    expect(analysis.complexity).toBe('moderate');
    expect(analysis.keywords).toContain('trouble');
    expect(analysis.keywords).toContain('logging');
    expect(analysis.keywords).toContain('account');
  });

  test('should process complex multi-part questions', () => {
    const query = "What are your business hours and how can I contact support after hours?";
    const analysis = QueryProcessor.analyzeQuery(query);
    
    expect(analysis.complexity).toBe('complex');
    expect(analysis.keywords).toContain('business');
    expect(analysis.keywords).toContain('hours');
    expect(analysis.keywords).toContain('contact');
    expect(analysis.keywords).toContain('support');
  });
});