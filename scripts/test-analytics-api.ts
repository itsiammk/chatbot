/**
 * Test script for Analytics API
 * This script tests the analytics endpoint functionality
 */

import { connectToDatabase } from '../lib/database';
import { ChatMessage } from '../lib/models/ChatMessage';
import { Chatbot } from '../lib/models/Chatbot';
import { User } from '../lib/models/User';
import mongoose from 'mongoose';

async function testAnalyticsAPI() {
  try {
    console.log('🔌 Connecting to database...');
    await connectToDatabase();

    // Find a test user and chatbot
    const testUser = await User.findOne().limit(1);
    if (!testUser) {
      console.log('❌ No test user found. Please create a user first.');
      return;
    }

    const testChatbot = await Chatbot.findOne({ ownerId: testUser._id }).limit(1);
    if (!testChatbot) {
      console.log('❌ No test chatbot found. Please create a chatbot first.');
      return;
    }

    console.log(`📊 Testing analytics for chatbot: ${testChatbot.name} (${testChatbot.chatbotId})`);

    // Check if we have any chat messages
    const messageCount = await ChatMessage.countDocuments({ chatbotId: testChatbot._id });
    console.log(`💬 Found ${messageCount} chat messages for this chatbot`);

    if (messageCount === 0) {
      console.log('📝 Creating sample chat messages for testing...');
      
      // Create sample messages with different sources and dates
      const sampleMessages = [
        {
          chatbotId: testChatbot._id,
          sessionId: 'test-session-1',
          userMessage: 'What are your business hours?',
          botResponse: 'We are open Monday to Friday, 9 AM to 5 PM.',
          source: 'kb' as const,
          confidence: 0.95,
          fallback: false,
          responseTime: 150,
          createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
        },
        {
          chatbotId: testChatbot._id,
          sessionId: 'test-session-2',
          userMessage: 'Tell me about your company culture',
          botResponse: 'Our company values innovation, collaboration, and customer success.',
          source: 'llm' as const,
          confidence: 0.7,
          fallback: true,
          responseTime: 2500,
          metadata: { geminiTokensUsed: 45 },
          createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
        },
        {
          chatbotId: testChatbot._id,
          sessionId: 'test-session-3',
          userMessage: 'How do I contact support?',
          botResponse: 'You can reach our support team at support@company.com or call 1-800-SUPPORT.',
          source: 'kb' as const,
          confidence: 0.9,
          fallback: false,
          responseTime: 200,
          createdAt: new Date(), // Today
        },
        {
          chatbotId: testChatbot._id,
          sessionId: 'test-session-4',
          userMessage: 'What is the meaning of life?',
          botResponse: 'I can help you with questions about our products and services.',
          source: 'llm' as const,
          confidence: 0.3,
          fallback: true,
          responseTime: 1800,
          metadata: { geminiTokensUsed: 32 },
          createdAt: new Date(), // Today
        }
      ];

      await ChatMessage.insertMany(sampleMessages);
      console.log('✅ Created sample chat messages');
    }

    // Test analytics aggregation functions
    console.log('\n📈 Testing analytics aggregation...');
    
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - 7 * 24 * 60 * 60 * 1000); // 7 days ago

    // Test daily stats
    const dailyStats = await ChatMessage.aggregate([
      {
        $match: {
          chatbotId: testChatbot._id,
          createdAt: { $gte: startDate, $lte: endDate }
        }
      },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }
          },
          totalChats: { $sum: 1 },
          kbResponses: { $sum: { $cond: [{ $eq: ['$source', 'kb'] }, 1, 0] } },
          llmResponses: { $sum: { $cond: [{ $eq: ['$source', 'llm'] }, 1, 0] } },
          fallbackCount: { $sum: { $cond: ['$fallback', 1, 0] } },
          avgResponseTime: { $avg: '$responseTime' }
        }
      },
      { $sort: { '_id.date': 1 } }
    ]);

    console.log('📅 Daily Stats:', JSON.stringify(dailyStats, null, 2));

    // Test total stats
    const totalStats = await ChatMessage.aggregate([
      {
        $match: {
          chatbotId: testChatbot._id,
          createdAt: { $gte: startDate, $lte: endDate }
        }
      },
      {
        $group: {
          _id: null,
          totalChats: { $sum: 1 },
          uniqueSessions: { $addToSet: '$sessionId' },
          kbResponses: { $sum: { $cond: [{ $eq: ['$source', 'kb'] }, 1, 0] } },
          llmResponses: { $sum: { $cond: [{ $eq: ['$source', 'llm'] }, 1, 0] } },
          fallbackCount: { $sum: { $cond: ['$fallback', 1, 0] } },
          avgResponseTime: { $avg: '$responseTime' },
          totalTokensUsed: { $sum: '$metadata.geminiTokensUsed' }
        }
      },
      {
        $project: {
          _id: 0,
          totalChats: 1,
          uniqueSessions: { $size: '$uniqueSessions' },
          kbResponses: 1,
          llmResponses: 1,
          fallbackCount: 1,
          fallbackRate: { 
            $cond: [
              { $eq: ['$totalChats', 0] },
              0,
              { $divide: ['$fallbackCount', '$totalChats'] }
            ]
          },
          avgResponseTime: { $round: ['$avgResponseTime', 0] },
          totalTokensUsed: { $ifNull: ['$totalTokensUsed', 0] }
        }
      }
    ]);

    console.log('📊 Total Stats:', JSON.stringify(totalStats[0] || {}, null, 2));

    // Test source breakdown
    const sourceBreakdown = await ChatMessage.aggregate([
      {
        $match: {
          chatbotId: testChatbot._id,
          createdAt: { $gte: startDate, $lte: endDate }
        }
      },
      {
        $group: {
          _id: '$source',
          count: { $sum: 1 },
          avgResponseTime: { $avg: '$responseTime' }
        }
      },
      { $sort: { count: -1 } }
    ]);

    console.log('🎯 Source Breakdown:', JSON.stringify(sourceBreakdown, null, 2));

    console.log('\n✅ Analytics API test completed successfully!');
    console.log(`\n🔗 You can now test the API endpoint at:`);
    console.log(`GET /api/analytics/${testChatbot.chatbotId}?period=7`);

  } catch (error) {
    console.error('❌ Analytics API test failed:', error);
  } finally {
    await mongoose.disconnect();
  }
}

// Run the test
testAnalyticsAPI().catch(console.error);