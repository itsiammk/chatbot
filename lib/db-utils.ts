/**
 * Database utility functions for common operations
 */

import mongoose from 'mongoose';
import { User, Chatbot, KnowledgeItem, ChatMessage } from './models';
import type { IUser, IChatbot, IKnowledgeItem, IChatMessage } from './models';

export class DatabaseUtils {
  /**
   * User utilities
   */
  static async createUser(userData: {
    firebaseUid: string;
    email: string;
    name: string;
    plan?: 'free' | 'pro' | 'enterprise';
  }): Promise<IUser> {
    const user = new User(userData);
    return await user.save();
  }

  static async findUserByFirebaseUid(firebaseUid: string): Promise<IUser | null> {
    return await User.findByFirebaseUid(firebaseUid);
  }

  static async findUserByEmail(email: string): Promise<IUser | null> {
    return await User.findByEmail(email);
  }

  static async updateUserPlan(userId: string, plan: 'free' | 'pro' | 'enterprise'): Promise<IUser | null> {
    return await User.findByIdAndUpdate(userId, { plan }, { new: true });
  }

  /**
   * Chatbot utilities
   */
  static async createChatbot(chatbotData: {
    ownerId: string;
    name: string;
    description?: string;
    originWhitelist: string[];
    branding?: {
      color?: string;
      avatarUrl?: string;
      botName?: string;
    };
    settings?: {
      fallbackThreshold?: number;
      tone?: 'formal' | 'casual' | 'playful';
    };
  }): Promise<IChatbot> {
    const chatbot = new Chatbot(chatbotData);
    return await chatbot.save();
  }

  static async findChatbotsByOwner(ownerId: string): Promise<IChatbot[]> {
    return await Chatbot.findByOwner(ownerId);
  }

  static async findChatbotById(chatbotId: string): Promise<IChatbot | null> {
    return await Chatbot.findByChatbotId(chatbotId);
  }

  static async findActiveChatbotById(chatbotId: string): Promise<IChatbot | null> {
    return await Chatbot.findActiveByChatbotId(chatbotId);
  }

  static async updateChatbotStatus(chatbotId: string, isActive: boolean): Promise<IChatbot | null> {
    return await Chatbot.findOneAndUpdate(
      { chatbotId },
      { isActive },
      { new: true }
    );
  }

  static async deleteChatbot(chatbotId: string, ownerId: string): Promise<boolean> {
    const result = await Chatbot.findOneAndDelete({ chatbotId, ownerId });
    if (result) {
      // Also delete associated knowledge items and chat messages
      await KnowledgeItem.deleteMany({ chatbotId: result._id });
      await ChatMessage.deleteMany({ chatbotId: result._id });
      return true;
    }
    return false;
  }

  /**
   * Knowledge base utilities
   */
  static async addKnowledgeItem(itemData: {
    chatbotId: string;
    question: string;
    answer: string;
    tags?: string[];
  }): Promise<IKnowledgeItem> {
    const chatbot = await Chatbot.findByChatbotId(itemData.chatbotId);
    if (!chatbot) {
      throw new Error('Chatbot not found');
    }

    const knowledgeItem = new KnowledgeItem({
      ...itemData,
      chatbotId: chatbot._id,
    });
    return await knowledgeItem.save();
  }

  static async findKnowledgeItems(
    chatbotId: string,
    options: {
      page?: number;
      limit?: number;
      search?: string;
      tags?: string[];
    } = {}
  ): Promise<{ items: IKnowledgeItem[]; total: number }> {
    const chatbot = await Chatbot.findByChatbotId(chatbotId);
    if (!chatbot) {
      throw new Error('Chatbot not found');
    }

    const items = await KnowledgeItem.findByChatbot(chatbot._id.toString(), options);
    const total = await KnowledgeItem.countByChatbot(chatbot._id.toString());
    
    return { items, total };
  }

  static async searchKnowledgeBase(
    chatbotId: string,
    searchText: string,
    limit: number = 5
  ): Promise<IKnowledgeItem[]> {
    const chatbot = await Chatbot.findByChatbotId(chatbotId);
    if (!chatbot) {
      throw new Error('Chatbot not found');
    }

    return await KnowledgeItem.searchByText(chatbot._id.toString(), searchText, limit);
  }

  static async updateKnowledgeItem(
    itemId: string,
    updates: {
      question?: string;
      answer?: string;
      tags?: string[];
    }
  ): Promise<IKnowledgeItem | null> {
    return await KnowledgeItem.findByIdAndUpdate(itemId, updates, { new: true });
  }

  static async deleteKnowledgeItem(itemId: string): Promise<boolean> {
    const result = await KnowledgeItem.findByIdAndDelete(itemId);
    return !!result;
  }

