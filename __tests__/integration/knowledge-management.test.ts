import { NextRequest } from 'next/server';
import { POST as importKnowledgeHandler } from '../../app/api/knowledge/import/route';
import { GET as getKnowledgeHandler } from '../../app/api/knowledge/[chatbotId]/route';
import { PUT as updateKnowledgeHandler, DELETE as deleteKnowledgeHandler } from '../../app/api/knowledge/item/[id]/route';
import { POST as searchKnowledgeHandler } from '../../app/api/knowledge/search/route';
import { connectToDatabase } from '../../lib/database';
import { Chatbot } from '../../lib/models/Chatbot';
import { User } from '../../lib/models/User';
import { KnowledgeItem } from '../../lib/models/KnowledgeItem';
import mongoose from 'mongoose';

// Mock authentication middleware
jest.mock('../../lib/auth-middleware');
jest.mock('../../lib/services/usage-tracker');
jest.mock('../../lib/security/input-sanitizer');
jest.mock('../../lib/logger');

import { getAuthenticatedUser } from '../../lib/auth-middleware';
import { UsageTracker } from '../../lib/services/usage-tracker';
import { InputSanitizer } from '../../lib/security/input-sanitizer';

describe('Knowledge Management Integration Tests', () => {
  let testUser: any;
  let testChatbot: any;
  let testKnowledgeItems: any[];

  beforeAll(async () => {
    await connectToDatabase();
  });

  beforeEach(async () => {
    // Clear collections
    await User.deleteMany({});
    await Chatbot.deleteMany({});
    await KnowledgeItem.deleteMany({});

    // Create test user
    testUser = new User({
      firebaseUid: 'test-firebase-uid',
      email: 'test@example.com',
      name: 'Test User',
      plan: 'free',
    });
    await testUser.save();

    // Create test chatbot
    testChatbot = new Chatbot({
      ownerId: testUser._id,
      chatbotId: 'cb_test123',
      name: 'Test Chatbot',
      description: 'Integration test chatbot',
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
      embedKey: 'test-embed-key',
      isActive: true,
    });
    await testChatbot.save();

    // Setup mocks
    (getAuthenticatedUser as jest.Mock).mockReturnValue(testUser);
    (UsageTracker.canAddKnowledgeItems as jest.Mock).mockResolvedValue({ allowed: true });
    (InputSanitizer.sanitizeFileContent as jest.Mock).mockImplementation((content) => content);
    (InputSanitizer.sanitizeText as jest.Mock).mockImplementation((text) => text);
    (InputSanitizer.sanitizeHtml as jest.Mock).mockImplementation((html) => html);
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  describe('Knowledge Import Workflow', () => {
    test('should import knowledge from text format', async () => {
      const textContent = `Q: What are your business hours?
A: We are open Monday to Friday, 9 AM to 5 PM.

Q: How can I contact support?
A: You can contact support at support@example.com or call 1-800-123-4567.

Q: What is your return policy?
A: We offer a 30-day return policy for all items in original condition.`;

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
      expect(responseData.imported).toBe(3);
      expect(responseData.total).toBe(3);
      expect(responseData.items).toHaveLength(3);

      // Verify items were saved to database
      const savedItems = await KnowledgeItem.find({ chatbotId: testChatbot._id });
      expect(savedItems).toHaveLength(3);
      
      const businessHoursItem = savedItems.find(item => 
        item.question.includes('business hours')
      );
      expect(businessHoursItem).toBeTruthy();
      expect(businessHoursItem?.answer).toContain('Monday to Friday, 9 AM to 5 PM');
    });

    test('should import knowledge from CSV format', async () => {
      const csvContent = `question,answer,tags
"What are your business hours?","We are open Monday to Friday, 9 AM to 5 PM.","hours,schedule"
"How can I contact support?","You can contact support at support@example.com or call 1-800-123-4567.","support,contact"
"What is your return policy?","We offer a 30-day return policy for all items in original condition.","returns,policy"`;

      const request = new NextRequest('http://localhost:3000/api/knowledge/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
        body: JSON.stringify({
          chatbotId: 'cb_test123',
          content: csvContent,
          format: 'csv',
        }),
      });

      const response = await importKnowledgeHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(201);
      expect(responseData.success).toBe(true);
      expect(responseData.imported).toBe(3);

      // Verify tags were imported
      const savedItems = await KnowledgeItem.find({ chatbotId: testChatbot._id });
      const supportItem = savedItems.find(item => 
        item.question.includes('contact support')
      );
      expect(supportItem?.tags).toEqual(['support', 'contact']);
    });

    test('should import knowledge from JSON format', async () => {
      const jsonContent = JSON.stringify([
        {
          question: 'What are your business hours?',
          answer: 'We are open Monday to Friday, 9 AM to 5 PM.',
          tags: ['hours', 'schedule']
        },
        {
          question: 'How can I contact support?',
          answer: 'You can contact support at support@example.com or call 1-800-123-4567.',
          tags: ['support', 'contact']
        }
      ]);

      const request = new NextRequest('http://localhost:3000/api/knowledge/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
        body: JSON.stringify({
          chatbotId: 'cb_test123',
          content: jsonContent,
          format: 'json',
        }),
      });

      const response = await importKnowledgeHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(201);
      expect(responseData.success).toBe(true);
      expect(responseData.imported).toBe(2);
    });

    test('should handle import validation errors', async () => {
      const invalidContent = 'This is not valid Q&A content';

      const request = new NextRequest('http://localhost:3000/api/knowledge/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
        body: JSON.stringify({
          chatbotId: 'cb_test123',
          content: invalidContent,
          format: 'text',
        }),
      });

      const response = await importKnowledgeHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('No valid knowledge items found');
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

    test('should validate chatbot ownership during import', async () => {
      // Create another user's chatbot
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
          color: '#3B82F6',
          avatarUrl: '/default-avatar.png',
          botName: 'OtherBot',
        },
        settings: {
          fallbackThreshold: 0.7,
          tone: 'casual',
        },
        embedKey: 'other-embed-key',
        isActive: true,
      });
      await otherChatbot.save();

      const request = new NextRequest('http://localhost:3000/api/knowledge/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
        body: JSON.stringify({
          chatbotId: 'cb_other123', // Try to import to other user's chatbot
          content: 'Q: Test?\nA: Test answer.',
          format: 'text',
        }),
      });

      const response = await importKnowledgeHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(404);
      expect(responseData.error).toContain('not found or access denied');
    });
  });

  describe('Knowledge Search and Retrieval', () => {
    beforeEach(async () => {
      // Create test knowledge items
      testKnowledgeItems = [
        new KnowledgeItem({
          chatbotId: testChatbot._id,
          question: 'What are your business hours?',
          answer: 'We are open Monday to Friday, 9 AM to 5 PM.',
          searchableText: 'What are your business hours? We are open Monday to Friday, 9 AM to 5 PM.',
          tags: ['hours', 'schedule'],
        }),
        new KnowledgeItem({
          chatbotId: testChatbot._id,
          question: 'How can I contact support?',
          answer: 'You can contact support at support@example.com or call 1-800-123-4567.',
          searchableText: 'How can I contact support? You can contact support at support@example.com or call 1-800-123-4567.',
          tags: ['support', 'contact'],
        }),
        new KnowledgeItem({
          chatbotId: testChatbot._id,
          question: 'What is your return policy?',
          answer: 'We offer a 30-day return policy for all items in original condition.',
          searchableText: 'What is your return policy? We offer a 30-day return policy for all items in original condition.',
          tags: ['returns', 'policy'],
        }),
      ];

      for (const item of testKnowledgeItems) {
        await item.save();
      }
    });

    test('should retrieve knowledge items with pagination', async () => {
      const request = new NextRequest(`http://localhost:3000/api/knowledge/${testChatbot.chatbotId}?page=1&limit=2`, {
        method: 'GET',
        headers: {
          'Authorization': 'Bearer test-token',
        },
      });

      const response = await getKnowledgeHandler(request, { 
        params: { chatbotId: testChatbot.chatbotId } 
      });
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
      expect(responseData.items).toHaveLength(2);
      expect(responseData.pagination).toMatchObject({
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    });

    test('should search knowledge items by query', async () => {
      const request = new NextRequest('http://localhost:3000/api/knowledge/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
        body: JSON.stringify({
          chatbotId: testChatbot.chatbotId,
          query: 'business hours',
          limit: 10,
        }),
      });

      const response = await searchKnowledgeHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
      expect(responseData.results).toHaveLength(1);
      expect(responseData.results[0].question).toContain('business hours');
      expect(responseData.results[0].score).toBeGreaterThan(0);
    });

    test('should filter knowledge items by tags', async () => {
      const request = new NextRequest(`http://localhost:3000/api/knowledge/${testChatbot.chatbotId}?tags=support,contact`, {
        method: 'GET',
        headers: {
          'Authorization': 'Bearer test-token',
        },
      });

      const response = await getKnowledgeHandler(request, { 
        params: { chatbotId: testChatbot.chatbotId } 
      });
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.items).toHaveLength(1);
      expect(responseData.items[0].tags).toEqual(['support', 'contact']);
    });
  });

  describe('Knowledge Item Management', () => {
    let testKnowledgeItem: any;

    beforeEach(async () => {
      testKnowledgeItem = new KnowledgeItem({
        chatbotId: testChatbot._id,
        question: 'What are your business hours?',
        answer: 'We are open Monday to Friday, 9 AM to 5 PM.',
        searchableText: 'What are your business hours? We are open Monday to Friday, 9 AM to 5 PM.',
        tags: ['hours', 'schedule'],
      });
      await testKnowledgeItem.save();
    });

    test('should update knowledge item', async () => {
      const request = new NextRequest(`http://localhost:3000/api/knowledge/item/${testKnowledgeItem._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
        body: JSON.stringify({
          question: 'What are your updated business hours?',
          answer: 'We are open Monday to Friday, 8 AM to 6 PM.',
          tags: ['hours', 'schedule', 'updated'],
        }),
      });

      const response = await updateKnowledgeHandler(request, {
        params: { id: testKnowledgeItem._id.toString() }
      });
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
      expect(responseData.item.question).toBe('What are your updated business hours?');
      expect(responseData.item.answer).toBe('We are open Monday to Friday, 8 AM to 6 PM.');
      expect(responseData.item.tags).toEqual(['hours', 'schedule', 'updated']);

      // Verify database was updated
      const updatedItem = await KnowledgeItem.findById(testKnowledgeItem._id);
      expect(updatedItem?.question).toBe('What are your updated business hours?');
      expect(updatedItem?.searchableText).toContain('updated business hours');
    });

    test('should delete knowledge item', async () => {
      const request = new NextRequest(`http://localhost:3000/api/knowledge/item/${testKnowledgeItem._id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': 'Bearer test-token',
        },
      });

      const response = await deleteKnowledgeHandler(request, {
        params: { id: testKnowledgeItem._id.toString() }
      });
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);

      // Verify item was deleted from database
      const deletedItem = await KnowledgeItem.findById(testKnowledgeItem._id);
      expect(deletedItem).toBeNull();
    });

    test('should validate ownership when updating knowledge item', async () => {
      // Create another user's knowledge item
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
          color: '#3B82F6',
          avatarUrl: '/default-avatar.png',
          botName: 'OtherBot',
        },
        settings: {
          fallbackThreshold: 0.7,
          tone: 'casual',
        },
        embedKey: 'other-embed-key',
        isActive: true,
      });
      await otherChatbot.save();

      const otherKnowledgeItem = new KnowledgeItem({
        chatbotId: otherChatbot._id,
        question: 'Other question?',
        answer: 'Other answer.',
        searchableText: 'Other question? Other answer.',
      });
      await otherKnowledgeItem.save();

      const request = new NextRequest(`http://localhost:3000/api/knowledge/item/${otherKnowledgeItem._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
        body: JSON.stringify({
          question: 'Updated question?',
          answer: 'Updated answer.',
        }),
      });

      const response = await updateKnowledgeHandler(request, {
        params: { id: otherKnowledgeItem._id.toString() }
      });
      const responseData = await response.json();

      expect(response.status).toBe(404);
      expect(responseData.error).toContain('not found or access denied');
    });
  });

  describe('Knowledge Import Error Handling', () => {
    test('should handle malformed CSV content', async () => {
      const malformedCsv = 'question,answer\n"Unclosed quote, "Missing quote';

      const request = new NextRequest('http://localhost:3000/api/knowledge/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
        body: JSON.stringify({
          chatbotId: 'cb_test123',
          content: malformedCsv,
          format: 'csv',
        }),
      });

      const response = await importKnowledgeHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Failed to parse csv content');
    });

    test('should handle malformed JSON content', async () => {
      const malformedJson = '{"question": "Test", "answer": "Test", invalid}';

      const request = new NextRequest('http://localhost:3000/api/knowledge/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
        body: JSON.stringify({
          chatbotId: 'cb_test123',
          content: malformedJson,
          format: 'json',
        }),
      });

      const response = await importKnowledgeHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('Failed to parse json content');
    });

    test('should handle content sanitization failures', async () => {
      (InputSanitizer.sanitizeFileContent as jest.Mock).mockImplementation(() => {
        throw new Error('Content contains malicious code');
      });

      const request = new NextRequest('http://localhost:3000/api/knowledge/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
        body: JSON.stringify({
          chatbotId: 'cb_test123',
          content: '<script>alert("xss")</script>',
          format: 'text',
        }),
      });

      const response = await importKnowledgeHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('File content validation failed');
    });

    test('should handle partial import failures', async () => {
      const mixedContent = `Q: Valid question?
A: Valid answer.

Q: 
A: Missing question.

Q: Another valid question?
A: Another valid answer.`;

      const request = new NextRequest('http://localhost:3000/api/knowledge/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token',
        },
        body: JSON.stringify({
          chatbotId: 'cb_test123',
          content: mixedContent,
          format: 'text',
        }),
      });

      const response = await importKnowledgeHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(201);
      expect(responseData.success).toBe(true);
      expect(responseData.imported).toBe(2); // Only valid items imported
      expect(responseData.total).toBe(3); // Total attempted
      expect(responseData.errors).toBeDefined();
      expect(responseData.errors).toHaveLength(1);
    });
  });
});