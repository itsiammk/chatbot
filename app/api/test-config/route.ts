import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/database';
import { getFirebaseAdmin } from '@/lib/firebase-admin';

export async function GET() {
  const results: any = {
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    tests: {},
  };

  // Test MongoDB connection
  try {
    await connectDB();
    results.tests.mongodb = { status: 'success', message: 'Connected to MongoDB' };
  } catch (error) {
    results.tests.mongodb = { 
      status: 'error', 
      message: error instanceof Error ? error.message : 'Unknown error' 
    };
  }

  // Test Firebase Admin
  try {
    const admin = getFirebaseAdmin();
    results.tests.firebaseAdmin = { 
      status: 'success', 
      message: 'Firebase Admin initialized',
      projectId: admin.app.options.projectId 
    };
  } catch (error) {
    results.tests.firebaseAdmin = { 
      status: 'error', 
      message: error instanceof Error ? error.message : 'Unknown error' 
    };
  }

  // Check environment variables (server-side)
  results.tests.serverEnvVars = {
    MONGODB_URI: !!process.env.MONGODB_URI,
    FIREBASE_PROJECT_ID: !!process.env.FIREBASE_PROJECT_ID,
    FIREBASE_PRIVATE_KEY: !!process.env.FIREBASE_PRIVATE_KEY,
    FIREBASE_CLIENT_EMAIL: !!process.env.FIREBASE_CLIENT_EMAIL,
    GEMINI_API_KEY: !!process.env.GEMINI_API_KEY,
  };

  // Check client-side environment variables (these should be available on server too)
  results.tests.clientEnvVars = {
    NEXT_PUBLIC_FIREBASE_API_KEY: !!process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: !!process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: !!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: !!process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: !!process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: !!process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };

  return NextResponse.json(results, { status: 200 });
}