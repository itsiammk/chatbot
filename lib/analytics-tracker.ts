import { ChatMessage } from './models/ChatMessage';
import { connectToDatabase } from './database';
import mongoose from 'mongoose';

export interface ChatAnalytics {
  chatbotId: string;
  totalChats: number;
  kbHitRate: number;
  avgConfidence: number;
  avgResponseTime: number;
  fallbackRate: number;
  dailyStats: DailyStats[];
}

export interface DailyStats {
  date: string;
  totalChats: number;
  kbHits: number;
  llmHits: number;
  avgResponseTime: number;
  fallbackCount: number;
}

export interface ConversationSummary {
  sessionId: string;
  messageCount: number;
  firstMessageAt: Date;
  lastMessageAt: Date;
  avgResponseTime: number;
  kbHitRate: number;
  lastUserMessage: string;
  lastBotResponse: string;
}

/**
 * Analytics tracking service for chat conversations
 */
export class AnalyticsTracker {
  /**
   * Get comprehensive analytics for a chatbot
   */
  static async getChatbotAnalytics(
    chatbotId: string,
    days: number = 30
  ): Promise<ChatAnalytics> {
    try {
      await connectToDatabase();
      
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
      
      // Get overall stats
      const overallStats = await ChatMessage.aggregate([
        {
          $match: {
            chatbotId: new mongoose.Types.ObjectId(chatbotId),
            createdAt: { $gte: startDate },
          }
        },
        {
          $group: {
            _id: null,
            totalChats: { $sum: 1 },
            kbHits: { $sum: { $cond: [{ $eq: ['$source', 'kb'] }, 1, 0] } },
            avgConfidence: { $avg: '$confidence' },
            avgResponseTime: { $avg: '$responseTime' },
            fallbackCount: { $sum: { $cond: ['$fallback', 1, 0] } },
          }
        }
      ]);
      
      // Get daily breakdown
      const dailyStats = await ChatMessage.aggregate([
        {
          $match: {
            chatbotId: new mongoose.Types.ObjectId(chatbotId),
            createdAt: { $gte: startDate },
          }
        },
        {
          $group: {
            _id: {
              date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            },
            totalChats: { $sum: 1 },
            kbHits: { $sum: { $cond: [{ $eq: ['$source', 'kb'] }, 1, 0] } },
            llmHits: { $sum: { $cond: [{ $eq: ['$source', 'llm'] }, 1, 0] } },
            avgResponseTime: { $avg: '$responseTime' },
            fallbackCount: { $sum: { $cond: ['$fallback', 1, 0] } },
          }
        },
        { $sort: { '_id.date': 1 } },
      ]);
      
      const stats = overallStats[0] || {
        totalChats: 0,
        kbHits: 0,
        avgConfidence: 0,
        avgResponseTime: 0,
        fallbackCount: 0,
      };
      
      return {
        chatbotId,
        totalChats: stats.totalChats,
        kbHitRate: stats.totalChats > 0 ? stats.kbHits / stats.totalChats : 0,
        avgConfidence: stats.avgConfidence || 0,
        avgResponseTime: stats.avgResponseTime || 0,
        fallbackRate: stats.totalChats > 0 ? stats.fallbackCount / stats.totalChats : 0,
        dailyStats: dailyStats.map(day => ({
          date: day._id.date,
          totalChats: day.totalChats,
          kbHits: day.kbHits,
          llmHits: day.llmHits,
          avgResponseTime: day.avgResponseTime,
          fallbackCount: day.fallbackCount,
        })),
      };
      
    } catch (error) {
      console.error('Error getting chatbot analytics:', error);
      throw error;
    }
  }
  
  /**
   * Get recent conversations for a chatbot
   */
  static async getRecentConversations(
    chatbotId: string,
    limit: number = 20
  ): Promise<ConversationSummary[]> {
    try {
      await connectToDatabase();
      
      const conversations = await ChatMessage.aggregate([
        { $match: { chatbotId: new mongoose.Types.ObjectId(chatbotId) } },
        { $sort: { createdAt: -1 } },
        {
          $group: {
            _id: '$sessionId',
            messageCount: { $sum: 1 },
            firstMessageAt: { $min: '$createdAt' },
            lastMessageAt: { $max: '$createdAt' },
            avgResponseTime: { $avg: '$responseTime' },
            kbHits: { $sum: { $cond: [{ $eq: ['$source', 'kb'] }, 1, 0] } },
            lastUserMessage: { $last: '$userMessage' },
            lastBotResponse: { $last: '$botResponse' },
          }
        },
        {
          $addFields: {
            kbHitRate: { $divide: ['$kbHits', '$messageCount'] },
          }
        },
        { $sort: { lastMessageAt: -1 } },
        { $limit: limit },
      ]);
      
      return conversations.map(conv => ({
        sessionId: conv._id,
        messageCount: conv.messageCount,
        firstMessageAt: conv.firstMessageAt,
        lastMessageAt: conv.lastMessageAt,
        avgResponseTime: conv.avgResponseTime,
        kbHitRate: conv.kbHitRate,
        lastUserMessage: conv.lastUserMessage,
        lastBotResponse: conv.lastBotResponse,
      }));
      
    } catch (error) {
      console.error('Error getting recent conversations:', error);
      throw error;
    }
  }
  
