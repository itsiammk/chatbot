import { IKnowledgeItem } from '../models/KnowledgeItem';
import { QueryProcessor, QueryAnalysis } from './query-processor';

export interface ConfidenceScore {
  overall: number;
  textMatch: number;
  semanticMatch: number;
  contextMatch: number;
  qualityScore: number;
}

export interface ScoringContext {
  query: string;
  queryAnalysis: QueryAnalysis;
  knowledgeItem: IKnowledgeItem;
  textScore: number; // MongoDB text search score
}

/**
 * Advanced confidence scoring system for knowledge base matches
 */
export class ConfidenceScorer {
  
  /**
   * Calculate comprehensive confidence score for a knowledge base match
   */
  static calculateConfidence(context: ScoringContext): ConfidenceScore {
    const textMatch = this.calculateTextMatchScore(context.textScore);
    const semanticMatch = this.calculateSemanticScore(context);
    const contextMatch = this.calculateContextScore(context);
    const qualityScore = this.calculateQualityScore(context.knowledgeItem);
    
    // Weighted combination of different scoring factors
    const overall = this.combineScores({
      textMatch,
      semanticMatch,
      contextMatch,
      qualityScore,
    });
    
    return {
      overall,
      textMatch,
      semanticMatch,
      contextMatch,
      qualityScore,
    };
  }

  /**
   * Convert MongoDB text search score to normalized confidence
   */
  private static calculateTextMatchScore(textScore: number): number {
    // MongoDB text scores typically range from 0.5 to 3.0+
    // Apply logarithmic scaling for better distribution
    if (textScore >= 2.0) return 0.95;
    if (textScore >= 1.5) return 0.85;
    if (textScore >= 1.2) return 0.75;
    if (textScore >= 1.0) return 0.65;
    if (textScore >= 0.8) return 0.55;
    if (textScore >= 0.6) return 0.45;
    
    // Linear scaling for lower scores
    return Math.max(0.1, Math.min(0.4, textScore * 0.5));
  }

  /**
   * Calculate semantic similarity between query and knowledge item
   */
  private static calculateSemanticScore(context: ScoringContext): number {
    const { query, knowledgeItem } = context;
    
    // Calculate similarity with question
    const questionSimilarity = QueryProcessor.calculateSimilarity(
      query, 
      knowledgeItem.question
    );
    
    // Calculate similarity with answer (lower weight)
    const answerSimilarity = QueryProcessor.calculateSimilarity(
      query, 
      knowledgeItem.answer
    );
    
    // Weighted combination (question similarity is more important)
    const semanticScore = (questionSimilarity * 0.7) + (answerSimilarity * 0.3);
    
    return Math.min(0.95, semanticScore);
  }

  /**
   * Calculate contextual relevance based on query intent and content type
   */
  private static calculateContextScore(context: ScoringContext): number {
    const { queryAnalysis, knowledgeItem } = context;
    let contextScore = 0.5; // Base score
    
    // Boost score for intent matching
    switch (queryAnalysis.intent) {
      case 'question':
        // Questions should match well with Q&A pairs
        if (knowledgeItem.question.includes('?') || 
            /^(what|how|when|where|why|who|which)/i.test(knowledgeItem.question)) {
          contextScore += 0.2;
        }
        break;
        
      case 'complaint':
        // Complaints should match with troubleshooting content
        if (/problem|issue|error|troubleshoot|fix|solve/i.test(knowledgeItem.searchableText)) {
          contextScore += 0.3;
        }
        break;
        
      case 'request':
        // Requests should match with how-to content
        if (/how to|step|guide|instruction/i.test(knowledgeItem.searchableText)) {
          contextScore += 0.2;
        }
        break;
    }
    
    // Boost for complexity matching
    const itemComplexity = this.assessItemComplexity(knowledgeItem);
    if (queryAnalysis.complexity === itemComplexity) {
      contextScore += 0.1;
    }
    
    // Boost for keyword density
    const keywordDensity = this.calculateKeywordDensity(
      queryAnalysis.keywords, 
      knowledgeItem.searchableText
    );
    contextScore += keywordDensity * 0.2;
    
    return Math.min(0.95, contextScore);
  }

