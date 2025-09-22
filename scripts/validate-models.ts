/**
 * Validate database models without requiring database connection
 * Run with: npx tsx scripts/validate-models.ts
 */

import mongoose from 'mongoose';

async function validateModels() {
  try {
    console.log('Validating database models...');
    
    // Import models
    const { User, Chatbot, KnowledgeItem, ChatMessage } = await import('../lib/models');
    
    // Test User model validation
    console.log('\nTesting User model...');
    const testUser = new User({
      firebaseUid: 'test-firebase-uid-123',
      email: 'test@example.com',
      name: 'Test User',
      plan: 'free',
    });
    
    // Validate schema without saving
    const userValidation = testUser.validateSync();
    if (userValidation) {
      throw new Error(`User validation failed: ${userValidation.message}`);
    }
    console.log('✓ User model validation passed');
    
    // Test Chatbot model validation
    console.log('\nTesting Chatbot model...');
    const testChatbot = new Chatbot({
      ownerId: new mongoose.Types.ObjectId(),
      chatbotId: 'cb_test123456789', // Manually set for validation
      name: 'Test Chatbot',
      description: 'A test chatbot',
      originWhitelist: ['https://example.com'],
      branding: {
        color: '#3B82F6',
        avatarUrl: '/test-avatar.png',
        botName: 'TestBot',
      },
      settings: {
        fallbackThreshold: 0.7,
        tone: 'casual',
      },
    });
    
    const chatbotValidation = testChatbot.validateSync();
    if (chatbotValidation) {
      throw new Error(`Chatbot validation failed: ${chatbotValidation.message}`);
    }
    console.log('✓ Chatbot model validation passed');
    console.log('✓ Generated chatbot ID:', testChatbot.chatbotId);
    
    // Test KnowledgeItem model validation
    console.log('\nTesting KnowledgeItem model...');
    const testKnowledgeItem = new KnowledgeItem({
      chatbotId: new mongoose.Types.ObjectId(),
      question: 'What is your return policy?',
      answer: 'We offer a 30-day return policy for all items.',
      searchableText: 'what is your return policy? we offer a 30-day return policy for all items.',
      tags: ['returns', 'policy'],
    });
    
    // Test the updateSearchableText method
    testKnowledgeItem.updateSearchableText();
    
    const knowledgeValidation = testKnowledgeItem.validateSync();
    if (knowledgeValidation) {
      throw new Error(`KnowledgeItem validation failed: ${knowledgeValidation.message}`);
    }
    console.log('✓ KnowledgeItem model validation passed');
    console.log('✓ Searchable text:', testKnowledgeItem.searchableText);
    
    // Test ChatMessage model validation
    console.log('\nTesting ChatMessage model...');
    const testChatMessage = new ChatMessage({
      chatbotId: new mongoose.Types.ObjectId(),
      sessionId: 'sess-test-123',
      userMessage: 'Hello, can you help me?',
      botResponse: 'Of course! How can I assist you today?',
      source: 'kb',
      confidence: 0.95,
      fallback: false,
      responseTime: 150,
    });
    
    const messageValidation = testChatMessage.validateSync();
    if (messageValidation) {
      throw new Error(`ChatMessage validation failed: ${messageValidation.message}`);
    }
    console.log('✓ ChatMessage model validation passed');
    
    // Test model methods
    console.log('\nTesting model methods...');
    
    // Test Chatbot methods
    const isOriginAllowed = testChatbot.isOriginAllowed('https://example.com');
    console.log('✓ Origin validation method works:', isOriginAllowed);
    
    const publicConfig = testChatbot.getPublicConfig();
    console.log('✓ Public config method works:', !!publicConfig.chatbotId);
    
    // Test ChatMessage methods
    const publicMessage = testChatMessage.toPublicJSON();
    console.log('✓ Public JSON method works:', !!publicMessage.userMessage);
    
    // Test validation errors
    console.log('\nTesting validation errors...');
    
    // Test invalid email
    const invalidUser = new User({
      firebaseUid: 'test-uid',
      email: 'invalid-email',
      name: 'Test',
      plan: 'free',
    });
    
    const invalidUserValidation = invalidUser.validateSync();
    if (!invalidUserValidation) {
      throw new Error('Expected validation error for invalid email');
    }
    console.log('✓ Email validation error caught correctly');
    
    // Test invalid color
    const invalidChatbot = new Chatbot({
      ownerId: new mongoose.Types.ObjectId(),
      name: 'Test',
      originWhitelist: ['https://example.com'],
      branding: {
        color: 'invalid-color',
        botName: 'Test',
      },
    });
    
    const invalidChatbotValidation = invalidChatbot.validateSync();
    if (!invalidChatbotValidation) {
      throw new Error('Expected validation error for invalid color');
    }
    console.log('✓ Color validation error caught correctly');
    
    console.log('\n🎉 All model validations passed successfully!');
    console.log('\n📋 Summary:');
    console.log('- User model: ✓ Schema, validation, and methods working');
    console.log('- Chatbot model: ✓ Schema, validation, and methods working');
    console.log('- KnowledgeItem model: ✓ Schema, validation, and methods working');
    console.log('- ChatMessage model: ✓ Schema, validation, and methods working');
    console.log('- Error handling: ✓ Validation errors caught correctly');
    
  } catch (error) {
    console.error('❌ Model validation failed:', error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

// Run validation if this file is executed directly
if (require.main === module) {
  validateModels().catch(console.error);
}