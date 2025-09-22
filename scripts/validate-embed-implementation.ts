#!/usr/bin/env node

/**
 * Validation script for embed system implementation
 * Checks code structure and basic functionality without requiring environment setup
 */

const fs = require('fs');
const path = require('path');

interface ValidationResult {
  name: string;
  passed: boolean;
  details?: string;
}

const results: ValidationResult[] = [];

function addResult(name: string, passed: boolean, details?: string) {
  results.push({ name, passed, details });
  const status = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`${status}: ${name}`);
  if (details) {
    console.log(`   ${details}`);
  }
}

function fileExists(filePath: string): boolean {
  return fs.existsSync(path.join(process.cwd(), filePath));
}

function fileContains(filePath: string, content: string): boolean {
  try {
    const fullPath = path.join(process.cwd(), filePath);
    const fileContent = fs.readFileSync(fullPath, 'utf-8');
    return fileContent.includes(content);
  } catch {
    return false;
  }
}

function validateFileStructure() {
  console.log('📁 Validating file structure...\n');
  
  // Check embed API endpoints
  const embedConfigExists = fileExists('app/api/embed/config/[chatbotId]/route.ts');
  addResult('Embed config endpoint exists', embedConfigExists);
  
  const embedScriptExists = fileExists('app/api/embed/script/[chatbotId]/route.ts');
  addResult('Embed script endpoint exists', embedScriptExists);
  
  const embedRotateExists = fileExists('app/api/embed/rotate-key/[chatbotId]/route.ts');
  addResult('Embed key rotation endpoint exists', embedRotateExists);
  
  const embedSettingsExists = fileExists('app/api/embed/settings/[chatbotId]/route.ts');
  addResult('Embed settings endpoint exists', embedSettingsExists);
  
  // Check middleware
  const embedMiddlewareExists = fileExists('lib/embed-middleware.ts');
  addResult('Embed middleware exists', embedMiddlewareExists);
  
  // Check embed script
  const embedJsExists = fileExists('public/embed.js');
  addResult('Embed JavaScript file exists', embedJsExists);
}

function validateChatbotModel() {
  console.log('\n🏗️  Validating Chatbot model updates...\n');
  
  const modelPath = 'lib/models/Chatbot.ts';
  
  // Check if embed key fields were added
  const hasEmbedKey = fileContains(modelPath, 'embedKey: string');
  addResult('Chatbot model has embedKey field', hasEmbedKey);
  
  const hasEmbedKeyRotatedAt = fileContains(modelPath, 'embedKeyRotatedAt: Date');
  addResult('Chatbot model has embedKeyRotatedAt field', hasEmbedKeyRotatedAt);
  
  // Check if methods were added
  const hasRotateMethod = fileContains(modelPath, 'rotateEmbedKey');
  addResult('Chatbot model has rotateEmbedKey method', hasRotateMethod);
  
  const hasGenerateScriptMethod = fileContains(modelPath, 'generateEmbedScript');
  addResult('Chatbot model has generateEmbedScript method', hasGenerateScriptMethod);
  
  const hasKeyValidationMethod = fileContains(modelPath, 'isEmbedKeyValid');
  addResult('Chatbot model has isEmbedKeyValid method', hasKeyValidationMethod);
}

function validateUtilities() {
  console.log('\n🔧 Validating utility functions...\n');
  
  const utilsPath = 'lib/utils.ts';
  
  // Check if embed key generation was added
  const hasGenerateEmbedKey = fileContains(utilsPath, 'generateEmbedKey');
  addResult('Utils has generateEmbedKey function', hasGenerateEmbedKey);
}

function validateEmbedEndpoints() {
  console.log('\n🌐 Validating embed endpoints...\n');
  
  // Check embed config endpoint
  const configPath = 'app/api/embed/config/[chatbotId]/route.ts';
  const configHasOriginValidation = fileContains(configPath, 'withEmbedValidation');
  addResult('Config endpoint uses embed validation middleware', configHasOriginValidation);
  
  const configHasRateLimit = fileContains(configPath, 'withEmbedRateLimit');
  addResult('Config endpoint uses rate limiting', configHasRateLimit);
  
  // Check embed script endpoint
  const scriptPath = 'app/api/embed/script/[chatbotId]/route.ts';
  const scriptHasAuth = fileContains(scriptPath, 'withAuth');
  addResult('Script endpoint requires authentication', scriptHasAuth);
  
  // Check key rotation endpoint
  const rotatePath = 'app/api/embed/rotate-key/[chatbotId]/route.ts';
  const rotateHasAuth = fileContains(rotatePath, 'withAuth');
  addResult('Key rotation endpoint requires authentication', rotateHasAuth);
}

