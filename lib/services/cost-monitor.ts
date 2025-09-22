import mongoose from 'mongoose';
import { ChatMessage } from '../models/ChatMessage';
import { Chatbot } from '../models/Chatbot';
import { User } from '../models/User';

export interface CostBreakdown {
  totalCost: number;
  inputTokensCost: number;
  outputTokensCost: number;
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  apiCalls: number;
}

export interface UserCostSummary {
  userId: string;
  plan: string;
  thisMonth: CostBreakdown;
  lastMonth: CostBreakdown;
  yearToDate: CostBreakdown;
  projectedMonthly: number;
  costPerChat: number;
}

/**
 * Cost monitoring service for Gemini API usage
 */
export class CostMonitor {
  // Gemini 1.5 Flash pricing (as of 2024)
  private static readonly PRICING = {
    INPUT_TOKENS_PER_MILLION: 0.075, // $0.075 per 1M input tokens
    OUTPUT_TOKENS_PER_MILLION: 0.30, // $0.30 per 1M output tokens
  };

  /**
   * Calculate cost for token usage
   */
  static calculateTokenCost(inputTokens: number, outputTokens: number): CostBreakdown {
    const inputCost = (inputTokens / 1_000_000) * this.PRICING.INPUT_TOKENS_PER_MILLION;
    const outputCost = (outputTokens / 1_000_000) * this.PRICING.OUTPUT_TOKENS_PER_MILLION;
    
    return {
      totalCost: inputCost + outputCost,
      inputTokensCost: inputCost,
      outputTokensCost: outputCost,
      totalTokens: inputTokens + outputTokens,
      inputTokens,
      outputTokens,
      apiCalls: 1,
    };
  }

  /**
   * Get cost breakdown for a date range
   */
  static async getCostBreakdown(
    userId: string,
    startDate: Date,
    endDate: Date
  ): Promise<CostBreakdown> {
    try {
      // Get user's chatbots
      const chatbots = await Chatbot.find({ ownerId: userId });
      const chatbotIds = chatbots.map(c => c._id);

      // Aggregate Gemini usage from chat messages
      const results = await ChatMessage.aggregate([
        {
          $match: {
            chatbotId: { $in: chatbotIds },
            createdAt: { $gte: startDate, $lte: endDate },
            source: { $in: ['llm', 'mixed'] }, // Only Gemini calls
            'metadata.geminiTokensUsed': { $exists: true, $gt: 0 }
          }
        },
        {
          $group: {
            _id: null,
            totalTokens: { $sum: '$metadata.geminiTokensUsed' },
            apiCalls: { $sum: 1 },
            // Estimate input/output split (60/40 is typical for chat)
            estimatedInputTokens: { $sum: { $multiply: ['$metadata.geminiTokensUsed', 0.6] } },
            estimatedOutputTokens: { $sum: { $multiply: ['$metadata.geminiTokensUsed', 0.4] } },
          }
        }
      ]);

      if (!results.length) {
        return {
          totalCost: 0,
          inputTokensCost: 0,
          outputTokensCost: 0,
          totalTokens: 0,
          inputTokens: 0,
          outputTokens: 0,
          apiCalls: 0,
        };
      }

      const data = results[0];
      const inputCost = (data.estimatedInputTokens / 1_000_000) * this.PRICING.INPUT_TOKENS_PER_MILLION;
      const outputCost = (data.estimatedOutputTokens / 1_000_000) * this.PRICING.OUTPUT_TOKENS_PER_MILLION;

      return {
        totalCost: inputCost + outputCost,
        inputTokensCost: inputCost,
        outputTokensCost: outputCost,
        totalTokens: data.totalTokens,
        inputTokens: Math.round(data.estimatedInputTokens),
        outputTokens: Math.round(data.estimatedOutputTokens),
        apiCalls: data.apiCalls,
      };

    } catch (error) {
      console.error('Error calculating cost breakdown:', error);
      return {
        totalCost: 0,
        inputTokensCost: 0,
        outputTokensCost: 0,
        totalTokens: 0,
        inputTokens: 0,
        outputTokens: 0,
        apiCalls: 0,
      };
    }
  }

