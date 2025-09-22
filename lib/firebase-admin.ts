import { initializeApp, getApps, cert, App } from 'firebase-admin/app';
import { getAuth, Auth } from 'firebase-admin/auth';
import { firebase } from './config';

let adminApp: App;
let adminAuth: Auth;

/**
 * Initialize Firebase Admin SDK
 * Uses singleton pattern to prevent multiple initializations
 */
function initializeFirebaseAdmin(): App {
  if (getApps().length === 0) {
    adminApp = initializeApp({
      credential: cert({
        projectId: firebase.projectId,
        privateKey: firebase.privateKey,
        clientEmail: firebase.clientEmail,
      }),
      projectId: firebase.projectId,
    });
  } else {
    adminApp = getApps()[0];
  }
  
  return adminApp;
}

/**
 * Get Firebase Admin Auth instance
 */
export function getFirebaseAdmin(): Auth {
  if (!adminAuth) {
    const app = initializeFirebaseAdmin();
    adminAuth = getAuth(app);
  }
  return adminAuth;
}

/**
 * Verify Firebase ID token
 * @param idToken - Firebase ID token from client
 * @returns Decoded token with user information
 */
export async function verifyIdToken(idToken: string) {
  try {
    const auth = getFirebaseAdmin();
    const decodedToken = await auth.verifyIdToken(idToken);
    return decodedToken;
  } catch (error) {
    console.error('❌ Error verifying Firebase ID token:', error);
    throw new Error('Invalid or expired token');
  }
}

/**
 * Get user by Firebase UID
 * @param uid - Firebase user UID
 * @returns Firebase user record
 */
export async function getFirebaseUser(uid: string) {
  try {
    const auth = getFirebaseAdmin();
    const userRecord = await auth.getUser(uid);
    return userRecord;
  } catch (error) {
    console.error('Error getting Firebase user:', error);
    throw new Error('User not found');
  }
}

/**
 * Create custom token for user
 * @param uid - Firebase user UID
 * @param additionalClaims - Optional additional claims
 * @returns Custom token
 */
export async function createCustomToken(uid: string, additionalClaims?: object) {
  try {
    const auth = getFirebaseAdmin();
    const customToken = await auth.createCustomToken(uid, additionalClaims);
    return customToken;
  } catch (error) {
    console.error('Error creating custom token:', error);
    throw new Error('Failed to create custom token');
  }
}

/**
 * Delete Firebase user
 * @param uid - Firebase user UID
 */
export async function deleteFirebaseUser(uid: string) {
  try {
    const auth = getFirebaseAdmin();
    await auth.deleteUser(uid);
  } catch (error) {
    console.error('Error deleting Firebase user:', error);
    throw new Error('Failed to delete user');
  }
}