  static async bulkImportKnowledge(
    chatbotId: string,
    items: Array<{
      question: string;
      answer: string;
      tags?: string[];
    }>
  ): Promise<{ success: number; failed: number; errors: string[] }> {
    const chatbot = await Chatbot.findByChatbotId(chatbotId);
    if (!chatbot) {
      throw new Error('Chatbot not found');
    }

    let success = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const item of items) {
      try {
        await this.addKnowledgeItem({
          chatbotId,
          ...item,
        });
        success++;
      } catch (error) {
        failed++;
        errors.push(`Failed to import "${item.question}": ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return { success, failed, errors };
  }

  /**
   * Chat message utilities
   */
  static async saveChatMessage(messageData: {
    chatbotId: string;
    sessionId: string;
    userMessage: string;
    botResponse: string;
    source: 'kb' | 'llm' | 'mixed';
    confidence?: number;
    fallback?: boolean;
    responseTime: number;
    metadata?: {
      knowledgeItemIds?: string[];
      geminiTokensUsed?: number;
      userAgent?: string;
      ipAddress?: string;
    };
  }): Promise<IChatMessage> {
    const chatbot = await Chatbot.findByChatbotId(messageData.chatbotId);
    if (!chatbot) {
      throw new Error('Chatbot not found');
    }

    const chatMessage = new ChatMessage({
      ...messageData,
      chatbotId: chatbot._id,
      metadata: messageData.metadata ? {
        ...messageData.metadata,
        knowledgeItemIds: messageData.metadata.knowledgeItemIds?.map(id => new mongoose.Types.ObjectId(id)),
      } : undefined,
    });

    return await chatMessage.save();
  }

  static async getChatHistory(
    chatbotId: string,
    options: {
      page?: number;
      limit?: number;
      sessionId?: string;
    } = {}
  ): Promise<{ messages: IChatMessage[]; total: number }> {
    const chatbot = await Chatbot.findByChatbotId(chatbotId);
    if (!chatbot) {
      throw new Error('Chatbot not found');
    }

    const messages = await ChatMessage.findByChatbot(chatbot._id.toString(), options);
    const total = await ChatMessage.countByChatbot(chatbot._id.toString());
    
    return { messages, total };
  }

  static async getSessionMessages(sessionId: string): Promise<IChatMessage[]> {
    return await ChatMessage.findBySession(sessionId);
  }

  static async getRecentConversations(chatbotId: string, limit: number = 20) {
    const chatbot = await Chatbot.findByChatbotId(chatbotId);
    if (!chatbot) {
      throw new Error('Chatbot not found');
    }

    return await ChatMessage.getRecentConversations(chatbot._id.toString(), limit);
  }

  static async getChatAnalytics(
    chatbotId: string,
    startDate: Date,
    endDate: Date
  ) {
    const chatbot = await Chatbot.findByChatbotId(chatbotId);
    if (!chatbot) {
      throw new Error('Chatbot not found');
    }

    return await ChatMessage.getAnalytics(chatbot._id.toString(), startDate, endDate);
  }

  /**
   * General utilities
   */
  static async getStats(ownerId: string) {
    const chatbots = await Chatbot.find({ ownerId });
    const chatbotIds = chatbots.map(c => c._id);

    const [
      totalKnowledgeItems,
      totalChatMessages,
      activeChatbots,
    ] = await Promise.all([
      KnowledgeItem.countDocuments({ chatbotId: { $in: chatbotIds } }),
      ChatMessage.countDocuments({ chatbotId: { $in: chatbotIds } }),
      Chatbot.countDocuments({ ownerId, isActive: true }),
    ]);

    return {
      totalChatbots: chatbots.length,
      activeChatbots,
      totalKnowledgeItems,
      totalChatMessages,
      chatbots: chatbots.map(c => ({
        id: c.chatbotId,
        name: c.name,
        isActive: c.isActive,
        createdAt: c.createdAt,
      })),
    };
  }

  static async cleanupOldData(daysOld: number = 90) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    const result = await ChatMessage.deleteMany({
      createdAt: { $lt: cutoffDate },
    });

    return {
      deletedMessages: result.deletedCount,
      cutoffDate,
    };
  }

  /**
   * Health check utilities
   */
  static async healthCheck() {
    try {
      // Test database connection
      const dbState = mongoose.connection.readyState;
      const isConnected = dbState === 1;

      if (!isConnected) {
        throw new Error('Database not connected');
      }

      // Test basic operations
      const [userCount, chatbotCount, knowledgeCount, messageCount] = await Promise.all([
        User.countDocuments(),
        Chatbot.countDocuments(),
        KnowledgeItem.countDocuments(),
        ChatMessage.countDocuments(),
      ]);

      return {
        status: 'healthy',
        database: {
          connected: isConnected,
          state: ['disconnected', 'connected', 'connecting', 'disconnecting'][dbState] || 'unknown',
        },
        collections: {
          users: userCount,
          chatbots: chatbotCount,
          knowledgeItems: knowledgeCount,
          chatMessages: messageCount,
        },
        timestamp: new Date(),
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date(),
      };
    }
  }
}