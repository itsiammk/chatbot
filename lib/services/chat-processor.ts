import { KnowledgeItem, IKnowledgeItem } from '../models/KnowledgeItem';
import { Chatbot, IChatbot } from '../models/Chatbot';
import { ChatMessage, IChatMessage } from '../models/ChatMessage';
import { connectToDatabase } from '../database';
import { QueryProcessor, QueryAnalysis } from './query-processor';
import { ConfidenceScorer, ConfidenceScore } from './confidence-scorer';
import { geminiService, GeminiService } from './gemini-service';
import mongoose from 'mongoose';

export interface ChatQuery {
  message: string;
  chatbotId: string;
  sessionId: string;
  allowGemini?: boolean; // Whether Gemini usage is allowed for this query
  metadata?: {
    userAgent?: string;
    ipAddress?: string;
  };
}

export interface ChatResponse {
  reply: string;
  source: 'kb' | 'llm' | 'mixed';
  confidence?: number;
  fallback: boolean;
  responseTime: number;
  metadata?: {
    knowledgeItemIds?: string[];
    searchResults?: SearchResult[];
    processedQuery?: string;
    strategy?: string;
    confidenceBreakdown?: any;
    queryIntent?: string;
    queryComplexity?: string;
    geminiMetadata?: any;
  };
}

export interface SearchResult {
  item: IKnowledgeItem;
  score: number;
  confidence: number;
  confidenceBreakdown: ConfidenceScore;
}

export interface ProcessingContext {
  chatbot: IChatbot;
  processedQuery: string;
  queryAnalysis: QueryAnalysis;
  searchResults: SearchResult[];
  fallbackThreshold: number;
  allowGemini?: boolean;
}

/**
 * Chat Processing Engine
 * Handles the complete chat flow from query preprocessing to response generation
 */
export class ChatProcessor {
  private static instance: ChatProcessor;
  
  public static getInstance(): ChatProcessor {
    if (!ChatProcessor.instance) {
      ChatProcessor.instance = new ChatProcessor();
    }
    return ChatProcessor.instance;
  }

  /**
   * Main entry point for processing chat queries
   */
  async processChat(query: ChatQuery): Promise<ChatResponse> {
    const startTime = Date.now();
    
    try {
      await connectToDatabase();
      
      // Get chatbot configuration
      const chatbot = await Chatbot.findByChatbotId(query.chatbotId);
      if (!chatbot || !chatbot.isActive) {
        throw new Error('Chatbot not found or inactive');
      }

      // Analyze and preprocess the query
      const queryAnalysis = QueryProcessor.analyzeQuery(query.message);
      
      // Search knowledge base with multiple query variations
      const searchResults = await this.searchKnowledgeBase(
        chatbot._id.toString(),
        queryAnalysis
      );

      // Build processing context
      const context: ProcessingContext = {
        chatbot,
        processedQuery: queryAnalysis.processedQuery,
        queryAnalysis,
        searchResults,
        fallbackThreshold: chatbot.settings.fallbackThreshold,
        allowGemini: query.allowGemini !== false, // Default to true unless explicitly disabled
      };

      // Determine response strategy and generate response
      const response = await this.generateResponse(context);
      
      // Calculate response time
      const responseTime = Date.now() - startTime;
      
      // Save chat message to database
      await this.saveChatMessage(query, response, responseTime);
      
      return {
        ...response,
        responseTime,
      };
      
    } catch (error) {
      const responseTime = Date.now() - startTime;
      console.error('Chat processing error:', error);
      
      return {
        reply: "I'm having trouble processing your request right now. Please try again later.",
        source: 'llm',
        fallback: true,
        confidence: 0,
        responseTime,
      };
    }
  }



