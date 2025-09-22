/**
 * Database initialization script
 * Sets up indexes and ensures database is properly configured
 */

import mongoose from 'mongoose';
import { connectToDatabase } from './database';
import { User, Chatbot, KnowledgeItem, ChatMessage } from './models';

export async function initializeDatabase() {
  try {
    console.log('Initializing database...');
    
    // Connect to database
    await connectToDatabase();
    
    // Ensure indexes are created
    console.log('Creating database indexes...');
    
    // User indexes
    await User.collection.createIndex({ firebaseUid: 1 }, { unique: true });
    await User.collection.createIndex({ email: 1 }, { unique: true });
    await User.collection.createIndex({ createdAt: -1 });
    
    // Chatbot indexes
    await Chatbot.collection.createIndex({ ownerId: 1 });
    await Chatbot.collection.createIndex({ chatbotId: 1 }, { unique: true });
    await Chatbot.collection.createIndex({ ownerId: 1, isActive: 1 });
    await Chatbot.collection.createIndex({ createdAt: -1 });
    
    // KnowledgeItem indexes
    await KnowledgeItem.collection.createIndex({ chatbotId: 1, searchableText: 'text' });
    await KnowledgeItem.collection.createIndex({ chatbotId: 1, updatedAt: -1 });
    await KnowledgeItem.collection.createIndex({ chatbotId: 1, tags: 1 });
    await KnowledgeItem.collection.createIndex({ createdAt: -1 });
    
    // ChatMessage indexes
    await ChatMessage.collection.createIndex({ chatbotId: 1, createdAt: -1 });
    await ChatMessage.collection.createIndex({ sessionId: 1, createdAt: -1 });
    await ChatMessage.collection.createIndex({ chatbotId: 1, source: 1, createdAt: -1 });
    await ChatMessage.collection.createIndex({ createdAt: -1 });
    
    console.log('✓ Database indexes created successfully');
    
    // Verify collections exist
    const collections = await mongoose.connection.db.listCollections().toArray();
    const collectionNames = collections.map(c => c.name);
    
    console.log('Available collections:', collectionNames);
    
    // Test basic operations
    console.log('Testing database operations...');
    
    // Test User operations
    const testUser = await User.findOne().limit(1);
    console.log('✓ User collection accessible');
    
    // Test Chatbot operations
    const testChatbot = await Chatbot.findOne().limit(1);
    console.log('✓ Chatbot collection accessible');
    
    // Test KnowledgeItem operations
    const testKnowledge = await KnowledgeItem.findOne().limit(1);
    console.log('✓ KnowledgeItem collection accessible');
    
    // Test ChatMessage operations
    const testMessage = await ChatMessage.findOne().limit(1);
    console.log('✓ ChatMessage collection accessible');
    
    console.log('🎉 Database initialization completed successfully!');
    
    return {
      success: true,
      collections: collectionNames,
      indexes: {
        users: await User.collection.getIndexes(),
        chatbots: await Chatbot.collection.getIndexes(),
        knowledgeItems: await KnowledgeItem.collection.getIndexes(),
        chatMessages: await ChatMessage.collection.getIndexes(),
      }
    };
    
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
    throw error;
  }
}

export async function dropDatabase() {
  try {
    console.log('Dropping database...');
    await connectToDatabase();
    await mongoose.connection.db.dropDatabase();
    console.log('✓ Database dropped successfully');
  } catch (error) {
    console.error('❌ Failed to drop database:', error);
    throw error;
  }
}

export async function resetDatabase() {
  try {
    console.log('Resetting database...');
    await dropDatabase();
    await initializeDatabase();
    console.log('✓ Database reset completed');
  } catch (error) {
    console.error('❌ Database reset failed:', error);
    throw error;
  }
}

// Run initialization if this file is executed directly
if (require.main === module) {
  initializeDatabase()
    .then(() => {
      console.log('Database initialization script completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Database initialization script failed:', error);
      process.exit(1);
    });
}