  /**
   * Calculate quality score of the knowledge item itself
   */
  private static calculateQualityScore(knowledgeItem: IKnowledgeItem): number {
    let qualityScore = 0.5; // Base score
    
    // Length indicators (not too short, not too long)
    const questionLength = knowledgeItem.question.length;
    const answerLength = knowledgeItem.answer.length;
    
    if (questionLength >= 10 && questionLength <= 200) {
      qualityScore += 0.1;
    }
    
    if (answerLength >= 20 && answerLength <= 1000) {
      qualityScore += 0.1;
    }
    
    // Structure indicators
    if (knowledgeItem.question.includes('?')) {
      qualityScore += 0.05;
    }
    
    // Content richness
    if (knowledgeItem.answer.includes('.') && knowledgeItem.answer.split('.').length > 1) {
      qualityScore += 0.05; // Multiple sentences
    }
    
    // Tags indicate better organization
    if (knowledgeItem.tags && knowledgeItem.tags.length > 0) {
      qualityScore += 0.1;
    }
    
    // Recency boost (newer content might be more accurate)
    const daysSinceUpdate = (Date.now() - knowledgeItem.updatedAt.getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceUpdate < 30) {
      qualityScore += 0.05;
    } else if (daysSinceUpdate > 365) {
      qualityScore -= 0.05;
    }
    
    return Math.max(0.1, Math.min(0.95, qualityScore));
  }

  /**
   * Combine individual scores into overall confidence
   */
  private static combineScores(scores: Omit<ConfidenceScore, 'overall'>): number {
    const weights = {
      textMatch: 0.4,      // Primary signal from search
      semanticMatch: 0.3,  // Semantic similarity
      contextMatch: 0.2,   // Intent and context matching
      qualityScore: 0.1,   // Content quality
    };
    
    const weightedSum = 
      scores.textMatch * weights.textMatch +
      scores.semanticMatch * weights.semanticMatch +
      scores.contextMatch * weights.contextMatch +
      scores.qualityScore * weights.qualityScore;
    
    return Math.max(0.05, Math.min(0.98, weightedSum));
  }

  /**
   * Assess the complexity of a knowledge item
   */
  private static assessItemComplexity(item: IKnowledgeItem): string {
    const totalLength = item.question.length + item.answer.length;
    const sentenceCount = (item.answer.match(/[.!?]+/g) || []).length;
    
    if (totalLength > 500 || sentenceCount > 5) {
      return 'complex';
    } else if (totalLength > 200 || sentenceCount > 2) {
      return 'moderate';
    }
    return 'simple';
  }

  /**
   * Calculate keyword density in text
   */
  private static calculateKeywordDensity(keywords: string[], text: string): number {
    const lowerText = text.toLowerCase();
    const textWords = lowerText.split(/\s+/);
    
    let matchCount = 0;
    for (const keyword of keywords) {
      if (keyword.includes(' ')) {
        // Phrase matching
        if (lowerText.includes(keyword.toLowerCase())) {
          matchCount += 2; // Phrases are worth more
        }
      } else {
        // Word matching
        if (textWords.includes(keyword.toLowerCase())) {
          matchCount += 1;
        }
      }
    }
    
    return Math.min(1.0, matchCount / Math.max(keywords.length, 1));
  }

  /**
   * Determine if confidence meets threshold for different use cases
   */
  static meetsThreshold(confidence: number, threshold: number, strict: boolean = false): boolean {
    if (strict) {
      // Strict mode requires higher confidence
      return confidence >= (threshold + 0.1);
    }
    return confidence >= threshold;
  }

  /**
   * Get confidence level description
   */
  static getConfidenceLevel(confidence: number): string {
    if (confidence >= 0.9) return 'very-high';
    if (confidence >= 0.8) return 'high';
    if (confidence >= 0.7) return 'good';
    if (confidence >= 0.6) return 'moderate';
    if (confidence >= 0.5) return 'low';
    return 'very-low';
  }

  /**
   * Calculate confidence for multiple results and determine best strategy
   */
  static analyzeResultSet(results: Array<{ confidence: number; item: IKnowledgeItem }>): {
    strategy: 'single' | 'multiple' | 'fallback';
    bestResult?: { confidence: number; item: IKnowledgeItem };
    combinableResults?: Array<{ confidence: number; item: IKnowledgeItem }>;
    recommendation: string;
  } {
    if (results.length === 0) {
      return {
        strategy: 'fallback',
        recommendation: 'No relevant knowledge found, use LLM fallback',
      };
    }

    const sortedResults = results.sort((a, b) => b.confidence - a.confidence);
    const bestResult = sortedResults[0];
    
    // High confidence single result
    if (bestResult.confidence >= 0.8) {
      return {
        strategy: 'single',
        bestResult,
        recommendation: 'Use single high-confidence result',
      };
    }
    
    // Multiple moderate results that could be combined
    const moderateResults = sortedResults.filter(r => r.confidence >= 0.6);
    if (moderateResults.length >= 2) {
      return {
        strategy: 'multiple',
        combinableResults: moderateResults.slice(0, 3),
        recommendation: 'Combine multiple moderate-confidence results',
      };
    }
    
    // Single moderate result
    if (bestResult.confidence >= 0.6) {
      return {
        strategy: 'single',
        bestResult,
        recommendation: 'Use single moderate-confidence result',
      };
    }
    
    // Low confidence, fallback recommended
    return {
      strategy: 'fallback',
      recommendation: 'Confidence too low, use LLM fallback with context',
    };
  }
}

export default ConfidenceScorer;