  /**
   * Search knowledge base using MongoDB text search with multiple query variations
   */
  private async searchKnowledgeBase(
    chatbotId: string,
    queryAnalysis: QueryAnalysis,
    limit: number = 8
  ): Promise<SearchResult[]> {
    try {
      // Generate multiple search variations for better coverage
      const searchVariations = QueryProcessor.generateSearchVariations(queryAnalysis.originalQuery);
      const allResults = new Map<string, SearchResult>();
      
      // Search with each variation
      for (const searchQuery of searchVariations) {
        const results = await KnowledgeItem.find(
          {
            chatbotId: new mongoose.Types.ObjectId(chatbotId),
            $text: { $search: searchQuery }
          },
          {
            score: { $meta: 'textScore' }
          }
        )
        .sort({ score: { $meta: 'textScore' } })
        .limit(limit)
        .lean();

        // Process results with advanced confidence scoring
        for (const item of results) {
          const itemId = (item as any)._id.toString();
          
          // Skip if we already have this item with better score
          if (allResults.has(itemId) && 
              allResults.get(itemId)!.score >= ((item as any).score || 0)) {
            continue;
          }
          
          const confidenceScore = ConfidenceScorer.calculateConfidence({
            query: queryAnalysis.originalQuery,
            queryAnalysis,
            knowledgeItem: item as IKnowledgeItem,
            textScore: (item as any).score || 0,
          });
          
          allResults.set(itemId, {
            item: item as IKnowledgeItem,
            score: (item as any).score || 0,
            confidence: confidenceScore.overall,
            confidenceBreakdown: confidenceScore,
          });
        }
      }
      
      // Return top results sorted by confidence
      return Array.from(allResults.values())
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, limit);
      
    } catch (error) {
      console.error('Knowledge base search error:', error);
      return [];
    }
  }

  /**
   * Generate response based on search results and fallback logic
   */
  private async generateResponse(context: ProcessingContext): Promise<Omit<ChatResponse, 'responseTime'>> {
    const { searchResults, fallbackThreshold, queryAnalysis } = context;
    
    // Use advanced confidence analysis to determine strategy
    const analysis = ConfidenceScorer.analyzeResultSet(
      searchResults.map(r => ({ confidence: r.confidence, item: r.item }))
    );
    
    switch (analysis.strategy) {
      case 'single':
        if (analysis.bestResult) {
          const matchingResult = searchResults.find(r => 
            r.item._id.toString() === analysis.bestResult!.item._id.toString()
          );
          
          return {
            reply: analysis.bestResult.item.answer,
            source: 'kb',
            confidence: analysis.bestResult.confidence,
            fallback: false,
            metadata: {
              knowledgeItemIds: [analysis.bestResult.item._id.toString()],
              searchResults: searchResults.slice(0, 3),
              processedQuery: context.processedQuery,
              strategy: 'single',
              confidenceBreakdown: matchingResult?.confidenceBreakdown,
            },
          };
        }
        break;
        
      case 'multiple':
        if (analysis.combinableResults && analysis.combinableResults.length >= 2) {
          const combinedAnswer = this.combineAnswers(
            analysis.combinableResults.map(r => 
              searchResults.find(sr => sr.item._id.toString() === r.item._id.toString())!
            )
          );
          
          const avgConfidence = analysis.combinableResults.reduce((sum, r) => 
            sum + r.confidence, 0) / analysis.combinableResults.length;
          
          return {
            reply: combinedAnswer,
            source: 'kb',
            confidence: avgConfidence,
            fallback: false,
            metadata: {
              knowledgeItemIds: analysis.combinableResults.map(r => r.item._id.toString()),
              searchResults: searchResults.slice(0, 3),
              processedQuery: context.processedQuery,
              strategy: 'multiple',
            },
          };
        }
        break;
        
      case 'fallback':
      default:
        // Use Gemini API for intelligent fallback response
        const geminiResponse = await this.generateGeminiFallbackResponse(context);
        return {
          reply: geminiResponse.reply,
          source: geminiResponse.source,
          confidence: geminiResponse.confidence,
          fallback: geminiResponse.fallback,
          metadata: {
            searchResults: searchResults.slice(0, 3),
            processedQuery: context.processedQuery,
            strategy: 'fallback',
            queryIntent: queryAnalysis.intent,
            queryComplexity: queryAnalysis.complexity,
            geminiMetadata: geminiResponse.metadata,
          },
        };
    }
    
    // Fallback if no strategy matched
    const geminiResponse = await this.generateGeminiFallbackResponse(context);
    return {
      reply: geminiResponse.reply,
      source: geminiResponse.source,
      confidence: geminiResponse.confidence,
      fallback: geminiResponse.fallback,
      metadata: {
        searchResults: searchResults.slice(0, 3),
        processedQuery: context.processedQuery,
        strategy: 'fallback',
        geminiMetadata: geminiResponse.metadata,
      },
    };
  }

  /**
   * Combine multiple knowledge base answers into a coherent response
   */
  private combineAnswers(matches: SearchResult[]): string {
    if (matches.length === 1) {
      return matches[0].item.answer;
    }
    
    // Sort by confidence
    const sortedMatches = matches.sort((a, b) => b.confidence - a.confidence);
    
    // Take the best answer as primary, add relevant parts from others
    const primaryAnswer = sortedMatches[0].item.answer;
    
    // For now, just return the best answer
    // In a more sophisticated implementation, we could use NLP to combine answers
    return primaryAnswer;
  }

  /**
   * Generate intelligent fallback response using Gemini API
   */
  private async generateGeminiFallbackResponse(context: ProcessingContext): Promise<{
    reply: string;
    source: 'llm';
    confidence: number;
    fallback: boolean;
    metadata: any;
  }> {
    const { chatbot, searchResults, queryAnalysis, allowGemini } = context;
    
    // Check if Gemini usage is allowed
    if (allowGemini === false) {
      return {
        reply: this.getStaticFallbackResponse(context, 'quota_exceeded'),
        source: 'llm',
        confidence: 0.1,
        fallback: true,
        metadata: {
          error: 'gemini_quota_exceeded',
          fallbackType: 'static',
        },
      };
    }
    
    try {
      // Prepare context for Gemini API
      const knowledgeItems = searchResults
        .filter(result => result.confidence > 0.2) // Include low-confidence items as context
        .slice(0, 3) // Limit context to top 3 items
        .map(result => result.item);
      
      const geminiRequest = {
        query: queryAnalysis.originalQuery,
        chatbot,
        context: {
          knowledgeItems,
          searchResults: searchResults.slice(0, 3),
        },
      };
      
      const response = await geminiService.generateResponse(geminiRequest);
      
      return {
        reply: response.reply,
        source: 'llm',
        confidence: response.confidence,
        fallback: response.fallback,
        metadata: response.metadata,
      };
      
    } catch (error) {
      console.error('Gemini fallback response error:', error);
      
      // Use static fallback if Gemini fails
      return {
        reply: this.getStaticFallbackResponse(context),
        source: 'llm',
        confidence: 0.1,
        fallback: true,
        metadata: {
          error: 'gemini_api_failed',
          fallbackType: 'static',
        },
      };
    }
  }

  /**
   * Static fallback response when both KB and Gemini fail
   */
  private getStaticFallbackResponse(context: ProcessingContext, reason?: string): string {
    const { chatbot, queryAnalysis } = context;
    
    // Handle quota exceeded case
    if (reason === 'quota_exceeded') {
      return `I don't have specific information about that in my knowledge base. You've reached your monthly AI response limit. Please contact our support team for assistance, or consider upgrading your plan for unlimited AI responses.`;
    }
    
    // Customize response based on query intent
    switch (queryAnalysis.intent) {
      case 'greeting':
        return `Hello! I'm ${chatbot.branding.botName}, your AI assistant. How can I help you today?`;
        
      case 'complaint':
        return `I'm sorry to hear you're having trouble. I don't have specific information about this issue in my knowledge base, but our support team would be happy to help you resolve it quickly.`;
        
      case 'question':
        return `I don't have specific information about that topic in my current knowledge base. For the most accurate and up-to-date information, please contact our support team or check our help documentation.`;
        
      case 'request':
        return `I'd be happy to help you with that! However, I don't have the specific information you're looking for in my knowledge base. Our support team can provide you with detailed guidance and step-by-step instructions.`;
        
      default:
        return `I don't have information about that topic in my knowledge base. For the best assistance, please contact our support team or browse our help documentation.`;
    }
  }

  /**
   * Save chat message to database for analytics and history
   */
  private async saveChatMessage(
    query: ChatQuery,
    response: Omit<ChatResponse, 'responseTime'>,
    responseTime: number
  ): Promise<void> {
    try {
      const chatMessage = new ChatMessage({
        chatbotId: new mongoose.Types.ObjectId(query.chatbotId),
        sessionId: query.sessionId,
        userMessage: query.message,
        botResponse: response.reply,
        source: response.source,
        confidence: response.confidence,
        fallback: response.fallback,
        responseTime,
        metadata: {
          knowledgeItemIds: response.metadata?.knowledgeItemIds?.map(id => 
            new mongoose.Types.ObjectId(id)
          ),
          userAgent: query.metadata?.userAgent,
          ipAddress: query.metadata?.ipAddress,
        },
      });
      
      await chatMessage.save();
    } catch (error) {
      console.error('Error saving chat message:', error);
      // Don't throw - this shouldn't break the chat flow
    }
  }

  /**
   * Get chat statistics for analytics
   */
  async getChatStats(chatbotId: string, days: number = 30): Promise<{
    totalChats: number;
    kbHitRate: number;
    avgConfidence: number;
    avgResponseTime: number;
  }> {
    try {
      await connectToDatabase();
      
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
      
      const stats = await ChatMessage.aggregate([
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
          }
        }
      ]);
      
      if (stats.length === 0) {
        return {
          totalChats: 0,
          kbHitRate: 0,
          avgConfidence: 0,
          avgResponseTime: 0,
        };
      }
      
      const result = stats[0];
      return {
        totalChats: result.totalChats,
        kbHitRate: result.totalChats > 0 ? result.kbHits / result.totalChats : 0,
        avgConfidence: result.avgConfidence || 0,
        avgResponseTime: result.avgResponseTime || 0,
      };
      
    } catch (error) {
      console.error('Error getting chat stats:', error);
      throw error;
    }
  }
}

// Export singleton instance
export const chatProcessor = ChatProcessor.getInstance();