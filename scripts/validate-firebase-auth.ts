#!/usr/bin/env tsx

/**
 * Validation script for Firebase authentication integration
 * Checks that all required files and exports are present
 */

import { existsSync } from 'fs';
import { join } from 'path';

interface ValidationResult {
  name: string;
  passed: boolean;
  message: string;
}

function validateFile(filePath: string, description: string): ValidationResult {
  const fullPath = join(process.cwd(), filePath);
  const exists = existsSync(fullPath);
  
  return {
    name: description,
    passed: exists,
    message: exists ? `✅ ${filePath}` : `❌ ${filePath} not found`,
  };
}

async function validateExports(filePath: string, expectedExports: string[], description: string): Promise<ValidationResult> {
  try {
    const fullPath = join(process.cwd(), filePath);
    if (!existsSync(fullPath)) {
      return {
        name: description,
        passed: false,
        message: `❌ ${filePath} not found`,
      };
    }

    // For TypeScript files, we'll just check if they exist and have the right structure
    // since importing them would require environment variables
    const fs = await import('fs');
    const content = fs.readFileSync(fullPath, 'utf-8');
    
    const missingExports = expectedExports.filter(exp => !content.includes(exp));
    
    if (missingExports.length === 0) {
      return {
        name: description,
        passed: true,
        message: `✅ ${filePath} - all exports found`,
      };
    } else {
      return {
        name: description,
        passed: false,
        message: `❌ ${filePath} - missing exports: ${missingExports.join(', ')}`,
      };
    }
  } catch (error) {
    return {
      name: description,
      passed: false,
      message: `❌ ${filePath} - validation error: ${error}`,
    };
  }
}

async function main() {
  console.log('🔥 Validating Firebase Authentication Integration\n');
  
  const validations: ValidationResult[] = [];
  
  // Check core files exist
  validations.push(validateFile('lib/firebase-admin.ts', 'Firebase Admin SDK'));
  validations.push(validateFile('lib/firebase-client.ts', 'Firebase Client SDK'));
  validations.push(validateFile('lib/auth-middleware.ts', 'Authentication Middleware'));
  validations.push(validateFile('lib/auth-wrapper.tsx', 'Auth Wrapper Components'));
  validations.push(validateFile('lib/auth-client.ts', 'Auth Client Functions'));
  validations.push(validateFile('lib/user-utils.ts', 'User Management Utilities'));
  validations.push(validateFile('lib/hooks/useAuthUser.ts', 'Auth User Hook'));
  
  // Check API routes
  validations.push(validateFile('app/api/auth/register/route.ts', 'Registration API Route'));
  validations.push(validateFile('app/api/auth/me/route.ts', 'User Profile API Route'));
  validations.push(validateFile('app/api/auth/sync/route.ts', 'User Sync API Route'));
  
  // Check exports in key files
  validations.push(await validateExports(
    'lib/firebase-admin.ts',
    ['getFirebaseAdmin', 'verifyIdToken', 'getFirebaseUser'],
    'Firebase Admin Exports'
  ));
  
  validations.push(await validateExports(
    'lib/firebase-client.ts',
    ['getFirebaseAuth', 'getCurrentUserToken', 'isAuthenticated'],
    'Firebase Client Exports'
  ));
  
  validations.push(await validateExports(
    'lib/auth-middleware.ts',
    ['withAuth', 'withOptionalAuth', 'getAuthenticatedUser'],
    'Auth Middleware Exports'
  ));
  
  validations.push(await validateExports(
    'lib/auth-wrapper.tsx',
    ['AuthProvider', 'ProtectedRoute', 'useAuth', 'withAuth'],
    'Auth Wrapper Exports'
  ));
  
  validations.push(await validateExports(
    'lib/auth-client.ts',
    ['signUpWithEmail', 'signInWithEmail', 'signInWithGoogle', 'signOutUser'],
    'Auth Client Exports'
  ));
  
  validations.push(await validateExports(
    'lib/user-utils.ts',
    ['createUser', 'getUserByFirebaseUid', 'updateUser', 'deleteUser'],
    'User Utils Exports'
  ));
  
  // Display results
  console.log('📋 Validation Results:\n');
  
  let passed = 0;
  let failed = 0;
  
  for (const result of validations) {
    console.log(result.message);
    if (result.passed) {
      passed++;
    } else {
      failed++;
    }
  }
  
  console.log('\n📊 Summary:');
  console.log(`✅ Passed: ${passed}`);
  console.log(`❌ Failed: ${failed}`);
  console.log(`📈 Success Rate: ${Math.round((passed / (passed + failed)) * 100)}%`);
  
  if (failed === 0) {
    console.log('\n🎉 Firebase authentication integration validation passed!');
    console.log('\n📝 Implementation includes:');
    console.log('  • Firebase Admin SDK configuration');
    console.log('  • Client-side Firebase Auth integration');
    console.log('  • Authentication middleware for API routes');
    console.log('  • Protected route wrapper components');
    console.log('  • User creation and management utilities');
    console.log('  • Authentication API endpoints');
    console.log('  • React hooks for auth state management');
    
    console.log('\n🔧 Next steps:');
    console.log('  1. Configure Firebase project and get credentials');
    console.log('  2. Update .env.local with Firebase configuration');
    console.log('  3. Test authentication flow with real Firebase project');
    console.log('  4. Implement authentication UI components');
    
    process.exit(0);
  } else {
    console.log('\n⚠️  Some validations failed. Please check the implementation.');
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('Validation error:', error);
  process.exit(1);
});