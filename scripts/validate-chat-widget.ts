#!/usr/bin/env tsx

/**
 * Validation script for ChatWidget component
 * Tests the component structure and functionality
 */

import { readFileSync } from 'fs';
import { join } from 'path';

interface ValidationResult {
  test: string;
  passed: boolean;
  message: string;
}

function validateChatWidget(): ValidationResult[] {
  const results: ValidationResult[] = [];
  
  try {
    // Read the ChatWidget component file
    const widgetPath = join(process.cwd(), 'components', 'ChatWidget.tsx');
    const widgetContent = readFileSync(widgetPath, 'utf-8');
    
    // Test 1: Check for floating button UI
    results.push({
      test: 'Floating button UI (56px diameter)',
      passed: widgetContent.includes('w-14 h-14') && widgetContent.includes('rounded-full'),
      message: widgetContent.includes('w-14 h-14') ? 'Found 56px (w-14 h-14) floating button' : 'Missing 56px floating button'
    });
    
    // Test 2: Check for expandable chat panel
    results.push({
      test: 'Expandable chat panel with responsive design',
      passed: widgetContent.includes('sm:w-80 sm:h-96') && widgetContent.includes('fixed inset-0'),
      message: widgetContent.includes('sm:w-80 sm:h-96') ? 'Found responsive chat panel (360px desktop, full-screen mobile)' : 'Missing responsive chat panel'
    });
    
    // Test 3: Check for message history display
    results.push({
      test: 'Message history display',
      passed: widgetContent.includes('messages.map') && widgetContent.includes('overflow-y-auto'),
      message: widgetContent.includes('messages.map') ? 'Found message history display with scrolling' : 'Missing message history display'
    });
    
    // Test 4: Check for typing indicators
    results.push({
      test: 'Typing indicators',
      passed: widgetContent.includes('isTyping') && widgetContent.includes('animate-bounce'),
      message: widgetContent.includes('isTyping') ? 'Found typing indicators with animation' : 'Missing typing indicators'
    });
    
    // Test 5: Check for multi-line input support
    results.push({
      test: 'Multi-line input support',
      passed: widgetContent.includes('textarea') && widgetContent.includes('Shift+Enter'),
      message: widgetContent.includes('textarea') ? 'Found textarea with Shift+Enter support' : 'Missing multi-line input support'
    });
    
    // Test 6: Check for send functionality
    results.push({
      test: 'Send functionality',
      passed: widgetContent.includes('handleSubmit') && widgetContent.includes('sendMessage'),
      message: widgetContent.includes('handleSubmit') ? 'Found send functionality' : 'Missing send functionality'
    });
    
    // Test 7: Check for accessibility features
    results.push({
      test: 'Accessibility features (aria-live, keyboard navigation)',
      passed: widgetContent.includes('aria-live') && widgetContent.includes('aria-label') && widgetContent.includes('Escape'),
      message: widgetContent.includes('aria-live') ? 'Found accessibility features (aria-live, labels, keyboard nav)' : 'Missing accessibility features'
    });
    
    // Test 8: Check for responsive design
    results.push({
      test: 'Responsive design',
      passed: widgetContent.includes('sm:') && widgetContent.includes('fixed inset-0'),
      message: widgetContent.includes('sm:') ? 'Found responsive design classes' : 'Missing responsive design'
    });
    
    // Test 9: Check for error handling (in hook or component)
    let hasErrorHandling = widgetContent.includes('error') && widgetContent.includes('catch');
    
    // Also check the hook file
    try {
      const hookPath = join(process.cwd(), 'lib', 'hooks', 'useChatWidget.ts');
      const hookContent = readFileSync(hookPath, 'utf-8');
      hasErrorHandling = hasErrorHandling || (hookContent.includes('error') && hookContent.includes('catch'));
    } catch (e) {
      // Hook file not found, continue with widget check only
    }
    
    results.push({
      test: 'Error handling',
      passed: hasErrorHandling,
      message: hasErrorHandling ? 'Found error handling' : 'Missing error handling'
    });
    
    // Test 10: Check for rate limiting feedback (in hook or component)
    let hasRateLimiting = widgetContent.includes('429') && widgetContent.includes('Rate limit exceeded');
    
    // Also check the hook file
    try {
      const hookPath = join(process.cwd(), 'lib', 'hooks', 'useChatWidget.ts');
      const hookContent = readFileSync(hookPath, 'utf-8');
      hasRateLimiting = hasRateLimiting || (hookContent.includes('429') && hookContent.includes('Rate limit exceeded'));
    } catch (e) {
      // Hook file not found, continue with widget check only
    }
    
    results.push({
      test: 'Rate limiting feedback',
      passed: hasRateLimiting,
      message: hasRateLimiting ? 'Found rate limiting feedback' : 'Missing rate limiting feedback'
    });
    
  } catch (error) {
    results.push({
      test: 'File accessibility',
      passed: false,
      message: `Failed to read ChatWidget.tsx: ${error}`
    });
  }
  
  // Check for custom hook
  try {
    const hookPath = join(process.cwd(), 'lib', 'hooks', 'useChatWidget.ts');
    const hookContent = readFileSync(hookPath, 'utf-8');
    
    results.push({
      test: 'Custom hook implementation',
      passed: hookContent.includes('useChatWidget') && hookContent.includes('sendMessage'),
      message: hookContent.includes('useChatWidget') ? 'Found useChatWidget custom hook' : 'Missing custom hook'
    });
    
  } catch (error) {
    results.push({
      test: 'Custom hook',
      passed: false,
      message: `Failed to read useChatWidget.ts: ${error}`
    });
  }
  
  // Check for embed script
  try {
    const embedPath = join(process.cwd(), 'components', 'EmbedScript.tsx');
    const embedContent = readFileSync(embedPath, 'utf-8');
    
    results.push({
      test: 'Embed script component',
      passed: embedContent.includes('EmbedScript') && embedContent.includes('/api/embed/config'),
      message: embedContent.includes('EmbedScript') ? 'Found EmbedScript component' : 'Missing embed script component'
    });
    
  } catch (error) {
    results.push({
      test: 'Embed script',
      passed: false,
      message: `Failed to read EmbedScript.tsx: ${error}`
    });
  }
  
  return results;
}

function main() {
  console.log('🧪 Validating ChatWidget Component Implementation...\n');
  
  const results = validateChatWidget();
  const passed = results.filter(r => r.passed).length;
  const total = results.length;
  
  results.forEach(result => {
    const icon = result.passed ? '✅' : '❌';
    console.log(`${icon} ${result.test}`);
    if (!result.passed || process.env.VERBOSE) {
      console.log(`   ${result.message}`);
    }
  });
  
  console.log(`\n📊 Results: ${passed}/${total} tests passed`);
  
  if (passed === total) {
    console.log('🎉 All ChatWidget component tests passed!');
    console.log('\n📝 Next steps:');
    console.log('   1. Visit http://localhost:3000/test-widget to test the widget');
    console.log('   2. Test on mobile devices for responsive behavior');
    console.log('   3. Test with screen readers for accessibility');
    console.log('   4. Test the embed functionality on external sites');
  } else {
    console.log('⚠️  Some tests failed. Please review the implementation.');
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}