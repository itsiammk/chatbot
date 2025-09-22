import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, Auth, connectAuthEmulator } from 'firebase/auth';

let app: FirebaseApp;
let auth: Auth;

/**
 * Firebase client configuration
 */
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'demo-api-key',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'demo-project.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'demo-project',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'demo-project.appspot.com',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '123456789',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:123456789:web:abcdef123456',
};

// Check if we're in development mode with invalid config
const isDevelopmentMode = false; // Disabled - use real Firebase config

/**
 * Initialize Firebase client app
 */
function initializeFirebaseClient(): FirebaseApp {
  if (getApps().length === 0) {
    console.log('🔥 Initializing Firebase app with config:', {
      apiKey: firebaseConfig.apiKey?.substring(0, 10) + '...',
      authDomain: firebaseConfig.authDomain,
      projectId: firebaseConfig.projectId,
    });
    app = initializeApp(firebaseConfig);
    console.log('✅ Firebase app initialized');
  } else {
    app = getApps()[0];
    console.log('🔥 Using existing Firebase app');
  }
  
  return app;
}

/**
 * Get Firebase Auth instance
 */
export function getFirebaseAuth(): Auth | null {
  console.log('🔥 Firebase Auth Debug:', {
    isDevelopmentMode,
    hasApiKey: !!process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.substring(0, 10) + '...',
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    actualConfig: {
      apiKey: firebaseConfig.apiKey?.substring(0, 10) + '...',
      authDomain: firebaseConfig.authDomain,
      projectId: firebaseConfig.projectId,
    }
  });

  // Validate required Firebase config
  if (!firebaseConfig.apiKey || firebaseConfig.apiKey === 'demo-api-key') {
    console.error('❌ Firebase API key is missing or invalid');
    return null;
  }

  if (!firebaseConfig.authDomain || firebaseConfig.authDomain === 'demo-project.firebaseapp.com') {
    console.error('❌ Firebase auth domain is missing or invalid');
    return null;
  }

  if (!firebaseConfig.projectId || firebaseConfig.projectId === 'demo-project') {
    console.error('❌ Firebase project ID is missing or invalid');
    return null;
  }

  if (!auth) {
    try {
      console.log('🔥 Initializing Firebase Auth...');
      const app = initializeFirebaseClient();
      auth = getAuth(app);
      console.log('✅ Firebase Auth initialized successfully');
      
      // Skip emulator connection - use production Firebase Auth
      console.log('🔧 Using production Firebase Auth (emulator disabled)');
    } catch (err) {
      console.error('❌ Firebase Auth initialization failed:', err);
      return null;
    }
  }
  
  return auth;
}

/**
 * Get current user's ID token
 * @param forceRefresh - Force token refresh
 * @returns ID token string or null if not authenticated
 */
export async function getCurrentUserToken(forceRefresh = false): Promise<string | null> {
  const auth = getFirebaseAuth();
  
  // Return mock token in development mode
  if (!auth) {
    return isDevelopmentMode ? 'mock-dev-token' : null;
  }
  
  const user = auth.currentUser;
  
  if (!user) {
    return null;
  }
  
  try {
    const token = await user.getIdToken(forceRefresh);
    return token;
  } catch (error) {
    console.error('Error getting user token:', error);
    return null;
  }
}

/**
 * Check if user is authenticated
 */
export function isAuthenticated(): boolean {
  const auth = getFirebaseAuth();
  
  // In development mode, always return true for mock auth
  if (!auth) {
    return isDevelopmentMode;
  }
  
  return !!auth.currentUser;
}

export { firebaseConfig };