  /**
   * Get comprehensive cost summary for a user
   */
  static async getUserCostSummary(userId: string): Promise<UserCostSummary> {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      const now = new Date();
      
      // This month
      const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const thisMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
      
      // Last month
      const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
      
      // Year to date
      const yearStart = new Date(now.getFullYear(), 0, 1);

      const [thisMonth, lastMonth, yearToDate] = await Promise.all([
        this.getCostBreakdown(userId, thisMonthStart, thisMonthEnd),
        this.getCostBreakdown(userId, lastMonthStart, lastMonthEnd),
        this.getCostBreakdown(userId, yearStart, now),
      ]);

      // Calculate projections
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const daysPassed = now.getDate();
      const projectedMonthly = daysPassed > 0 ? (thisMonth.totalCost / daysPassed) * daysInMonth : 0;

      // Calculate cost per chat
      const totalChats = await ChatMessage.countDocuments({
        chatbotId: { $in: await Chatbot.find({ ownerId: userId }).distinct('_id') },
        createdAt: { $gte: thisMonthStart, $lte: thisMonthEnd }
      });
      
      const costPerChat = totalChats > 0 ? thisMonth.totalCost / totalChats : 0;

      return {
        userId,
        plan: user.plan,
        thisMonth,
        lastMonth,
        yearToDate,
        projectedMonthly,
        costPerChat,
      };

    } catch (error) {
      console.error('Error getting user cost summary:', error);
      throw error;
    }
  }

  /**
   * Get cost alerts for users approaching budget limits
   */
  static async getCostAlerts(userId: string): Promise<{
    alerts: Array<{
      type: 'warning' | 'critical';
      message: string;
      threshold: number;
      current: number;
    }>;
    budgetStatus: 'safe' | 'warning' | 'critical';
  }> {
    try {
      const costSummary = await this.getUserCostSummary(userId);
      const alerts: Array<{
        type: 'warning' | 'critical';
        message: string;
        threshold: number;
        current: number;
      }> = [];

      // Define budget thresholds based on plan
      const budgetLimits = {
        free: 5.0, // $5 monthly budget for free plan
        pro: 50.0, // $50 monthly budget for pro plan
        enterprise: 500.0, // $500 monthly budget for enterprise plan
      };

      const budget = budgetLimits[costSummary.plan as keyof typeof budgetLimits] || budgetLimits.free;
      const currentCost = costSummary.thisMonth.totalCost;
      const projectedCost = costSummary.projectedMonthly;

      let budgetStatus: 'safe' | 'warning' | 'critical' = 'safe';

      // Current cost alerts
      if (currentCost > budget * 0.9) {
        alerts.push({
          type: 'critical',
          message: `You've exceeded 90% of your monthly budget ($${budget})`,
          threshold: budget * 0.9,
          current: currentCost,
        });
        budgetStatus = 'critical';
      } else if (currentCost > budget * 0.75) {
        alerts.push({
          type: 'warning',
          message: `You've used 75% of your monthly budget ($${budget})`,
          threshold: budget * 0.75,
          current: currentCost,
        });
        budgetStatus = 'warning';
      }

      // Projected cost alerts
      if (projectedCost > budget * 1.2) {
        alerts.push({
          type: 'critical',
          message: `Projected monthly cost ($${projectedCost.toFixed(2)}) will exceed budget by 20%`,
          threshold: budget,
          current: projectedCost,
        });
        if (budgetStatus !== 'critical') budgetStatus = 'critical';
      } else if (projectedCost > budget) {
        alerts.push({
          type: 'warning',
          message: `Projected monthly cost ($${projectedCost.toFixed(2)}) will exceed budget`,
          threshold: budget,
          current: projectedCost,
        });
        if (budgetStatus === 'safe') budgetStatus = 'warning';
      }

      // High cost per chat alert
      if (costSummary.costPerChat > 0.10) { // $0.10 per chat is high
        alerts.push({
          type: 'warning',
          message: `High cost per chat: $${costSummary.costPerChat.toFixed(3)}`,
          threshold: 0.10,
          current: costSummary.costPerChat,
        });
      }

      return {
        alerts,
        budgetStatus,
      };

    } catch (error) {
      console.error('Error getting cost alerts:', error);
      return {
        alerts: [],
        budgetStatus: 'safe',
      };
    }
  }

  /**
   * Track a Gemini API call with detailed token usage
   */
  static async trackGeminiCall(
    chatbotId: string,
    inputTokens: number,
    outputTokens: number,
    metadata?: {
      model?: string;
      temperature?: number;
      maxTokens?: number;
    }
  ): Promise<void> {
    try {
      const cost = this.calculateTokenCost(inputTokens, outputTokens);
      
      // Log the usage for monitoring
      console.log('Gemini API call tracked:', {
        chatbotId,
        cost: cost.totalCost,
        inputTokens,
        outputTokens,
        totalTokens: cost.totalTokens,
        timestamp: new Date(),
        metadata,
      });

      // This could be expanded to store in a separate usage tracking collection
      // for more detailed analytics and billing purposes

    } catch (error) {
      console.error('Error tracking Gemini call:', error);
    }
  }

  /**
   * Get cost optimization recommendations
   */
  static async getCostOptimizationTips(userId: string): Promise<string[]> {
    try {
      const costSummary = await this.getUserCostSummary(userId);
      const tips: string[] = [];

      // High cost per chat
      if (costSummary.costPerChat > 0.05) {
        tips.push('Consider improving your knowledge base to reduce AI fallback usage');
        tips.push('Review your chatbot settings to optimize response length');
      }

      // High API usage
      if (costSummary.thisMonth.apiCalls > 1000) {
        tips.push('Implement response caching for frequently asked questions');
        tips.push('Consider using more specific knowledge base entries');
      }

      // Budget concerns
      if (costSummary.projectedMonthly > costSummary.thisMonth.totalCost * 1.5) {
        tips.push('Monitor usage patterns and consider setting daily limits');
        tips.push('Review which chatbots are generating the most costs');
      }

      return tips;

    } catch (error) {
      console.error('Error getting cost optimization tips:', error);
      return [];
    }
  }
}