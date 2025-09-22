'use client';

import { 
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  User as FirebaseUser
} from 'firebase/auth';
import { getFirebaseAuth, getCurrentUserToken } from './firebase-client';

export interface AuthError {
  code: string;
  message: string;
}

export interface SignUpData {
  email: string;
  password: string;
  name: string;
}

export interface SignInData {
  email: string;
  password: string;
}

/**
 * Sign up with email and password
 */
export async function signUpWithEmail({ email, password, name }: SignUpData): Promise<FirebaseUser> {
  try {
    console.log('🔥 Starting signup process for:', email);
    
    const auth = getFirebaseAuth();
    if (!auth) {
      console.error('❌ Firebase Auth is null');
      // In development mode, provide helpful error message
      if (process.env.NODE_ENV === 'development') {
        throw new Error('Firebase Auth is not configured. Please check SETUP.md for configuration instructions.');
      }
      throw new Error('Firebase Auth is not available. Please check your configuration.');
    }
    
    console.log('✅ Firebase Auth is available, creating user...');
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    console.log('✅ User created in Firebase:', userCredential.user.uid);
    
    // Update user profile with name
    console.log('📝 Updating user profile...');
    await updateProfile(userCredential.user, {
      displayName: name,
    });
    console.log('✅ User profile updated');
    
    // Register user in our database
    console.log('💾 Getting ID token for database registration...');
    const idToken = await getCurrentUserToken();
    if (idToken) {
      console.log('💾 Registering user in database...');
      await registerUserInDatabase(idToken, { email, name });
      console.log('✅ User registered in database');
    } else {
      console.warn('⚠️ No ID token available for database registration');
    }
    
    console.log('🎉 Signup process completed successfully');
    return userCredential.user;
  } catch (error: any) {
    console.error('❌ Sign up error:', error);
    throw {
      code: error.code || 'auth/unknown-error',
      message: getAuthErrorMessage(error.code) || error.message,
    } as AuthError;
  }
}

/**
 * Sign in with email and password
 */
export async function signInWithEmail({ email, password }: SignInData): Promise<FirebaseUser> {
  try {
    const auth = getFirebaseAuth();
    if (!auth) {
      // In development mode, provide helpful error message
      if (process.env.NODE_ENV === 'development') {
        throw new Error('Firebase Auth is not configured. Please check SETUP.md for configuration instructions.');
      }
      throw new Error('Firebase Auth is not available. Please check your configuration.');
    }
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    
    // Sync user data with our database
    const idToken = await getCurrentUserToken();
    if (idToken) {
      await syncUserInDatabase(idToken);
    }
    
    return userCredential.user;
  } catch (error: any) {
    console.error('Sign in error:', error);
    throw {
      code: error.code || 'auth/unknown-error',
      message: getAuthErrorMessage(error.code) || error.message,
    } as AuthError;
  }
}

/**
 * Sign in with Google
 */
export async function signInWithGoogle(): Promise<FirebaseUser> {
  try {
    const auth = getFirebaseAuth();
    if (!auth) {
      // In development mode, provide helpful error message
      if (process.env.NODE_ENV === 'development') {
        throw new Error('Firebase Auth is not configured. Please check SETUP.md for configuration instructions.');
      }
      throw new Error('Firebase Auth is not available. Please check your configuration.');
    }
    const provider = new GoogleAuthProvider();
    
    // Add scopes if needed
    provider.addScope('email');
    provider.addScope('profile');
    
    const userCredential = await signInWithPopup(auth, provider);
    
    // Register/sync user in our database
    const idToken = await getCurrentUserToken();
    if (idToken) {
      await registerUserInDatabase(idToken, {
        email: userCredential.user.email || '',
        name: userCredential.user.displayName || userCredential.user.email || 'User',
      });
    }
    
    return userCredential.user;
  } catch (error: any) {
    console.error('Google sign in error:', error);
    throw {
      code: error.code || 'auth/unknown-error',
      message: getAuthErrorMessage(error.code) || error.message,
    } as AuthError;
  }
}

/**
 * Sign out current user
 */
export async function signOutUser(): Promise<void> {
  try {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error('Firebase Auth is not available. Please check your configuration.');
    }
    await signOut(auth);
  } catch (error: any) {
    console.error('Sign out error:', error);
    throw {
      code: error.code || 'auth/unknown-error',
      message: getAuthErrorMessage(error.code) || error.message,
    } as AuthError;
  }
}

/**
 * Send password reset email
 */
export async function resetPassword(email: string): Promise<void> {
  try {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error('Firebase Auth is not available. Please check your configuration.');
    }
    await sendPasswordResetEmail(auth, email);
  } catch (error: any) {
    console.error('Password reset error:', error);
    throw {
      code: error.code || 'auth/unknown-error',
      message: getAuthErrorMessage(error.code) || error.message,
    } as AuthError;
  }
}

/**
 * Register user in our database
 */
async function registerUserInDatabase(idToken: string, userData: { email: string; name: string }): Promise<void> {
  try {
    console.log('📡 Sending registration request to /api/auth/register...');
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        idToken,
        userData,
      }),
    });
    
    console.log('📡 Registration response status:', response.status);
    
    if (!response.ok) {
      const error = await response.json();
      console.error('❌ Database registration error:', error);
      // Don't throw here as Firebase auth succeeded
    } else {
      const result = await response.json();
      console.log('✅ Database registration successful:', result);
    }
  } catch (error) {
    console.error('❌ Failed to register user in database:', error);
    // Don't throw here as Firebase auth succeeded
  }
}

/**
 * Sync user data with our database
 */
async function syncUserInDatabase(idToken: string): Promise<void> {
  try {
    const response = await fetch('/api/auth/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${idToken}`,
      },
    });
    
    if (!response.ok) {
      const error = await response.json();
      console.error('Database sync error:', error);
    }
  } catch (error) {
    console.error('Failed to sync user with database:', error);
  }
}

/**
 * Get user-friendly error messages
 */
function getAuthErrorMessage(errorCode: string): string {
  switch (errorCode) {
    case 'auth/user-not-found':
      return 'No account found with this email address.';
    case 'auth/wrong-password':
      return 'Incorrect password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please try again later.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your connection.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser.';
    case 'auth/cancelled-popup-request':
      return 'Sign-in was cancelled.';
    case 'auth/operation-not-allowed':
      return 'Google sign-in is not enabled. Please enable it in Firebase Console.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Google sign-in. Please add it to Firebase Console.';
    case 'auth/configuration-not-found':
      return 'Google OAuth is not configured in Firebase. Please enable Google sign-in in Firebase Console.';
    default:
      return 'An error occurred during authentication.';
  }
}