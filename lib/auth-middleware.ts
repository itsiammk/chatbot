import { NextRequest, NextResponse } from 'next/server';
import { verifyIdToken } from './firebase-admin';
import { User } from './models/User';
import { connectToDatabase } from './database';

export interface AuthenticatedRequest extends NextRequest {
  user?: {
    uid: string;
    email: string;
    name: string;
    plan: string;
    _id: string;
  };
}

/**
 * Authentication middleware for API routes
 * Verifies Firebase ID token and attaches user data to request
 */
export async function withAuth(
  handler: (req: AuthenticatedRequest) => Promise<NextResponse>
) {
  return async (req: NextRequest): Promise<NextResponse> => {
    try {
      // Extract token from Authorization header
      const authHeader = req.headers.get('authorization');
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return NextResponse.json(
          { error: 'Missing or invalid authorization header' },
          { status: 401 }
        );
      }

      const idToken = authHeader.substring(7); // Remove 'Bearer ' prefix

      // Verify the Firebase ID token
      const decodedToken = await verifyIdToken(idToken);
      
      // Connect to database and get user data
      await connectToDatabase();
      
      let user = await User.findOne({ firebaseUid: decodedToken.uid });
      
      if (!user) {
        console.log('🔐 User not found, creating new user for UID:', decodedToken.uid);
        try {
          // Import the user creation utility
          const { getOrCreateUser } = await import('./user-utils');
          user = await getOrCreateUser(decodedToken.uid);
          console.log('✅ User created successfully:', { id: user._id, email: user.email });
        } catch (createError) {
          console.error('❌ Failed to create user:', createError);
          return NextResponse.json(
            { error: 'Failed to create user account' },
            { status: 500 }
          );
        }
      }

      // Attach user data to request
      const authenticatedReq = req as AuthenticatedRequest;
      authenticatedReq.user = {
        uid: decodedToken.uid,
        email: user.email,
        name: user.name,
        plan: user.plan,
        _id: user._id.toString(),
      };

      // Call the actual handler
      return await handler(authenticatedReq);
    } catch (error) {
      console.error('❌ Authentication middleware error:', error);
      
      if (error instanceof Error && error.message === 'Invalid or expired token') {
        return NextResponse.json(
          { error: 'Invalid or expired token' },
          { status: 401 }
        );
      }
      
      return NextResponse.json(
        { error: 'Authentication failed' },
        { status: 500 }
      );
    }
  };
}

/**
 * Optional authentication middleware
 * Attaches user data if token is present, but doesn't require authentication
 */
export async function withOptionalAuth(
  handler: (req: AuthenticatedRequest) => Promise<NextResponse>
) {
  return async (req: NextRequest): Promise<NextResponse> => {
    try {
      const authHeader = req.headers.get('authorization');
      
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const idToken = authHeader.substring(7);
        
        try {
          const decodedToken = await verifyIdToken(idToken);
          await connectToDatabase();
          const user = await User.findOne({ firebaseUid: decodedToken.uid });
          
          if (user) {
            const authenticatedReq = req as AuthenticatedRequest;
            authenticatedReq.user = {
              uid: decodedToken.uid,
              email: user.email,
              name: user.name,
              plan: user.plan,
              _id: user._id.toString(),
            };
          }
        } catch (error) {
          // Ignore authentication errors for optional auth
          console.warn('Optional auth failed:', error);
        }
      }

      return await handler(req as AuthenticatedRequest);
    } catch (error) {
      console.error('Optional authentication middleware error:', error);
      return await handler(req as AuthenticatedRequest);
    }
  };
}

/**
 * Utility function to extract user from request in API routes
 */
export function getAuthenticatedUser(req: AuthenticatedRequest) {
  if (!req.user) {
    throw new Error('User not authenticated');
  }
  return req.user;
}

/**
 * Check if user has required plan level
 */
export function requirePlan(req: AuthenticatedRequest, requiredPlan: 'free' | 'pro' | 'enterprise') {
  const user = getAuthenticatedUser(req);
  
  const planLevels = { free: 0, pro: 1, enterprise: 2 };
  const userLevel = planLevels[user.plan as keyof typeof planLevels] ?? 0;
  const requiredLevel = planLevels[requiredPlan];
  
  if (userLevel < requiredLevel) {
    throw new Error(`Plan upgrade required. Current: ${user.plan}, Required: ${requiredPlan}`);
  }
  
  return true;
}