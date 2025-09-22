/**
 * Query Processing Utilities
 * Advanced text processing and analysis for chat queries
 */

export interface QueryAnalysis {
  originalQuery: string;
  processedQuery: string;
  keywords: string[];
  intent: QueryIntent;
  complexity: QueryComplexity;
  language: string;
}

export enum QueryIntent {
  QUESTION = 'question',
  GREETING = 'greeting',
  COMPLAINT = 'complaint',
  REQUEST = 'request',
  INFORMATION = 'information',
  UNKNOWN = 'unknown',
}

export enum QueryComplexity {
  SIMPLE = 'simple',      // Single concept, direct question
  MODERATE = 'moderate',  // Multiple concepts, compound question
  COMPLEX = 'complex',    // Multiple topics, requires reasoning
}

export class QueryProcessor {
  private static readonly STOP_WORDS = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 
    'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
    'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
    'should', 'may', 'might', 'can', 'this', 'that', 'these', 'those',
    'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them'
  ]);

  private static readonly GREETING_PATTERNS = [
    /^(hi|hello|hey|good morning|good afternoon|good evening)/i,
    /^(how are you|what's up|how's it going)/i,
  ];

  private static readonly QUESTION_PATTERNS = [
    /^(what|how|when|where|why|who|which|can|could|would|should|is|are|do|does)/i,
    /\?$/,
  ];

  private static readonly COMPLAINT_PATTERNS = [
    /(problem|issue|error|bug|broken|not working|doesn't work|failed)/i,
    /(frustrated|angry|upset|disappointed)/i,
  ];

  /**
   * Analyze query to extract intent, complexity, and other metadata
   */
  static analyzeQuery(query: string): QueryAnalysis {
    const processedQuery = this.preprocessQuery(query);
    const keywords = this.extractKeywords(processedQuery);
    const intent = this.detectIntent(query);
    const complexity = this.assessComplexity(query, keywords);
    const language = this.detectLanguage(query);

    return {
      originalQuery: query,
      processedQuery,
      keywords,
      intent,
      complexity,
      language,
    };
  }

  /**
   * Preprocess query for better search results
   */
  static preprocessQuery(query: string): string {
    // Normalize whitespace
    let processed = query.trim().replace(/\s+/g, ' ');
    
    // Remove punctuation except question marks and periods that might be important
    processed = processed.replace(/[^\w\s\?\.\-]/g, ' ');
    
    // Convert to lowercase
    processed = processed.toLowerCase();
    
    // Remove stop words but keep question words
    const words = processed.split(/\s+/).filter(word => word.length > 0);
    const questionWords = new Set(['what', 'how', 'when', 'where', 'why', 'who', 'which']);
    
    const filteredWords = words.filter(word => {
      if (word.length <= 2) return false;
      if (questionWords.has(word)) return true;
      return !this.STOP_WORDS.has(word);
    });
    
    // If we filtered out too much, use a less aggressive approach
    if (filteredWords.length === 0 || filteredWords.length < words.length * 0.3) {
      // Return processed but keep more words
      return words.filter(word => word.length > 2 && !this.STOP_WORDS.has(word)).join(' ');
    }
    
    return filteredWords.join(' ');
  }

  /**
   * Extract meaningful keywords from the query
   */
  static extractKeywords(query: string): string[] {
    const words = query.toLowerCase().split(/\s+/);
    const keywords: string[] = [];
    
    for (const word of words) {
      // Skip very short words and stop words
      if (word.length <= 2 || this.STOP_WORDS.has(word)) {
        continue;
      }
      
      // Add word if it's not already included
      if (!keywords.includes(word)) {
        keywords.push(word);
      }
    }
    
    // Also extract potential phrases (2-3 word combinations)
    const phrases = this.extractPhrases(words);
    keywords.push(...phrases);
    
    return keywords.slice(0, 10); // Limit to top 10 keywords
  }

  /**
   * Extract meaningful phrases from word array
   */
  private static extractPhrases(words: string[]): string[] {
    const phrases: string[] = [];
    
    // Extract 2-word phrases
    for (let i = 0; i < words.length - 1; i++) {
      const word1 = words[i];
      const word2 = words[i + 1];
      
      // Skip if either word is a stop word or too short
      if (this.STOP_WORDS.has(word1) || this.STOP_WORDS.has(word2) || 
          word1.length <= 2 || word2.length <= 2) {
        continue;
      }
      
      phrases.push(`${word1} ${word2}`);
    }
    
    // Extract 3-word phrases for important concepts
    for (let i = 0; i < words.length - 2; i++) {
      const word1 = words[i];
      const word2 = words[i + 1];
      const word3 = words[i + 2];
      
      // Only include if middle word is not a stop word
      if (!this.STOP_WORDS.has(word2) && 
          word1.length > 2 && word2.length > 2 && word3.length > 2) {
        phrases.push(`${word1} ${word2} ${word3}`);
      }
    }
    
    return phrases.slice(0, 5); // Limit phrases
  }

  /**
   * Detect the intent of the user query
   */
  static detectIntent(query: string): QueryIntent {
    const lowerQuery = query.toLowerCase().trim();
    
    // Check for greetings
    if (this.GREETING_PATTERNS.some(pattern => pattern.test(lowerQuery))) {
      return QueryIntent.GREETING;
    }
    
    // Check for complaints
    if (this.COMPLAINT_PATTERNS.some(pattern => pattern.test(lowerQuery))) {
      return QueryIntent.COMPLAINT;
    }
    
    // Check for questions
    if (this.QUESTION_PATTERNS.some(pattern => pattern.test(lowerQuery))) {
      return QueryIntent.QUESTION;
    }
    
    // Check for requests (imperative mood)
    if (/^(please|can you|could you|help me|show me|tell me|explain)/i.test(lowerQuery)) {
      return QueryIntent.REQUEST;
    }
    
    // Default to information seeking
    if (lowerQuery.length > 10) {
      return QueryIntent.INFORMATION;
    }
    
    return QueryIntent.UNKNOWN;
  }

  /**
   * Assess the complexity of the query
   */
  static assessComplexity(query: string, keywords: string[]): QueryComplexity {
    const wordCount = query.split(/\s+/).length;
    const keywordCount = keywords.length;
    
    // Check for multiple questions
    const questionMarks = (query.match(/\?/g) || []).length;
    const conjunctions = (query.match(/\b(and|or|but|also|additionally|furthermore)\b/gi) || []).length;
    
    // Complex indicators
    if (wordCount > 20 || keywordCount > 8 || questionMarks > 1 || conjunctions > 2) {
      return QueryComplexity.COMPLEX;
    }
    
    // Moderate indicators
    if (wordCount > 10 || keywordCount > 4 || conjunctions > 0) {
      return QueryComplexity.MODERATE;
    }
    
    return QueryComplexity.SIMPLE;
  }

  /**
   * Basic language detection (English vs non-English)
   */
  static detectLanguage(query: string): string {
    // Simple heuristic: check for common English words
    const englishWords = ['the', 'and', 'or', 'is', 'are', 'what', 'how', 'when', 'where', 'why'];
    const words = query.toLowerCase().split(/\s+/);
    
    const englishWordCount = words.filter(word => englishWords.includes(word)).length;
    const englishRatio = englishWordCount / Math.max(words.length, 1);
    
    return englishRatio > 0.1 ? 'en' : 'unknown';
  }

  /**
   * Generate search variations for better matching
   */
  static generateSearchVariations(query: string): string[] {
    const variations: string[] = [query];
    
    // Add original query
    const processed = this.preprocessQuery(query);
    if (processed !== query) {
      variations.push(processed);
    }
    
    // Add keyword-only version
    const keywords = this.extractKeywords(query);
    if (keywords.length > 0) {
      variations.push(keywords.filter(k => !k.includes(' ')).join(' '));
    }
    
    // Add phrase variations
    const phrases = keywords.filter(k => k.includes(' '));
    if (phrases.length > 0) {
      variations.push(phrases.join(' '));
    }
    
    return Array.from(new Set(variations)); // Remove duplicates
  }

  /**
   * Calculate semantic similarity between query and text (basic implementation)
   */
  static calculateSimilarity(query: string, text: string): number {
    const queryWords = new Set(this.preprocessQuery(query).split(/\s+/));
    const textWords = new Set(this.preprocessQuery(text).split(/\s+/));
    
    // Calculate Jaccard similarity
    const queryWordsArray = Array.from(queryWords);
    const textWordsArray = Array.from(textWords);
    const intersection = new Set(queryWordsArray.filter(word => textWords.has(word)));
    const union = new Set([...queryWordsArray, ...textWordsArray]);
    
    return intersection.size / union.size;
  }

  /**
   * Sanitize query for security
   */
  static sanitizeQuery(query: string): string {
    // Remove HTML tags and their content
    let sanitized = query.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    sanitized = sanitized.replace(/<[^>]*>/g, '');
    
    // Remove script-like content
    sanitized = sanitized.replace(/javascript:/gi, '');
    sanitized = sanitized.replace(/on\w+\s*=/gi, '');
    
    // Remove excessive special characters but keep basic punctuation
    sanitized = sanitized.replace(/[<>{}[\]\\]/g, '');
    
    // Clean up extra whitespace
    sanitized = sanitized.replace(/\s+/g, ' ');
    
    // Limit length
    if (sanitized.length > 1000) {
      sanitized = sanitized.substring(0, 1000);
    }
    
    return sanitized.trim();
  }
}

export default QueryProcessor;