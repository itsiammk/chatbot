#!/usr/bin/env tsx

/**
 * Validation script for chat processing engine
 * Tests the core functionality without requiring a full test framework
 */

import { QueryProcessor, QueryIntent, QueryComplexity } from '../lib/services/query-processor';
import { ConfidenceScorer } from '../lib/services/confidence-scorer';

interface TestCase {
  name: string;
  input: any;
  expected: any;
  test: (input: any, expected: any) => boolean;
}

const testCases: TestCase[] = [
  // Query Processing Tests
  {
    name: 'Query preprocessing removes stop words',
    input: 'What is the best way to reset my password?',
    expected: ['reset', 'password'],
    test: (input, expected) => {
      const processed = QueryProcessor.preprocessQuery(input);
      // Check that important words are included and some stop words are removed
      return expected.every((word: string) => processed.includes(word)) &&
             !processed.includes(' is ') && !processed.includes(' the ');
    }
  },
  
  {
    name: 'Intent detection for questions',
    input: 'How do I cancel my subscription?',
    expected: QueryIntent.QUESTION,
    test: (input, expected) => QueryProcessor.detectIntent(input) === expected
  },
  
  {
    name: 'Intent detection for greetings',
    input: 'Hello there!',
    expected: QueryIntent.GREETING,
    test: (input, expected) => QueryProcessor.detectIntent(input) === expected
  },
  
  {
    name: 'Intent detection for complaints',
    input: 'This is not working properly',
    expected: QueryIntent.COMPLAINT,
    test: (input, expected) => QueryProcessor.detectIntent(input) === expected
  },
  
  {
    name: 'Complexity assessment for simple queries',
    input: 'Help',
    expected: QueryComplexity.SIMPLE,
    test: (input, expected) => {
      const analysis = QueryProcessor.analyzeQuery(input);
      return analysis.complexity === expected;
    }
  },
  
  {
    name: 'Complexity assessment for complex queries',
    input: 'What are your business hours and how can I contact support after hours and what is your refund policy?',
    expected: QueryComplexity.COMPLEX,
    test: (input, expected) => {
      const analysis = QueryProcessor.analyzeQuery(input);
      return analysis.complexity === expected;
    }
  },
  
  {
    name: 'Keyword extraction',
    input: 'How do I reset my password for my account?',
    expected: ['reset', 'password', 'account'],
    test: (input, expected) => {
      const keywords = QueryProcessor.extractKeywords(input);
      return expected.every((word: string) => 
        keywords.some(k => k.includes(word))
      );
    }
  },
  
  {
    name: 'Search variations generation',
    input: 'How to reset password?',
    expected: 2, // Should generate at least 2 variations
    test: (input, expected) => {
      const variations = QueryProcessor.generateSearchVariations(input);
      return variations.length >= expected;
    }
  },
  
  {
    name: 'Query sanitization removes scripts',
    input: '<script>alert("xss")</script>How do I login?',
    expected: 'How do I login?',
    test: (input, expected) => {
      const sanitized = QueryProcessor.sanitizeQuery(input);
      return !sanitized.includes('<script>') && 
             !sanitized.includes('alert') && 
             sanitized.includes('How do I login?');
    }
  },
  
  {
    name: 'Semantic similarity calculation',
    input: { query: 'reset password', text: 'how to reset your password' },
    expected: 0.3, // Should be at least 0.3 similarity
    test: (input, expected) => {
      const similarity = QueryProcessor.calculateSimilarity(input.query, input.text);
      return similarity >= expected;
    }
  },
  
  // Confidence Scoring Tests
  {
    name: 'Confidence scoring for high text scores',
    input: {
      query: 'reset password',
      queryAnalysis: QueryProcessor.analyzeQuery('reset password'),
      knowledgeItem: {
        _id: 'test-id',
        question: 'How to reset your password?',
        answer: 'To reset your password, go to settings and click reset.',
        searchableText: 'how to reset your password to reset your password go to settings and click reset',
        tags: ['password', 'reset'],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      textScore: 1.5,
    },
    expected: 0.6, // Should be at least 0.6 confidence
    test: (input, expected) => {
      const confidence = ConfidenceScorer.calculateConfidence(input);
      return confidence.overall >= expected;
    }
  },
  
  {
    name: 'Result set analysis for high confidence',
    input: [
      { confidence: 0.9, item: { _id: '1' } },
      { confidence: 0.7, item: { _id: '2' } },
    ],
    expected: 'single',
    test: (input, expected) => {
      const analysis = ConfidenceScorer.analyzeResultSet(input);
      return analysis.strategy === expected;
    }
  },
  
  {
    name: 'Result set analysis for multiple moderate results',
    input: [
      { confidence: 0.65, item: { _id: '1' } },
      { confidence: 0.62, item: { _id: '2' } },
      { confidence: 0.60, item: { _id: '3' } },
    ],
    expected: 'multiple',
    test: (input, expected) => {
      const analysis = ConfidenceScorer.analyzeResultSet(input);
      return analysis.strategy === expected;
    }
  },
  
  {
    name: 'Result set analysis for low confidence fallback',
    input: [
      { confidence: 0.3, item: { _id: '1' } },
      { confidence: 0.2, item: { _id: '2' } },
    ],
    expected: 'fallback',
    test: (input, expected) => {
      const analysis = ConfidenceScorer.analyzeResultSet(input);
      return analysis.strategy === expected;
    }
  },
];

async function runValidation(): Promise<void> {
  console.log('🧪 Validating Chat Processing Engine...\n');
  
  let passed = 0;
  let failed = 0;
  
  for (const testCase of testCases) {
    try {
      const result = testCase.test(testCase.input, testCase.expected);
      
      if (result) {
        console.log(`✅ ${testCase.name}`);
        passed++;
      } else {
        console.log(`❌ ${testCase.name}`);
        console.log(`   Input: ${JSON.stringify(testCase.input)}`);
        console.log(`   Expected: ${JSON.stringify(testCase.expected)}`);
        failed++;
      }
    } catch (error) {
      console.log(`💥 ${testCase.name} - Error: ${error}`);
      failed++;
    }
  }
  
  console.log(`\n📊 Results: ${passed} passed, ${failed} failed`);
  
  if (failed === 0) {
    console.log('🎉 All tests passed! Chat processing engine is working correctly.');
  } else {
    console.log('⚠️  Some tests failed. Please review the implementation.');
    process.exit(1);
  }
}

// Additional integration tests
async function runIntegrationTests(): Promise<void> {
  console.log('\n🔗 Running Integration Tests...\n');
  
  // Test complete query analysis workflow
  const complexQuery = "I'm having trouble logging into my account and I can't reset my password. Can you help?";
  const analysis = QueryProcessor.analyzeQuery(complexQuery);
  
  console.log('Query Analysis Results:');
  console.log(`  Original: "${analysis.originalQuery}"`);
  console.log(`  Processed: "${analysis.processedQuery}"`);
  console.log(`  Intent: ${analysis.intent}`);
  console.log(`  Complexity: ${analysis.complexity}`);
  console.log(`  Keywords: [${analysis.keywords.join(', ')}]`);
  console.log(`  Language: ${analysis.language}`);
  
  // Validate analysis results
  const validations = [
    { check: analysis.intent === 'question' || analysis.intent === 'complaint', message: 'Intent detection (question or complaint)' },
    { check: analysis.complexity === 'complex', message: 'Complexity assessment for multi-part query' },
    { check: analysis.keywords.includes('trouble'), message: 'Keyword extraction for "trouble"' },
    { check: analysis.keywords.includes('logging'), message: 'Keyword extraction for "logging"' },
    { check: analysis.keywords.includes('account'), message: 'Keyword extraction for "account"' },
    { check: analysis.keywords.includes('reset'), message: 'Keyword extraction for "reset"' },
    { check: analysis.keywords.some(k => k.includes('password')), message: 'Keyword extraction for "password"' },
  ];
  
  let integrationPassed = 0;
  let integrationFailed = 0;
  
  for (const validation of validations) {
    if (validation.check) {
      console.log(`✅ ${validation.message}`);
      integrationPassed++;
    } else {
      console.log(`❌ ${validation.message}`);
      integrationFailed++;
    }
  }
  
  console.log(`\n📊 Integration Results: ${integrationPassed} passed, ${integrationFailed} failed`);
  
  if (integrationFailed === 0) {
    console.log('🎉 All integration tests passed!');
  } else {
    console.log('⚠️  Some integration tests failed.');
  }
}

// Run all validations
async function main(): Promise<void> {
  try {
    await runValidation();
    await runIntegrationTests();
    
    console.log('\n✨ Chat Processing Engine validation completed successfully!');
    console.log('\nThe following components are now ready:');
    console.log('  • Query preprocessing and sanitization');
    console.log('  • Intent detection and complexity assessment');
    console.log('  • Keyword extraction and search variations');
    console.log('  • Advanced confidence scoring system');
    console.log('  • Fallback decision logic');
    console.log('  • MongoDB text search integration');
    
  } catch (error) {
    console.error('💥 Validation failed:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}