import { GoogleGenerativeAI, GenerativeModel, GenerationConfig } from '@google/generative-ai';
import { gemini as geminiConfig } from '../config';
import { IChatbot } from '../models/Chatbot';
import { IKnowledgeItem } from '../models/KnowledgeItem';
import { SearchResult } from './chat-processor';

export interface GeminiRequest {
  query: string;
  chatbot: IChatbot;
  context?: {
    knowledgeItems?: IKnowledgeItem[];
    searchResults?: SearchResult[];
    conversationHistory?: Array<{ role: 'user' | 'assistant'; content: string }>;
  };
}

export interface GeminiResponse {
  reply: string;
  source: 'llm';
  confidence: number;
  fallback: boolean;
  metadata: {
    model: string;
    tokensUsed?: number;
    contextItems?: string[];
    promptTemplate: string;
  };
}

export interface PromptTemplate {
  systemPrompt: string;
  contextSection: string;
  userQuery: string;
}

/**
 * Gemini API Service
 * Handles AI response generation using Google's Gemini API
 */
export class GeminiService {
  private static instance: GeminiService;
  private client: GoogleGenerativeAI;
  private model: GenerativeModel;
  
  private constructor() {
    this.client = new GoogleGenerativeAI(geminiConfig.apiKey);
    this.model = this.client.getGenerativeModel({ 
      model: geminiConfig.model,
      generationConfig: this.getGenerationConfig(),
    });
  }
  
  public static getInstance(): GeminiService {
    if (!GeminiService.instance) {
      GeminiService.instance = new GeminiService();
    }
    return GeminiService.instance;
  }

  /**
   * Generate AI response using Gemini API with context injection
   */
  async generateResponse(request: GeminiRequest): Promise<GeminiResponse> {
    try {
      const prompt = this.buildPrompt(request);
      const response = await this.callGeminiWithRetry(prompt.systemPrompt + prompt.contextSection + prompt.userQuery);
      
      return {
        reply: this.processResponse(response),
        source: 'llm',
        confidence: this.calculateConfidence(request, response),
        fallback: false,
        metadata: {
          model: geminiConfig.model,
          contextItems: request.context?.knowledgeItems?.map(item => item._id.toString()) || [],
          promptTemplate: prompt.systemPrompt,
        },
      };
    } catch (error) {
      console.error('Gemini API error:', error);
      
      return {
        reply: this.getFallbackResponse(request.chatbot),
        source: 'llm',
        confidence: 0,
        fallback: true,
        metadata: {
          model: geminiConfig.model,
          contextItems: [],
          promptTemplate: 'fallback',
        },
      };
    }
  }

  /**
   * Build prompt template with context injection
   */
  private buildPrompt(request: GeminiRequest): PromptTemplate {
    const { query, chatbot, context } = request;
    
    // System prompt with chatbot personality and constraints
    const systemPrompt = `You are ${chatbot.branding.botName}, a helpful AI assistant for ${chatbot.name}. 

Your role:
- Provide accurate, helpful responses based on the company's knowledge base
- Maintain a ${chatbot.settings.tone} tone in all interactions
- Stay focused on topics related to the company's products and services
- If you don't have specific information, acknowledge this and suggest contacting support

Guidelines:
- Keep responses concise but informative (max 3-4 sentences)
- Use the provided context information when available
- Don't make up information not provided in the context
- Be empathetic and professional
- If asked about topics outside the company scope, politely redirect

`;

    // Context section with relevant knowledge base items
    let contextSection = '';
    if (context?.knowledgeItems && context.knowledgeItems.length > 0) {
      contextSection = `\nRelevant company information:\n`;
      context.knowledgeItems.slice(0, 5).forEach((item, index) => {
        contextSection += `${index + 1}. Q: ${item.question}\n   A: ${item.answer}\n\n`;
      });
      contextSection += `Use this information to answer the user's question when relevant.\n\n`;
    }

    // User query section
    const userQuery = `User question: ${query}\n\nResponse:`;

    return {
      systemPrompt,
      contextSection,
      userQuery,
    };
  }

