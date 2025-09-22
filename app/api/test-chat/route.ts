import { NextRequest, NextResponse } from 'next/server';
import { chatProcessor } from '../../../lib/services/chat-processor';
import { QueryProcessor } from '../../../lib/services/query-processor';
import { ConfidenceScorer } from '../../../lib/services/confidence-scorer';

/**
 * Test endpoint for chat processing engine
 * This endpoint allows testing the chat processor without requiring full database setup
 */
export async function POST(request: NextRequest) {
  try {
    const { message, mode = 'analysis' } = await request.json();
    
    if (!message) {
      return NextResponse.json(
        { error: 'Message is required' },
        { status: 400 }
      );
    }

    switch (mode) {
      case 'analysis':
        // Test query analysis
        const analysis = QueryProcessor.analyzeQuery(message);
        return NextResponse.json({
          success: true,
          mode: 'analysis',
          input: message,
          result: analysis,
        });

      case 'preprocessing':
        // Test query preprocessing
        const processed = QueryProcessor.preprocessQuery(message);
        const keywords = QueryProcessor.extractKeywords(message);
        const variations = QueryProcessor.generateSearchVariations(message);
        
        return NextResponse.json({
          success: true,
          mode: 'preprocessing',
          input: message,
          result: {
            processed,
            keywords,
            variations,
          },
        });

      case 'confidence':
        // Test confidence scoring with mock data
        const mockKnowledgeItem = {
          _id: 'mock-id',
          question: 'How do I reset my password?',
          answer: 'To reset your password, go to settings and click on "Reset Password".',
          searchableText: 'how do i reset my password to reset your password go to settings and click on reset password',
          tags: ['password', 'reset', 'account'],
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        const queryAnalysis = QueryProcessor.analyzeQuery(message);
        const confidence = ConfidenceScorer.calculateConfidence({
          query: message,
          queryAnalysis,
          knowledgeItem: mockKnowledgeItem as any,
          textScore: 1.2, // Mock text score
        });

        return NextResponse.json({
          success: true,
          mode: 'confidence',
          input: message,
          result: {
            confidence,
            mockItem: {
              question: mockKnowledgeItem.question,
              answer: mockKnowledgeItem.answer,
            },
          },
        });

      case 'strategy':
        // Test result set analysis
        const mockResults = [
          { confidence: 0.85, item: { _id: '1', question: 'Password reset help' } },
          { confidence: 0.65, item: { _id: '2', question: 'Account login issues' } },
          { confidence: 0.45, item: { _id: '3', question: 'General support' } },
        ];

        const strategy = ConfidenceScorer.analyzeResultSet(mockResults as any);
        
        return NextResponse.json({
          success: true,
          mode: 'strategy',
          input: message,
          result: {
            strategy,
            mockResults: mockResults.map(r => ({
              confidence: r.confidence,
              question: r.item.question,
            })),
          },
        });

      default:
        return NextResponse.json(
          { error: 'Invalid mode. Use: analysis, preprocessing, confidence, or strategy' },
          { status: 400 }
        );
    }

  } catch (error) {
    console.error('Test chat error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    message: 'Chat Processing Engine Test Endpoint',
    usage: {
      endpoint: '/api/test-chat',
      method: 'POST',
      modes: [
        'analysis - Full query analysis',
        'preprocessing - Query preprocessing and keyword extraction',
        'confidence - Confidence scoring with mock data',
        'strategy - Result set analysis and strategy determination',
      ],
      example: {
        message: 'How do I reset my password?',
        mode: 'analysis',
      },
    },
  });
}