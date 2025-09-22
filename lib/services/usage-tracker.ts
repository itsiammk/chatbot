import mongoose from 'mongoose';
import { User } from '../models/User';
import { Chatbot } from '../models/Chatbot';
import { ChatMessage } from '../models/ChatMessage';
import { KnowledgeItem } from '../models/KnowledgeItem';
import { plans } from '../config';

export interface UsageStats {
  chatbots: number;
  knowledgeItems: number;
  chatsThisMonth: number;
  geminiCallsThisMonth: number;
  geminiTokensThisMonth: number;
  estimatedCostThisMonth: number;
}

export interface PlanLimits {
  maxChatbots: number;
  maxKnowledgeItems: number;
  maxChatsPerMonth: number;
  geminiCallsPerMonth: number;
}

export interface UsageCheckResult {
  allowed: boolean;
  reason?: string;
  upgradeRequired?: boolean;
  currentUsage?: number;
  limit?: number;
}

/**
 * Usage tracking and quota enforcement service
 */
export class UsageTracker {
  /**
   * Get current usage statistics for a user
   */
  static async getUserUsage(userId: string): Promise<UsageStats> {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);
    
    const endOfMonth = new Date(startOfMonth);
    endOfMonth.setMonth(endOfMonth.getMonth() + 1);

