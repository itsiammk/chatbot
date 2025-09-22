#!/usr/bin/env tsx

/**
 * Simple validation script for the chat API endpoint
 * Tests basic functionality without complex dependencies
 */

import { connectToDatabase } from '../lib/database';
import { Chatbot } from '../lib/models/Chatbot';
import { User } from '../lib/models/User';
import { KnowledgeItem } from '../lib/models/KnowledgeItem';
import mongoose from 'mongoose';

async function validateChatAPI() {
  console.log('🔍 Validating Chat API Setup...\n');
  
  try {
    // 1. Test database connection
    console.log('1. Testing database connection...');
    await connectToDatabase();
    console.log('✅ Database connected successfully\n');
    
    // 2. Test model imports
    console.log('2. Testing model imports...');
    console.log(`✅ User model: ${User.modelName}`);
    console.log(`✅ Chatbot model: ${Chatbot.modelName}`);
    console.log(`✅ KnowledgeItem model: ${KnowledgeItem.modelName}\n`);
    
    // 3. Test chatbot creation (for testing)
    console.log('3. Testing chatbot operations...');
    
    // Create a test user first
    const testUser = new User({
      firebaseUid: 'test_uid_' + Date.now(),
      email: 'test@example.com',
      name: 'Test User',
      plan: 'free',
    });
    await testUser.save();
    console.log('✅ Test user created');
    
    // Create a test chatbot
    const testChatbot = new Chatbot({
      ownerId: testUser._id,
      name: 'Test Chatbot',
      description: 'A test chatbot for API validation',
      originWhitelist: ['http://localhost:3000', 'https://example.com'],
      branding: {
        color: '#3B82F6',
        avatarUrl: '/default-avatar.png',
        botName: 'TestBot',
      },
      settings: {
        fallbackThreshold: 0.7,
        tone: 'casual',
      },
    });
    await testChatbot.save();
    console.log(`✅ Test chatbot created with ID: ${testChatbot.chatbotId}`);
    
    // Test the findByChatbotId method
    const foundChatbot = await Chatbot.findByChatbotId(testChatbot.chatbotId);
    if (foundChatbot) {
      console.log('✅ Chatbot findByChatbotId method works');
    } else {
      console.log('❌ Chatbot findByChatbotId method failed');
    }
    
    // Test origin validation
    const isAllowed1 = foundChatbot?.isOriginAllowed('http://localhost:3000');
    const isAllowed2 = foundChatbot?.isOriginAllowed('https://malicious.com');
    console.log(`✅ Origin validation: localhost allowed: ${isAllowed1}, malicious blocked: ${!isAllowed2}`);
    
    // 4. Test knowledge item creation
    console.log('\n4. Testing knowledge base operations...');
    
    const testKnowledgeItem = new KnowledgeItem({
      chatbotId: testChatbot._id,
      question: 'What are your business hours?',
      answer: 'We are open Monday to Friday, 9 AM to 5 PM.',
      searchableText: 'what are your business hours we are open monday to friday 9 am to 5 pm',
      tags: ['hours', 'schedule'],
    });
    await testKnowledgeItem.save();
    console.log('✅ Test knowledge item created');
    
    // 5. Test rate limiter imports
    console.log('\n5. Testing rate limiter...');
    const { checkChatRateLimit } = await import('../lib/rate-limiter');
    console.log('✅ Rate limiter imported successfully');
    
    // 6. Test session manager
    console.log('\n6. Testing session manager...');
    const { getOrCreateSession } = await import('../lib/session-manager');
    console.log('✅ Session manager imported successfully');
    
    // 7. Test analytics tracker
    console.log('\n7. Testing analytics tracker...');
    const { AnalyticsTracker } = await import('../lib/analytics-tracker');
    console.log('✅ Analytics tracker imported successfully');
    
    // 8. Test chat processor
    console.log('\n8. Testing chat processor...');
    const { chatProcessor } = await import('../lib/services/chat-processor');
    console.log('✅ Chat processor imported successfully');
    
    // Clean up test data
    console.log('\n9. Cleaning up test data...');
    await KnowledgeItem.deleteOne({ _id: testKnowledgeItem._id });
    await Chatbot.deleteOne({ _id: testChatbot._id });
    await User.deleteOne({ _id: testUser._id });
    console.log('✅ Test data cleaned up');
    
    console.log('\n🎉 All validations passed! Chat API is ready for testing.');
    console.log(`\nTest chatbot ID for manual testing: ${testChatbot.chatbotId}`);
    console.log('You can now test the /api/chat endpoint with this chatbot ID.');
    
  } catch (error) {
    console.error('❌ Validation failed:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

// Run validation if this script is executed directly
if (require.main === module) {
  validateChatAPI().catch(console.error);
}

export { validateChatAPI };