  /**
   * Call Gemini API with retry logic and error handling
   */
  private async callGeminiWithRetry(prompt: string, retries: number = 2): Promise<string> {
    let lastError: Error | null = null;
    
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();
        
        if (!text || text.trim().length === 0) {
          throw new Error('Empty response from Gemini API');
        }
        
        return text;
      } catch (error) {
        lastError = error as Error;
        console.error(`Gemini API attempt ${attempt + 1} failed:`, error);
        
        // Don't retry on certain error types
        if (this.isNonRetryableError(error as Error)) {
          break;
        }
        
        // Wait before retrying (exponential backoff)
        if (attempt < retries) {
          const delay = Math.pow(2, attempt) * 1000; // 1s, 2s, 4s
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    throw lastError || new Error('Failed to get response from Gemini API');
  }

  /**
   * Check if error should not be retried
   */
  private isNonRetryableError(error: Error): boolean {
    const errorMessage = error.message.toLowerCase();
    
    // Don't retry on authentication, quota, or content policy errors
    return (
      errorMessage.includes('api key') ||
      errorMessage.includes('quota') ||
      errorMessage.includes('billing') ||
      errorMessage.includes('content policy') ||
      errorMessage.includes('safety') ||
      errorMessage.includes('400') // Bad request
    );
  }

  /**
   * Process and clean up Gemini response
   */
  private processResponse(response: string): string {
    // Clean up the response
    let processed = response.trim();
    
    // Remove markdown formatting that might interfere with display
    processed = processed.replace(/\*\*(.*?)\*\*/g, '$1'); // Remove bold markers
    
    // Handle markdown headers - remove header markers and keep content
    processed = processed.replace(/^#+\s*(.*)$/gm, '$1'); // Remove # markers but keep text
    
    // Split by lines, filter out empty lines, and rejoin
    const lines = processed.split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0);
    
    processed = lines.join('\n').trim();
    
    // Ensure response doesn't exceed reasonable length
    if (processed.length > 1000) {
      processed = processed.substring(0, 997) + '...';
    }
    
    // Only add punctuation if the response doesn't already end with punctuation
    if (processed && !processed.match(/[.!?]$/)) {
      processed += '.';
    }
    
    return processed;
  }

  /**
   * Calculate confidence score for AI response
   */
  private calculateConfidence(request: GeminiRequest, response: string): number {
    let confidence = 0.5; // Base confidence for AI responses
    
    // Increase confidence if we have relevant context
    if (request.context?.knowledgeItems && request.context.knowledgeItems.length > 0) {
      confidence += 0.2;
    }
    
    // Increase confidence based on response quality indicators
    if (response.length > 50 && response.length < 500) {
      confidence += 0.1; // Good length
    }
    
    if (response.includes(request.chatbot.name) || 
        response.toLowerCase().includes('support') ||
        response.toLowerCase().includes('help')) {
      confidence += 0.1; // Contextually relevant
    }
    
    // Decrease confidence for generic responses
    if (response.toLowerCase().includes('i don\'t know') ||
        response.toLowerCase().includes('i\'m not sure') ||
        response.toLowerCase().includes('contact support')) {
      confidence -= 0.2;
    }
    
    return Math.max(0.1, Math.min(0.9, confidence));
  }

  /**
   * Get fallback response when Gemini API fails
   */
  private getFallbackResponse(chatbot: IChatbot): string {
    const responses = [
      `I'm ${chatbot.branding.botName}, and I'm here to help! However, I'm experiencing some technical difficulties right now. Please contact our support team for immediate assistance.`,
      `Hi! I'm ${chatbot.branding.botName}. I apologize, but I'm having trouble processing your request at the moment. Our support team is available to help you with any questions you may have.`,
      `Hello! I'm ${chatbot.branding.botName} and I'm currently experiencing some technical issues. For the best assistance, please reach out to our support team who can provide you with detailed help.`,
    ];
    
    // Return the first response for consistency in testing
    return responses[0];
  }

  /**
   * Get generation configuration for Gemini model
   */
  private getGenerationConfig(): GenerationConfig {
    return {
      temperature: geminiConfig.temperature,
      maxOutputTokens: geminiConfig.maxOutputTokens,
      topP: 0.8,
      topK: 40,
    };
  }

  /**
   * Validate API key and model availability
   */
  async validateConnection(): Promise<boolean> {
    try {
      const testPrompt = "Hello, this is a test message.";
      const result = await this.model.generateContent(testPrompt);
      const response = await result.response;
      return !!response.text();
    } catch (error) {
      console.error('Gemini API validation failed:', error);
      return false;
    }
  }

  /**
   * Get usage statistics (placeholder for future implementation)
   */
  getUsageStats(): { callsToday: number; tokensUsed: number } {
    // This would typically track API usage for billing/quota management
    return {
      callsToday: 0,
      tokensUsed: 0,
    };
  }
}

// Export singleton instance
export const geminiService = GeminiService.getInstance();