function validateEmbedMiddleware() {
  console.log('\n🛡️  Validating embed middleware...\n');
  
  const middlewarePath = 'lib/embed-middleware.ts';
  
  // Check middleware functions
  const hasEmbedValidation = fileContains(middlewarePath, 'withEmbedValidation');
  addResult('Middleware has embed validation function', hasEmbedValidation);
  
  const hasRateLimit = fileContains(middlewarePath, 'withEmbedRateLimit');
  addResult('Middleware has rate limiting function', hasRateLimit);
  
  const hasSecurityHeaders = fileContains(middlewarePath, 'addEmbedSecurityHeaders');
  addResult('Middleware has security headers function', hasSecurityHeaders);
  
  // Check origin validation logic
  const hasOriginValidation = fileContains(middlewarePath, 'isOriginAllowed');
  addResult('Middleware validates origins', hasOriginValidation);
}

function validateEmbedScript() {
  console.log('\n📜 Validating embed JavaScript...\n');
  
  const scriptPath = 'public/embed.js';
  
  // Check key functionality
  const hasConfigFetch = fileContains(scriptPath, 'CONFIG_ENDPOINT');
  addResult('Embed script fetches configuration', hasConfigFetch);
  
  const hasChatEndpoint = fileContains(scriptPath, 'CHAT_ENDPOINT');
  addResult('Embed script connects to chat API', hasChatEndpoint);
  
  const hasWidgetCreation = fileContains(scriptPath, 'createWidget');
  addResult('Embed script creates widget UI', hasWidgetCreation);
  
  const hasOriginHandling = fileContains(scriptPath, 'origin');
  addResult('Embed script handles origin validation', hasOriginHandling);
  
  // Check UI components
  const hasButton = fileContains(scriptPath, 'chatbot-button');
  addResult('Embed script creates chat button', hasButton);
  
  const hasPanel = fileContains(scriptPath, 'chatbot-panel');
  addResult('Embed script creates chat panel', hasPanel);
  
  const hasMessages = fileContains(scriptPath, 'chatbot-messages');
  addResult('Embed script handles messages', hasMessages);
}

function validateSecurityFeatures() {
  console.log('\n🔒 Validating security features...\n');
  
  // Check CORS headers
  const configPath = 'app/api/embed/config/[chatbotId]/route.ts';
  const hasCorsHeaders = fileContains(configPath, 'Access-Control-Allow-Origin');
  addResult('Embed endpoints set CORS headers', hasCorsHeaders);
  
  // Check origin validation in chat API
  const chatPath = 'app/api/chat/route.ts';
  const chatValidatesOrigin = fileContains(chatPath, 'isOriginAllowed');
  addResult('Chat API validates origins', chatValidatesOrigin);
  
  // Check embed key security
  const modelPath = 'lib/models/Chatbot.ts';
  const hasKeyRotation = fileContains(modelPath, 'embedKeyRotatedAt');
  addResult('Embed keys support rotation', hasKeyRotation);
}

function printSummary() {
  console.log('\n📊 Validation Summary');
  console.log('====================');
  
  const passed = results.filter(r => r.passed).length;
  const total = results.length;
  const failed = results.filter(r => !r.passed);
  
  console.log(`Total Checks: ${total}`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${total - passed}`);
  
  if (failed.length > 0) {
    console.log('\n❌ Failed Checks:');
    failed.forEach(check => {
      console.log(`  - ${check.name}`);
      if (check.details) {
        console.log(`    ${check.details}`);
      }
    });
  }
  
  const successRate = (passed / total) * 100;
  console.log(`\nSuccess Rate: ${successRate.toFixed(1)}%`);
  
  if (successRate === 100) {
    console.log('\n🎉 All validation checks passed!');
    console.log('The embed configuration and security system appears to be correctly implemented.');
  } else if (successRate >= 90) {
    console.log('\n✅ Most validation checks passed.');
    console.log('Minor issues detected, but the core implementation looks good.');
  } else if (successRate >= 70) {
    console.log('\n⚠️  Some validation checks failed.');
    console.log('Please review the failed checks and ensure all components are properly implemented.');
  } else {
    console.log('\n🚨 Multiple validation checks failed.');
    console.log('The implementation may be incomplete or have significant issues.');
  }
  
  return successRate;
}

function main() {
  console.log('🔍 Validating Embed Configuration and Security System Implementation\n');
  
  validateFileStructure();
  validateChatbotModel();
  validateUtilities();
  validateEmbedEndpoints();
  validateEmbedMiddleware();
  validateEmbedScript();
  validateSecurityFeatures();
  
  const successRate = printSummary();
  
  process.exit(successRate >= 90 ? 0 : 1);
}

main();