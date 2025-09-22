import { NextRequest } from 'next/server';
import { POST as registerHandler } from '../../app/api/auth/register/route';
import { GET as getMeHandler } from '../../app/api/auth/me/route';
import { POST as createChatbotHandler } from '../../app/api/chatbot/route';
import { GET as getChatbotsHandler } from '../../app/api/chatbot/[ownerId]/route';
import { PUT as updateChatbotHandler, DELETE as deleteChatbotHandler } from '../../app/api/chatbot/[ownerId]/[chatbotId]/route';
import { connectToDatabase } from '../../lib/database';
import { Chatbot } from '../../lib/models/Chatbot';
import { User } from '../../lib/models/User';
import mongoose from 'mongoose';

// Mock Firebase Admin and authentication
jest.mock('../../lib/firebase-admin');
jest.mock('../../lib/auth-middleware');
jest.mock('../../lib/services/usage-tracker');
jest.mock('../../lib/logger');

import { auth } from '../../lib/firebase-admin';
import { getAuthenticatedUser } from '../../lib/auth-middleware';
import { UsageTracker } from '../../lib/services/usage-tracker';

describe('User Authentication and Chatbot Management Integration Tests', () => {
  let testUser: any;
  let testChatbot: any;
  let mockFirebaseUser: any;

  beforeAll(async () => {
    await connectToDatabase();
  });

  beforeEach(async () => {
    // Clear collections
    await User.deleteMany({});
    await Chatbot.deleteMany({});

    // Setup mock Firebase user
    mockFirebaseUser = {
      uid: 'test-firebase-uid',
      email: 'test@example.com',
      name: 'Test User',
      email_verified: true,
    };

    // Setup mocks
    (auth.verifyIdToken as jest.Mock).mockResolvedValue(mockFirebaseUser);
    (UsageTracker.canCreateChatbot as jest.Mock).mockResolvedValue({ allowed: true });
    (UsageTracker.canUpdateChatbot as jest.Mock).mockResolvedValue({ allowed: true });
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  describe('User Registration and Authentication Flow', () => {
    test('should register new user successfully', async () => {
      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-firebase-token',
        },
        body: JSON.stringify({
          name: 'Test User',
          email: 'test@example.com',
        }),
      });

      const response = await registerHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(201);
      expect(responseData.success).toBe(true);
      expect(responseData.user).toMatchObject({
        firebaseUid: 'test-firebase-uid',
        email: 'test@example.com',
        name: 'Test User',
        plan: 'free',
      });

      // Verify user was saved to database
      const savedUser = await User.findOne({ firebaseUid: 'test-firebase-uid' });
      expect(savedUser).toBeTruthy();
      expect(savedUser?.email).toBe('test@example.com');
    });

    test('should handle duplicate user registration', async () => {
      // Create existing user
      const existingUser = new User({
        firebaseUid: 'test-firebase-uid',
        email: 'test@example.com',
        name: 'Existing User',
        plan: 'free',
      });
      await existingUser.save();

      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-firebase-token',
        },
        body: JSON.stringify({
          name: 'Test User',
          email: 'test@example.com',
        }),
      });

      const response = await registerHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
      expect(responseData.message).toContain('already exists');
      expect(responseData.user.name).toBe('Existing User'); // Should return existing user
    });

    test('should validate Firebase token during registration', async () => {
      (auth.verifyIdToken as jest.Mock).mockRejectedValue(new Error('Invalid token'));

      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer invalid-token',
        },
        body: JSON.stringify({
          name: 'Test User',
          email: 'test@example.com',
        }),
      });

      const response = await registerHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(401);
      expect(responseData.error).toContain('authentication');
    });

    test('should get authenticated user profile', async () => {
      // Create test user
      testUser = new User({
        firebaseUid: 'test-firebase-uid',
        email: 'test@example.com',
        name: 'Test User',
        plan: 'free',
      });
      await testUser.save();

      (getAuthenticatedUser as jest.Mock).mockReturnValue(testUser);

      const request = new NextRequest('http://localhost:3000/api/auth/me', {
        method: 'GET',
        headers: {
          'Authorization': 'Bearer test-firebase-token',
        },
      });

      const response = await getMeHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
      expect(responseData.user).toMatchObject({
        firebaseUid: 'test-firebase-uid',
        email: 'test@example.com',
        name: 'Test User',
        plan: 'free',
      });
    });
  });

  describe('Chatbot Creation and Management Flow', () => {
    beforeEach(async () => {
      // Create test user for chatbot operations
      testUser = new User({
        firebaseUid: 'test-firebase-uid',
        email: 'test@example.com',
        name: 'Test User',
        plan: 'free',
      });
      await testUser.save();

      (getAuthenticatedUser as jest.Mock).mockReturnValue(testUser);
    });

    test('should create chatbot with valid authentication', async () => {
      const request = new NextRequest('http://localhost:3000/api/chatbot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-firebase-token',
        },
        body: JSON.stringify({
          name: 'Test Chatbot',
          description: 'A test chatbot for integration testing',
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
      });

      const response = await createChatbotHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(201);
      expect(responseData.success).toBe(true);
      expect(responseData.chatbot).toMatchObject({
        name: 'Test Chatbot',
        description: 'A test chatbot for integration testing',
        originWhitelist: ['https://example.com', 'https://test.com'],
        branding: {
          color: '#3B82F6',
          botName: 'TestBot',
        },
        settings: {
          fallbackThreshold: 0.8,
          tone: 'casual',
        },
        isActive: true,
      });

      // Verify chatbot was saved to database
      const savedChatbot = await Chatbot.findOne({ 
        chatbotId: responseData.chatbot.chatbotId 
      });
      expect(savedChatbot).toBeTruthy();
      expect(savedChatbot?.ownerId.toString()).toBe(testUser._id.toString());
    });

    test('should enforce free plan chatbot limit', async () => {
      // Create existing chatbot for free user
      const existingChatbot = new Chatbot({
        ownerId: testUser._id,
        chatbotId: 'cb_existing123',
        name: 'Existing Chatbot',
        originWhitelist: ['https://existing.com'],
        branding: {
          color: '#3B82F6',
          avatarUrl: '/default-avatar.png',
          botName: 'ExistingBot',
        },
        settings: {
          fallbackThreshold: 0.7,
          tone: 'casual',
        },
        embedKey: 'existing-embed-key',
        isActive: true,
      });
      await existingChatbot.save();

      (UsageTracker.canCreateChatbot as jest.Mock).mockResolvedValue({
        allowed: false,
        upgradeRequired: true,
        reason: 'Free plan allows only 1 chatbot',
        currentUsage: 1,
        limit: 1,
      });

      const request = new NextRequest('http://localhost:3000/api/chatbot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-firebase-token',
        },
        body: JSON.stringify({
          name: 'Second Chatbot',
          originWhitelist: ['https://second.com'],
        }),
      });

      const response = await createChatbotHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(403);
      expect(responseData.error).toBe('Free plan allows only 1 chatbot');
      expect(responseData.upgradeRequired).toBe(true);
    });

    test('should list user chatbots', async () => {
      // Create multiple chatbots for user
      const chatbots = [
        new Chatbot({
          ownerId: testUser._id,
          chatbotId: 'cb_first123',
          name: 'First Chatbot',
          originWhitelist: ['https://first.com'],
          branding: {
            color: '#3B82F6',
            avatarUrl: '/default-avatar.png',
            botName: 'FirstBot',
          },
          settings: {
            fallbackThreshold: 0.7,
            tone: 'casual',
          },
          embedKey: 'first-embed-key',
          isActive: true,
        }),
        new Chatbot({
          ownerId: testUser._id,
          chatbotId: 'cb_second456',
          name: 'Second Chatbot',
          originWhitelist: ['https://second.com'],
          branding: {
            color: '#EF4444',
            avatarUrl: '/default-avatar.png',
            botName: 'SecondBot',
          },
          settings: {
            fallbackThreshold: 0.8,
            tone: 'formal',
          },
          embedKey: 'second-embed-key',
          isActive: false,
        }),
      ];

      for (const chatbot of chatbots) {
        await chatbot.save();
      }

      const request = new NextRequest(`http://localhost:3000/api/chatbot/${testUser._id}`, {
        method: 'GET',
        headers: {
          'Authorization': 'Bearer test-firebase-token',
        },
      });

      const response = await getChatbotsHandler(request, {
        params: { ownerId: testUser._id.toString() }
      });
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
      expect(responseData.chatbots).toHaveLength(2);
      
      const firstChatbot = responseData.chatbots.find((c: any) => c.name === 'First Chatbot');
      expect(firstChatbot.isActive).toBe(true);
      
      const secondChatbot = responseData.chatbots.find((c: any) => c.name === 'Second Chatbot');
      expect(secondChatbot.isActive).toBe(false);
    });

    test('should prevent access to other users chatbots', async () => {
      // Create another user
      const otherUser = new User({
        firebaseUid: 'other-firebase-uid',
        email: 'other@example.com',
        name: 'Other User',
        plan: 'free',
      });
      await otherUser.save();

      const request = new NextRequest(`http://localhost:3000/api/chatbot/${otherUser._id}`, {
        method: 'GET',
        headers: {
          'Authorization': 'Bearer test-firebase-token',
        },
      });

      const response = await getChatbotsHandler(request, {
        params: { ownerId: otherUser._id.toString() }
      });
      const responseData = await response.json();

      expect(response.status).toBe(403);
      expect(responseData.error).toContain('access denied');
    });
  });

  describe('Chatbot Update and Delete Operations', () => {
    beforeEach(async () => {
      // Create test user and chatbot
      testUser = new User({
        firebaseUid: 'test-firebase-uid',
        email: 'test@example.com',
        name: 'Test User',
        plan: 'free',
      });
      await testUser.save();

      testChatbot = new Chatbot({
        ownerId: testUser._id,
        chatbotId: 'cb_test123',
        name: 'Test Chatbot',
        description: 'Original description',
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

      (getAuthenticatedUser as jest.Mock).mockReturnValue(testUser);
    });

    test('should update chatbot with valid authentication', async () => {
      const request = new NextRequest(`http://localhost:3000/api/chatbot/${testUser._id}/${testChatbot.chatbotId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-firebase-token',
        },
        body: JSON.stringify({
          name: 'Updated Chatbot',
          description: 'Updated description',
          originWhitelist: ['https://example.com', 'https://updated.com'],
          branding: {
            color: '#10B981',
            botName: 'UpdatedBot',
          },
          settings: {
            fallbackThreshold: 0.8,
            tone: 'formal',
          },
        }),
      });

      const response = await updateChatbotHandler(request, {
        params: { 
          ownerId: testUser._id.toString(),
          chatbotId: testChatbot.chatbotId 
        }
      });
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
      expect(responseData.chatbot.name).toBe('Updated Chatbot');
      expect(responseData.chatbot.description).toBe('Updated description');
      expect(responseData.chatbot.branding.color).toBe('#10B981');

      // Verify database was updated
      const updatedChatbot = await Chatbot.findById(testChatbot._id);
      expect(updatedChatbot?.name).toBe('Updated Chatbot');
      expect(updatedChatbot?.originWhitelist).toEqual(['https://example.com', 'https://updated.com']);
    });

    test('should validate ownership when updating chatbot', async () => {
      // Create another user
      const otherUser = new User({
        firebaseUid: 'other-firebase-uid',
        email: 'other@example.com',
        name: 'Other User',
        plan: 'free',
      });
      await otherUser.save();

      const request = new NextRequest(`http://localhost:3000/api/chatbot/${otherUser._id}/${testChatbot.chatbotId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-firebase-token',
        },
        body: JSON.stringify({
          name: 'Hacked Chatbot',
        }),
      });

      const response = await updateChatbotHandler(request, {
        params: { 
          ownerId: otherUser._id.toString(),
          chatbotId: testChatbot.chatbotId 
        }
      });
      const responseData = await response.json();

      expect(response.status).toBe(403);
      expect(responseData.error).toContain('access denied');
    });

    test('should delete chatbot with valid authentication', async () => {
      const request = new NextRequest(`http://localhost:3000/api/chatbot/${testUser._id}/${testChatbot.chatbotId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': 'Bearer test-firebase-token',
        },
      });

      const response = await deleteChatbotHandler(request, {
        params: { 
          ownerId: testUser._id.toString(),
          chatbotId: testChatbot.chatbotId 
        }
      });
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
      expect(responseData.message).toContain('deleted');

      // Verify chatbot was deleted from database
      const deletedChatbot = await Chatbot.findById(testChatbot._id);
      expect(deletedChatbot).toBeNull();
    });

    test('should validate ownership when deleting chatbot', async () => {
      // Create another user
      const otherUser = new User({
        firebaseUid: 'other-firebase-uid',
        email: 'other@example.com',
        name: 'Other User',
        plan: 'free',
      });
      await otherUser.save();

      const request = new NextRequest(`http://localhost:3000/api/chatbot/${otherUser._id}/${testChatbot.chatbotId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': 'Bearer test-firebase-token',
        },
      });

      const response = await deleteChatbotHandler(request, {
        params: { 
          ownerId: otherUser._id.toString(),
          chatbotId: testChatbot.chatbotId 
        }
      });
      const responseData = await response.json();

      expect(response.status).toBe(403);
      expect(responseData.error).toContain('access denied');

      // Verify chatbot was not deleted
      const existingChatbot = await Chatbot.findById(testChatbot._id);
      expect(existingChatbot).toBeTruthy();
    });
  });

  describe('Authentication Error Handling', () => {
    test('should handle missing authorization header', async () => {
      const request = new NextRequest('http://localhost:3000/api/chatbot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // No Authorization header
        },
        body: JSON.stringify({
          name: 'Test Chatbot',
          originWhitelist: ['https://example.com'],
        }),
      });

      const response = await createChatbotHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(401);
      expect(responseData.error).toContain('authentication');
    });

    test('should handle invalid Firebase token', async () => {
      (auth.verifyIdToken as jest.Mock).mockRejectedValue(new Error('Token expired'));

      const request = new NextRequest('http://localhost:3000/api/chatbot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer expired-token',
        },
        body: JSON.stringify({
          name: 'Test Chatbot',
          originWhitelist: ['https://example.com'],
        }),
      });

      const response = await createChatbotHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(401);
      expect(responseData.error).toContain('authentication');
    });

    test('should handle user not found in database', async () => {
      // Firebase token is valid but user doesn't exist in our database
      (getAuthenticatedUser as jest.Mock).mockImplementation(() => {
        throw new Error('User not found');
      });

      const request = new NextRequest('http://localhost:3000/api/chatbot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer valid-token',
        },
        body: JSON.stringify({
          name: 'Test Chatbot',
          originWhitelist: ['https://example.com'],
        }),
      });

      const response = await createChatbotHandler(request);
      const responseData = await response.json();

      expect(response.status).toBe(404);
      expect(responseData.error).toContain('User not found');
    });
  });

  describe('Plan-based Feature Restrictions', () => {
    beforeEach(async () => {
      testUser = new User({
        firebaseUid: 'test-firebase-uid',
        email: 'test@example.com',
        name: 'Test User',
        plan: 'free',
      });
      await testUser.save();

      (getAuthenticatedUser as jest.Mock).mockReturnValue(testUser);
    });

    test('should allow pro plan users to create multiple chatbots', async () => {
      // Update user to pro plan
      await User.findByIdAndUpdate(testUser._id, { plan: 'pro' });
      const proUser = await User.findById(testUser._id);
      (getAuthenticatedUser as jest.Mock).mockReturnValue(proUser);

      // Create first chatbot
      const firstRequest = new NextRequest('http://localhost:3000/api/chatbot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-firebase-token',
        },
        body: JSON.stringify({
          name: 'First Chatbot',
          originWhitelist: ['https://first.com'],
        }),
      });

      const firstResponse = await createChatbotHandler(firstRequest);
      expect(firstResponse.status).toBe(201);

      // Create second chatbot (should be allowed for pro users)
      const secondRequest = new NextRequest('http://localhost:3000/api/chatbot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-firebase-token',
        },
        body: JSON.stringify({
          name: 'Second Chatbot',
          originWhitelist: ['https://second.com'],
        }),
      });

      const secondResponse = await createChatbotHandler(secondRequest);
      expect(secondResponse.status).toBe(201);

      // Verify both chatbots exist
      const userChatbots = await Chatbot.find({ ownerId: testUser._id });
      expect(userChatbots).toHaveLength(2);
    });

    test('should validate plan-specific features during updates', async () => {
      // Create chatbot
      testChatbot = new Chatbot({
        ownerId: testUser._id,
        chatbotId: 'cb_test123',
        name: 'Test Chatbot',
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

      // Mock usage tracker to deny advanced features for free plan
      (UsageTracker.canUpdateChatbot as jest.Mock).mockResolvedValue({
        allowed: false,
        upgradeRequired: true,
        reason: 'Advanced branding features require Pro plan',
      });

      const request = new NextRequest(`http://localhost:3000/api/chatbot/${testUser._id}/${testChatbot.chatbotId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-firebase-token',
        },
        body: JSON.stringify({
          branding: {
            avatarUrl: '/custom-avatar.png', // Advanced feature
          },
        }),
      });

      const response = await updateChatbotHandler(request, {
        params: { 
          ownerId: testUser._id.toString(),
          chatbotId: testChatbot.chatbotId 
        }
      });
      const responseData = await response.json();

      expect(response.status).toBe(403);
      expect(responseData.error).toContain('Advanced branding features require Pro plan');
      expect(responseData.upgradeRequired).toBe(true);
    });
  });
});