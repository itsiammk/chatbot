#!/usr/bin/env tsx

/**
 * Test script for chat processing API endpoint
 */

interface TestRequest {
  message: string;
  mode: string;
}

const testCases: TestRequest[] = [
  { message: 'How do I reset my password?', mode: 'analysis' },
  { message: 'I am having trouble with my account login', mode: 'preprocessing' },
  { message: 'Reset my password please', mode: 'confidence' },
  { message: 'Help me with billing issues', mode: 'strategy' },
];

async function testChatAPI(): Promise<void> {
  console.log('🧪 Testing Chat Processing API...\n');
  
  const baseUrl = 'http://localhost:3000';
  
  for (const testCase of testCases) {
    console.log(`📝 Testing: "${testCase.message}" (mode: ${testCase.mode})`);
    
    try {
      const response = await fetch(`${baseUrl}/api/test-chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(testCase),
      });
      
      if (!response.ok) {
        console.log(`❌ HTTP ${response.status}: ${response.statusText}`);
        continue;
      }
      
      const result = await response.json();
      
      if (result.success) {
        console.log(`✅ Success`);
        console.log(`   Mode: ${result.mode}`);
        
        switch (result.mode) {
          case 'analysis':
            console.log(`   Intent: ${result.result.intent}`);
            console.log(`   Complexity: ${result.result.complexity}`);
            console.log(`   Keywords: [${result.result.keywords.slice(0, 5).join(', ')}]`);
            break;
            
          case 'preprocessing':
            console.log(`   Processed: "${result.result.processed}"`);
            console.log(`   Keywords: [${result.result.keywords.slice(0, 5).join(', ')}]`);
            console.log(`   Variations: ${result.result.variations.length} generated`);
            break;
            
          case 'confidence':
            console.log(`   Overall Confidence: ${result.result.confidence.overall.toFixed(3)}`);
            console.log(`   Text Match: ${result.result.confidence.textMatch.toFixed(3)}`);
            console.log(`   Semantic Match: ${result.result.confidence.semanticMatch.toFixed(3)}`);
            break;
            
          case 'strategy':
            console.log(`   Strategy: ${result.result.strategy.strategy}`);
            console.log(`   Recommendation: ${result.result.strategy.recommendation}`);
            break;
        }
      } else {
        console.log(`❌ Failed: ${result.error}`);
      }
      
    } catch (error) {
      console.log(`💥 Error: ${error}`);
    }
    
    console.log('');
  }
}

async function main(): Promise<void> {
  console.log('🚀 Starting Chat Processing API Tests\n');
  console.log('Note: Make sure the development server is running on localhost:3000\n');
  
  try {
    await testChatAPI();
    console.log('✨ API testing completed!');
  } catch (error) {
    console.error('💥 Test failed:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}