  /**
   * Get conversation details by session ID
   */
  static async getConversationDetails(sessionId: string): Promise<{
    messages: any[];
    summary: {
      messageCount: number;
      duration: number;
      avgResponseTime: number;
      kbHitRate: number;
    };
  }> {
    try {
      await connectToDatabase();
      
      const messages = await ChatMessage.find({ sessionId })
        .sort({ createdAt: 1 })
        .select('userMessage botResponse source confidence responseTime createdAt')
        .lean();
      
      if (messages.length === 0) {
        throw new Error('Conversation not found');
      }
      
      const firstMessage = messages[0];
      const lastMessage = messages[messages.length - 1];
      const duration = lastMessage.createdAt.getTime() - firstMessage.createdAt.getTime();
      
      const kbHits = messages.filter(m => m.source === 'kb').length;
      const avgResponseTime = messages.reduce((sum, m) => sum + m.responseTime, 0) / messages.length;
      
      return {
        messages,
        summary: {
          messageCount: messages.length,
          duration,
          avgResponseTime,
          kbHitRate: kbHits / messages.length,
        },
      };
      
    } catch (error) {
      console.error('Error getting conversation details:', error);
      throw error;
    }
  }
  
  /**
   * Track real-time metrics (for dashboard updates)
   */
  static async getRealTimeMetrics(chatbotId: string): Promise<{
    activeChats: number;
    chatsToday: number;
    avgResponseTimeToday: number;
    kbHitRateToday: number;
  }> {
    try {
      await connectToDatabase();
      
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const todayStats = await ChatMessage.aggregate([
        {
          $match: {
            chatbotId: new mongoose.Types.ObjectId(chatbotId),
            createdAt: { $gte: today },
          }
        },
        {
          $group: {
            _id: null,
            chatsToday: { $sum: 1 },
            kbHits: { $sum: { $cond: [{ $eq: ['$source', 'kb'] }, 1, 0] } },
            avgResponseTime: { $avg: '$responseTime' },
          }
        }
      ]);
      
      // Count active sessions (sessions with activity in last 30 minutes)
      const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
      const activeSessions = await ChatMessage.distinct('sessionId', {
        chatbotId: new mongoose.Types.ObjectId(chatbotId),
        createdAt: { $gte: thirtyMinutesAgo },
      });
      
      const stats = todayStats[0] || {
        chatsToday: 0,
        kbHits: 0,
        avgResponseTime: 0,
      };
      
      return {
        activeChats: activeSessions.length,
        chatsToday: stats.chatsToday,
        avgResponseTimeToday: stats.avgResponseTime,
        kbHitRateToday: stats.chatsToday > 0 ? stats.kbHits / stats.chatsToday : 0,
      };
      
    } catch (error) {
      console.error('Error getting real-time metrics:', error);
      throw error;
    }
  }
  
  /**
   * Export analytics data for external analysis
   */
  static async exportAnalyticsData(
    chatbotId: string,
    startDate: Date,
    endDate: Date,
    format: 'json' | 'csv' = 'json'
  ): Promise<any> {
    try {
      await connectToDatabase();
      
      const messages = await ChatMessage.find({
        chatbotId: new mongoose.Types.ObjectId(chatbotId),
        createdAt: { $gte: startDate, $lte: endDate },
      })
      .select('sessionId userMessage botResponse source confidence responseTime fallback createdAt')
      .sort({ createdAt: 1 })
      .lean();
      
      if (format === 'csv') {
        // Convert to CSV format
        const csvHeaders = [
          'Date',
          'Session ID',
          'User Message',
          'Bot Response',
          'Source',
          'Confidence',
          'Response Time (ms)',
          'Fallback',
        ];
        
        const csvRows = messages.map(msg => [
          msg.createdAt.toISOString(),
          msg.sessionId,
          `"${msg.userMessage.replace(/"/g, '""')}"`,
          `"${msg.botResponse.replace(/"/g, '""')}"`,
          msg.source,
          msg.confidence || '',
          msg.responseTime,
          msg.fallback,
        ]);
        
        return [csvHeaders, ...csvRows].map(row => row.join(',')).join('\n');
      }
      
      return messages;
      
    } catch (error) {
      console.error('Error exporting analytics data:', error);
      throw error;
    }
  }
}