    try {
      // Get user's chatbots
      const chatbots = await Chatbot.find({ ownerId: userId });
      const chatbotIds = chatbots.map(c => c._id);

      // Count knowledge items across all chatbots
      const knowledgeItemsCount = await KnowledgeItem.countDocuments({
        chatbotId: { $in: chatbotIds }
      });

      // Get chat statistics for this month
      const chatStats = await ChatMessage.aggregate([
        {
          $match: {
            chatbotId: { $in: chatbotIds },
            createdAt: { $gte: startOfMonth, $lt: endOfMonth }
          }
        },
        {
          $group: {
            _id: null,
            totalChats: { $sum: 1 },
            geminiCalls: {
              $sum: {
                $cond: [
                  { $in: ['$source', ['llm', 'mixed']] },
                  1,
                  0
                ]
              }
            },
            totalTokens: {
              $sum: {
                $ifNull: ['$metadata.geminiTokensUsed', 0]
              }
            }
          }
        }
      ]);

      const stats = chatStats[0] || {
        totalChats: 0,
        geminiCalls: 0,
        totalTokens: 0
      };

      // Estimate cost based on Gemini pricing (approximate)
      // Gemini 1.5 Flash: $0.075 per 1M input tokens, $0.30 per 1M output tokens
      // Assuming average 50/50 split for estimation
      const estimatedCost = (stats.totalTokens * 0.0001875) / 1000; // Convert to dollars

      return {
        chatbots: chatbots.length,
        knowledgeItems: knowledgeItemsCount,
        chatsThisMonth: stats.totalChats,
        geminiCallsThisMonth: stats.geminiCalls,
        geminiTokensThisMonth: stats.totalTokens,
        estimatedCostThisMonth: estimatedCost,
      };
    } catch (error) {
      console.error('Error getting user usage:', error);
      return {
        chatbots: 0,
        knowledgeItems: 0,
        chatsThisMonth: 0,
        geminiCallsThisMonth: 0,
        geminiTokensThisMonth: 0,
        estimatedCostThisMonth: 0,
      };
    }
  }

  /**
   * Get plan limits for a user
   */
  static getPlanLimits(plan: string): PlanLimits {
    const planConfig = plans[plan as keyof typeof plans] || plans.free;
    
    return {
      maxChatbots: planConfig.maxChatbots,
      maxKnowledgeItems: planConfig.maxKnowledgeItems,
      maxChatsPerMonth: planConfig.maxChatsPerMonth,
      geminiCallsPerMonth: planConfig.geminiCallsPerMonth,
    };
  }

  /**
   * Check if user can create a new chatbot
   */
  static async canCreateChatbot(userId: string): Promise<UsageCheckResult> {
    try {
      const user = await User.findById(userId);
      if (!user) {
        return { allowed: false, reason: 'User not found' };
      }

      const limits = this.getPlanLimits(user.plan);
      
      // Unlimited for enterprise
      if (limits.maxChatbots === -1) {
        return { allowed: true };
      }

      const usage = await this.getUserUsage(userId);
      
      if (usage.chatbots >= limits.maxChatbots) {
        return {
          allowed: false,
          reason: `Plan limit reached: ${limits.maxChatbots} chatbot(s) maximum`,
          upgradeRequired: true,
          currentUsage: usage.chatbots,
          limit: limits.maxChatbots,
        };
      }

      return { allowed: true };
    } catch (error) {
      console.error('Error checking chatbot creation:', error);
      return { allowed: false, reason: 'Error checking limits' };
    }
  }

  /**
   * Check if user can add knowledge items
   */
  static async canAddKnowledgeItems(userId: string, itemCount: number = 1): Promise<UsageCheckResult> {
    try {
      const user = await User.findById(userId);
      if (!user) {
        return { allowed: false, reason: 'User not found' };
      }

      const limits = this.getPlanLimits(user.plan);
      
      // Unlimited for enterprise
      if (limits.maxKnowledgeItems === -1) {
        return { allowed: true };
      }

      const usage = await this.getUserUsage(userId);
      
      if (usage.knowledgeItems + itemCount > limits.maxKnowledgeItems) {
        return {
          allowed: false,
          reason: `Plan limit reached: ${limits.maxKnowledgeItems} knowledge items maximum`,
          upgradeRequired: true,
          currentUsage: usage.knowledgeItems,
          limit: limits.maxKnowledgeItems,
        };
      }

      return { allowed: true };
    } catch (error) {
      console.error('Error checking knowledge item limits:', error);
      return { allowed: false, reason: 'Error checking limits' };
    }
  }

  /**
   * Check if user can make more chat requests this month
   */
  static async canMakeChat(userId: string): Promise<UsageCheckResult> {
    try {
      const user = await User.findById(userId);
      if (!user) {
        return { allowed: false, reason: 'User not found' };
      }

      const limits = this.getPlanLimits(user.plan);
      
      // Unlimited for enterprise
      if (limits.maxChatsPerMonth === -1) {
        return { allowed: true };
      }

      const usage = await this.getUserUsage(userId);
      
      if (usage.chatsThisMonth >= limits.maxChatsPerMonth) {
        return {
          allowed: false,
          reason: `Monthly chat limit reached: ${limits.maxChatsPerMonth} chats maximum`,
          upgradeRequired: true,
          currentUsage: usage.chatsThisMonth,
          limit: limits.maxChatsPerMonth,
        };
      }

      return { allowed: true };
    } catch (error) {
      console.error('Error checking chat limits:', error);
      return { allowed: false, reason: 'Error checking limits' };
    }
  }

  /**
   * Check if user can make Gemini API calls
   */
  static async canUseGemini(userId: string): Promise<UsageCheckResult> {
    try {
      const user = await User.findById(userId);
      if (!user) {
        return { allowed: false, reason: 'User not found' };
      }

      const limits = this.getPlanLimits(user.plan);
      
      // Unlimited for enterprise
      if (limits.geminiCallsPerMonth === -1) {
        return { allowed: true };
      }

      const usage = await this.getUserUsage(userId);
      
      if (usage.geminiCallsThisMonth >= limits.geminiCallsPerMonth) {
        return {
          allowed: false,
          reason: `Monthly Gemini API limit reached: ${limits.geminiCallsPerMonth} calls maximum`,
          upgradeRequired: true,
          currentUsage: usage.geminiCallsThisMonth,
          limit: limits.geminiCallsPerMonth,
        };
      }

      return { allowed: true };
    } catch (error) {
      console.error('Error checking Gemini limits:', error);
      return { allowed: false, reason: 'Error checking limits' };
    }
  }

  /**
   * Track Gemini API usage
   */
  static async trackGeminiUsage(
    chatbotId: string,
    tokensUsed: number,
    cost?: number
  ): Promise<void> {
    try {
      // This could be expanded to store detailed usage logs
      // For now, we rely on the ChatMessage metadata to track usage
      console.log('Gemini usage tracked:', {
        chatbotId,
        tokensUsed,
        cost,
        timestamp: new Date(),
      });
    } catch (error) {
      console.error('Error tracking Gemini usage:', error);
    }
  }

  /**
   * Get usage percentage for display
   */
  static async getUsagePercentages(userId: string): Promise<{
    chatbots: number;
    knowledgeItems: number;
    chatsThisMonth: number;
    geminiCallsThisMonth: number;
  }> {
    try {
      const user = await User.findById(userId);
      if (!user) {
        return { chatbots: 0, knowledgeItems: 0, chatsThisMonth: 0, geminiCallsThisMonth: 0 };
      }

      const usage = await this.getUserUsage(userId);
      const limits = this.getPlanLimits(user.plan);

      const calculatePercentage = (current: number, limit: number): number => {
        if (limit === -1) return 0; // Unlimited
        return Math.min(100, Math.round((current / limit) * 100));
      };

      return {
        chatbots: calculatePercentage(usage.chatbots, limits.maxChatbots),
        knowledgeItems: calculatePercentage(usage.knowledgeItems, limits.maxKnowledgeItems),
        chatsThisMonth: calculatePercentage(usage.chatsThisMonth, limits.maxChatsPerMonth),
        geminiCallsThisMonth: calculatePercentage(usage.geminiCallsThisMonth, limits.geminiCallsPerMonth),
      };
    } catch (error) {
      console.error('Error calculating usage percentages:', error);
      return { chatbots: 0, knowledgeItems: 0, chatsThisMonth: 0, geminiCallsThisMonth: 0 };
    }
  }

  /**
   * Get upgrade recommendations based on usage
   */
  static async getUpgradeRecommendations(userId: string): Promise<{
    shouldUpgrade: boolean;
    reasons: string[];
    recommendedPlan: string;
  }> {
    try {
      const user = await User.findById(userId);
      if (!user) {
        return { shouldUpgrade: false, reasons: [], recommendedPlan: 'pro' };
      }

      if (user.plan === 'enterprise') {
        return { shouldUpgrade: false, reasons: [], recommendedPlan: 'enterprise' };
      }

      const percentages = await this.getUsagePercentages(userId);
      const reasons: string[] = [];
      let shouldUpgrade = false;

      // Check if any usage is above 80%
      if (percentages.chatbots > 80) {
        reasons.push('Approaching chatbot limit');
        shouldUpgrade = true;
      }

      if (percentages.knowledgeItems > 80) {
        reasons.push('Approaching knowledge base limit');
        shouldUpgrade = true;
      }

      if (percentages.chatsThisMonth > 80) {
        reasons.push('Approaching monthly chat limit');
        shouldUpgrade = true;
      }

      if (percentages.geminiCallsThisMonth > 80) {
        reasons.push('Approaching AI response limit');
        shouldUpgrade = true;
      }

      const recommendedPlan = user.plan === 'free' ? 'pro' : 'enterprise';

      return {
        shouldUpgrade,
        reasons,
        recommendedPlan,
      };
    } catch (error) {
      console.error('Error getting upgrade recommendations:', error);
      return { shouldUpgrade: false, reasons: [], recommendedPlan: 'pro' };
    }
  }
}