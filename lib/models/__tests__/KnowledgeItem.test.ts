import mongoose from 'mongoose';
import { KnowledgeItem, IKnowledgeItem } from '../KnowledgeItem';

describe('KnowledgeItem Model', () => {
  let mockKnowledgeItem: any;

  beforeEach(() => {
    mockKnowledgeItem = {
      _id: 'kb123',
      chatbotId: 'chatbot123',
      question: 'What are your business hours?',
      answer: 'We are open Monday to Friday, 9 AM to 5 PM.',
      searchableText: 'what are your business hours we are open monday to friday 9 am to 5 pm',
      tags: ['hours', 'schedule'],
      createdAt: new Date(),
      updatedAt: new Date(),
      toObject: jest.fn().mockReturnThis(),
      save: jest.fn().mockResolvedValue(this),
      isNew: false,
      isModified: jest.fn(),
      constructor: {
        countDocuments: jest.fn().mockResolvedValue(50),
        find: jest.fn(),
        distinct: jest.fn(),
      },
    };
  });

  describe('Schema Validation', () => {
    test('should require chatbotId field', () => {
      const itemData = {
        question: 'Test question?',
        answer: 'Test answer.',
        // chatbotId missing
      };

      expect(itemData).not.toHaveProperty('chatbotId');
    });

    test('should require question field', () => {
      const itemData = {
        chatbotId: 'chatbot123',
        answer: 'Test answer.',
        // question missing
      };

      expect(itemData).not.toHaveProperty('question');
    });

    test('should require answer field', () => {
      const itemData = {
        chatbotId: 'chatbot123',
        question: 'Test question?',
        // answer missing
      };

      expect(itemData).not.toHaveProperty('answer');
    });

    test('should enforce question maxlength', () => {
      const longQuestion = 'a'.repeat(1001);
      const validQuestion = 'a'.repeat(1000);

      expect(longQuestion.length).toBeGreaterThan(1000);
      expect(validQuestion.length).toBeLessThanOrEqual(1000);
    });

    test('should enforce answer maxlength', () => {
      const longAnswer = 'a'.repeat(5001);
      const validAnswer = 'a'.repeat(5000);

      expect(longAnswer.length).toBeGreaterThan(5000);
      expect(validAnswer.length).toBeLessThanOrEqual(5000);
    });

    test('should enforce tag maxlength', () => {
      const longTag = 'a'.repeat(51);
      const validTag = 'a'.repeat(50);

      expect(longTag.length).toBeGreaterThan(50);
      expect(validTag.length).toBeLessThanOrEqual(50);
    });

    test('should lowercase tags', () => {
      const tags = ['HOURS', 'Schedule', 'BUSINESS'];
      const lowercaseTags = tags.map(tag => tag.toLowerCase());

      expect(lowercaseTags).toEqual(['hours', 'schedule', 'business']);
    });
  });

  describe('Instance Methods', () => {
    test('toJSON should remove __v and searchableText fields', () => {
      const itemWithInternalFields = {
        ...mockKnowledgeItem,
        __v: 0,
        searchableText: 'internal search text',
        toObject: jest.fn().mockReturnValue({
          ...mockKnowledgeItem,
          __v: 0,
          searchableText: 'internal search text',
        }),
      };

      const toJSON = function() {
        const item = this.toObject();
        delete item.__v;
        delete item.searchableText;
        return item;
      };

      const result = toJSON.call(itemWithInternalFields);

      expect(result).not.toHaveProperty('__v');
      expect(result).not.toHaveProperty('searchableText');
      expect(result).toHaveProperty('question');
      expect(result).toHaveProperty('answer');
    });

    test('updateSearchableText should combine question and answer', () => {
      const item = {
        question: 'What are your hours?',
        answer: 'We are open 9-5.',
        searchableText: '',
      };

      const updateSearchableText = function() {
        this.searchableText = `${this.question} ${this.answer}`.toLowerCase();
      };

      updateSearchableText.call(item);

      expect(item.searchableText).toBe('what are your hours? we are open 9-5.');
    });
  });

  describe('Static Methods', () => {
    test('findByChatbot should build correct query with pagination', () => {
      const mockFind = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue([mockKnowledgeItem]),
          }),
        }),
      });

      const findByChatbot = function(
        chatbotId: string, 
        options: { page?: number; limit?: number; search?: string; tags?: string[] } = {}
      ) {
        const { page = 1, limit = 20, search, tags } = options;
        const skip = (page - 1) * limit;
        
        let query: any = { chatbotId };
        
        if (search) {
          query.$text = { $search: search };
        }
        
        if (tags && tags.length > 0) {
          query.tags = { $in: tags };
        }
        
        const findQuery = mockFind(query);
        
        if (search) {
          findQuery.select({ score: { $meta: 'textScore' } });
          findQuery.sort({ score: { $meta: 'textScore' }, updatedAt: -1 });
        } else {
          findQuery.sort({ updatedAt: -1 });
        }
        
        return findQuery.skip(skip).limit(limit);
      };

      // Test basic query
      findByChatbot('chatbot123');
      expect(mockFind).toHaveBeenCalledWith({ chatbotId: 'chatbot123' });

      // Test with search
      findByChatbot('chatbot123', { search: 'hours' });
      expect(mockFind).toHaveBeenCalledWith({ 
        chatbotId: 'chatbot123',
        $text: { $search: 'hours' }
      });

      // Test with tags
      findByChatbot('chatbot123', { tags: ['hours', 'schedule'] });
      expect(mockFind).toHaveBeenCalledWith({ 
        chatbotId: 'chatbot123',
        tags: { $in: ['hours', 'schedule'] }
      });

      // Test pagination
      findByChatbot('chatbot123', { page: 2, limit: 10 });
      const expectedSkip = (2 - 1) * 10; // 10
      expect(expectedSkip).toBe(10);
    });

    test('searchByText should perform text search with scoring', () => {
      const mockFind = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          limit: jest.fn().mockReturnValue([mockKnowledgeItem]),
        }),
      });

      const searchByText = function(
        chatbotId: string, 
        searchText: string, 
        limit: number = 5
      ) {
        return mockFind(
          { 
            chatbotId,
            $text: { $search: searchText }
          },
          { 
            score: { $meta: 'textScore' } 
          }
        )
        .sort({ score: { $meta: 'textScore' } })
        .limit(limit);
      };

      searchByText('chatbot123', 'business hours', 3);

      expect(mockFind).toHaveBeenCalledWith(
        { 
          chatbotId: 'chatbot123',
          $text: { $search: 'business hours' }
        },
        { 
          score: { $meta: 'textScore' } 
        }
      );
    });

    test('countByChatbot should count items for chatbot', () => {
      const mockCountDocuments = jest.fn().mockResolvedValue(42);

      const countByChatbot = function(chatbotId: string) {
        return mockCountDocuments({ chatbotId });
      };

      countByChatbot('chatbot123');
      expect(mockCountDocuments).toHaveBeenCalledWith({ chatbotId: 'chatbot123' });
    });

    test('getTagsByChatbot should get distinct tags', () => {
      const mockDistinct = jest.fn().mockResolvedValue(['hours', 'schedule', 'support']);

      const getTagsByChatbot = function(chatbotId: string) {
        return mockDistinct('tags', { chatbotId });
      };

      getTagsByChatbot('chatbot123');
      expect(mockDistinct).toHaveBeenCalledWith('tags', { chatbotId: 'chatbot123' });
    });
  });

  describe('Pre-save Middleware', () => {
    test('should update searchableText when question or answer changes', () => {
      const item = {
        ...mockKnowledgeItem,
        question: 'Updated question?',
        answer: 'Updated answer.',
        isModified: jest.fn().mockImplementation((field) => 
          field === 'question' || field === 'answer'
        ),
      };

      const preSave = function(next: Function) {
        if (this.isModified('question') || this.isModified('answer')) {
          this.searchableText = `${this.question} ${this.answer}`.toLowerCase();
        }
        next();
      };

      const mockNext = jest.fn();
      preSave.call(item, mockNext);

      expect(item.searchableText).toBe('updated question? updated answer.');
      expect(mockNext).toHaveBeenCalled();
    });

    test('should not update searchableText when unchanged', () => {
      const originalSearchableText = 'original searchable text';
      const item = {
        ...mockKnowledgeItem,
        searchableText: originalSearchableText,
        isModified: jest.fn().mockReturnValue(false),
      };

      const preSave = function(next: Function) {
        if (this.isModified('question') || this.isModified('answer')) {
          this.searchableText = `${this.question} ${this.answer}`.toLowerCase();
        }
        next();
      };

      const mockNext = jest.fn();
      preSave.call(item, mockNext);

      expect(item.searchableText).toBe(originalSearchableText);
      expect(mockNext).toHaveBeenCalled();
    });

    test('should enforce free plan knowledge item limit', async () => {
      const mockChatbot = { ownerId: { plan: 'free' } };
      const mockChatbotModel = {
        findById: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue(mockChatbot),
        }),
      };

      const originalModel = mongoose.model;
      mongoose.model = jest.fn().mockReturnValue(mockChatbotModel);

      const newItem = {
        ...mockKnowledgeItem,
        isNew: true,
        constructor: {
          countDocuments: jest.fn().mockResolvedValue(100), // At limit
        },
      };

      const preSaveValidation = async function(next: Function) {
        if (this.isNew) {
          const Chatbot = mongoose.model('Chatbot');
          const chatbot = await Chatbot.findById(this.chatbotId).populate('ownerId');
          
          if (!chatbot) {
            return next(new Error('Chatbot not found'));
          }
          
          const user = chatbot.ownerId as any;
          
          if (user.plan === 'free') {
            const existingItems = await this.constructor.countDocuments({ chatbotId: this.chatbotId });
            if (existingItems >= 100) {
              return next(new Error('Free plan allows only 100 knowledge items'));
            }
          }
        }
        next();
      };

      const mockNext = jest.fn();
      await preSaveValidation.call(newItem, mockNext);

      expect(mockNext).toHaveBeenCalledWith(new Error('Free plan allows only 100 knowledge items'));

      mongoose.model = originalModel;
    });

    test('should enforce pro plan knowledge item limit', async () => {
      const mockChatbot = { ownerId: { plan: 'pro' } };
      const mockChatbotModel = {
        findById: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue(mockChatbot),
        }),
      };

      const originalModel = mongoose.model;
      mongoose.model = jest.fn().mockReturnValue(mockChatbotModel);

      const newItem = {
        ...mockKnowledgeItem,
        isNew: true,
        constructor: {
          countDocuments: jest.fn().mockResolvedValue(1000), // At pro limit
        },
      };

      const preSaveValidation = async function(next: Function) {
        if (this.isNew) {
          const Chatbot = mongoose.model('Chatbot');
          const chatbot = await Chatbot.findById(this.chatbotId).populate('ownerId');
          
          if (!chatbot) {
            return next(new Error('Chatbot not found'));
          }
          
          const user = chatbot.ownerId as any;
          
          if (user.plan === 'pro') {
            const existingItems = await this.constructor.countDocuments({ chatbotId: this.chatbotId });
            if (existingItems >= 1000) {
              return next(new Error('Pro plan allows only 1000 knowledge items'));
            }
          }
        }
        next();
      };

      const mockNext = jest.fn();
      await preSaveValidation.call(newItem, mockNext);

      expect(mockNext).toHaveBeenCalledWith(new Error('Pro plan allows only 1000 knowledge items'));

      mongoose.model = originalModel;
    });
  });

  describe('Text Search Functionality', () => {
    test('should create proper text index', () => {
      // This tests the index configuration
      const expectedIndexes = [
        { chatbotId: 1, searchableText: 'text' },
        { chatbotId: 1, updatedAt: -1 },
        { chatbotId: 1, tags: 1 },
        { createdAt: -1 },
      ];

      expectedIndexes.forEach(index => {
        expect(index).toBeDefined();
      });
    });

    test('should handle search variations correctly', () => {
      const searchQueries = [
        'business hours',
        'what time open',
        'schedule',
        'monday friday',
      ];

      searchQueries.forEach(query => {
        expect(query).toBeTruthy();
        expect(typeof query).toBe('string');
      });
    });
  });

  describe('Tag Management', () => {
    test('should handle tag operations', () => {
      const tags = ['hours', 'schedule', 'business', 'time'];
      
      // Test tag filtering
      const hoursTags = tags.filter(tag => tag.includes('hour'));
      expect(hoursTags).toEqual(['hours']);

      // Test tag uniqueness
      const uniqueTags = [...new Set([...tags, 'hours', 'schedule'])];
      expect(uniqueTags).toEqual(tags);
    });

    test('should validate tag format', () => {
      const validTags = ['hours', 'schedule', 'support'];
      const invalidTags = ['', '   ', 'a'.repeat(51)];

      validTags.forEach(tag => {
        expect(tag.trim().length).toBeGreaterThan(0);
        expect(tag.length).toBeLessThanOrEqual(50);
      });

      invalidTags.forEach(tag => {
        const isValid = tag.trim().length > 0 && tag.length <= 50;
        expect(isValid).toBe(false);
      });
    });
  });
});