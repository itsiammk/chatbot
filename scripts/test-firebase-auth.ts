#!/usr/bin/env tsx

/**
 * Test script for Firebase authentication integration
 * Tests Firebase Admin SDK configuration and authentication utilities
 */

import { config } from '../lib/config';
import { getFirebaseAdmin } from '../lib/firebase-admin';
import { createUser, getUserByFirebaseUid } from '../lib/user-utils';
import { connectDB } from '../lib/database';

async function testFirebaseAdmin() {
  console.log('🔥 Testing Firebase Admin SDK...');
  
  try {
    // Test Firebase Admin initialization
    const auth = getFirebaseAdmin();
    console.log('✅ Firebase Admin SDK initialized successfully');
    
    // Test configuration
    console.log('📋 Configuration check:');
    console.log(`  Project ID: ${config.firebase.projectId}`);
    console.log(`  Client Email: ${config.firebase.clientEmail}`);
    console.log(`  Private Key: ${config.firebase.privateKey ? '[CONFIGURED]' : '[MISSING]'}`);
    
    return true;
  } catch (error) {
    console.error('❌ Firebase Admin SDK test failed:', error);
    return false;
  }
}

async function testDatabaseConnection() {
  console.log('\n📊 Testing database connection...');
  
  try {
    await connectDB();
    console.log('✅ Database connection successful');
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    return false;
  }
}

async function testUserUtilities() {
  console.log('\n👤 Testing user utilities...');
  
  try {
    // Test creating a test user (this will fail if user exists, which is fine)
    const testUid = 'test-firebase-uid-' + Date.now();
    const testEmail = `test-${Date.now()}@example.com`;
    
    console.log(`  Creating test user with UID: ${testUid}`);
    
    const user = await createUser({
      firebaseUid: testUid,
      email: testEmail,
      name: 'Test User',
      plan: 'free',
    });
    
    console.log('✅ User created successfully:', {
      id: user._id,
      email: user.email,
      name: user.name,
      plan: user.plan,
    });
    
    // Test getting user by Firebase UID
    const retrievedUser = await getUserByFirebaseUid(testUid);
    if (retrievedUser) {
      console.log('✅ User retrieval successful');
    } else {
      console.log('❌ User retrieval failed');
      return false;
    }
    
    return true;
  } catch (error) {
    if (error instanceof Error && error.message === 'User already exists') {
      console.log('⚠️  Test user already exists (this is fine for testing)');
      return true;
    }
    console.error('❌ User utilities test failed:', error);
    return false;
  }
}

async function main() {
  console.log('🚀 Starting Firebase Authentication Integration Tests\n');
  
  const tests = [
    { name: 'Firebase Admin SDK', test: testFirebaseAdmin },
    { name: 'Database Connection', test: testDatabaseConnection },
    { name: 'User Utilities', test: testUserUtilities },
  ];
  
  let passed = 0;
  let failed = 0;
  
  for (const { name, test } of tests) {
    try {
      const result = await test();
      if (result) {
        passed++;
      } else {
        failed++;
      }
    } catch (error) {
      console.error(`❌ ${name} test threw an error:`, error);
      failed++;
    }
  }
  
  console.log('\n📊 Test Results:');
  console.log(`✅ Passed: ${passed}`);
  console.log(`❌ Failed: ${failed}`);
  console.log(`📈 Success Rate: ${Math.round((passed / (passed + failed)) * 100)}%`);
  
  if (failed === 0) {
    console.log('\n🎉 All Firebase authentication integration tests passed!');
    process.exit(0);
  } else {
    console.log('\n⚠️  Some tests failed. Please check the configuration and try again.');
    process.exit(1);
  }
}

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Run the tests
main().catch((error) => {
  console.error('Test runner error:', error);
  process.exit(1);
});