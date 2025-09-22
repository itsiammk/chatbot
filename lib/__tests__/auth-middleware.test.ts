import { NextRequest, NextResponse } from 'next/server';
import { withAuth, withOptionalAuth, getAuthenticatedUser, requirePlan, AuthenticatedRequest } from '../auth-middleware';

// Mock dependencies
jest.mock('../firebase-admin');
jest.mock('../models/User');
jest.mock('../database');

import { verifyIdToken } from '../firebase-admin';
import { User } from '../models/User';
import { connectDB } from '../database';

describe('Auth Middleware', () => {
  let mockRequest: Partial<NextRequest>;
  let mockHandler: jest.Mock;
  let mockUser: any;

  beforeEach(() => {
    jest.clearAllMocks();

    mockUser = {
      _id: 'user-id-123',
      firebaseUid: 'firebase-uid-123',
      email: 'test@example.com',
      name: 'Test User',
      plan: 'free',
    };

    mockRequest = {
      headers: new Map([
        ['authorization', 'Bearer valid-token-123'],
      ]) as any,
    };

    mockHandler = jest.fn().mockResolvedValue(
      NextResponse.json({ success: true })
    );

    // Setup default mocks
    (verifyIdToken as jest.Mock).mockResolvedValue({
      uid: 'firebase-uid-123',
      email: 'test@example.com',
    });
    (connectDB as jest.Mock).mockResolvedValue(undefined);
    (User.findOne as jest.Mock).mockResolvedValue(mockUser);
  });

  describe('withAuth', () => {
    test('should authenticate valid token and call handler', async () => {
      const authenticatedHandler = withAuth(mockHandler);
      const response = await authenticatedHandler(mockRequest as NextRequest);

      expect(verifyIdToken).toHaveBeenCalledWith('valid-token-123');
      expect(connectDB).toHaveBeenCalled();
      expect(User.findOne).toHaveBeenCalledWith({ firebaseUid: 'firebase-uid-123' });
      expect(mockHandler).toHaveBeenCalled();

      // Check that user data was attached to request
      const authenticatedReq = mockHandler.mock.calls[0][0] as AuthenticatedRequest;
      expect(authenticatedReq.user).toEqual({
        uid: 'firebase-uid-123',
        email: 'test@example.com',
        name: 'Test User',
        plan: 'free',
        _id: 'user-id-123',
      });
    });

    test('should reject request without authorization header', async () => {
      mockRequest.headers = new Map() as any;

      const authenticatedHandler = withAuth(mockHandler);
      const response = await authenticatedHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(401);
      expect(responseData.error).toBe('Missing or invalid authorization header');
      expect(mockHandler).not.toHaveBeenCalled();
    });

    test('should reject request with invalid authorization header format', async () => {
      mockRequest.headers = new Map([
        ['authorization', 'Invalid token-123'],
      ]) as any;

      const authenticatedHandler = withAuth(mockHandler);
      const response = await authenticatedHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(401);
      expect(responseData.error).toBe('Missing or invalid authorization header');
      expect(mockHandler).not.toHaveBeenCalled();
    });

    test('should handle invalid Firebase token', async () => {
      (verifyIdToken as jest.Mock).mockRejectedValue(new Error('Invalid or expired token'));

      const authenticatedHandler = withAuth(mockHandler);
      const response = await authenticatedHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(401);
      expect(responseData.error).toBe('Invalid or expired token');
      expect(mockHandler).not.toHaveBeenCalled();
    });

    test('should handle user not found in database', async () => {
      (User.findOne as jest.Mock).mockResolvedValue(null);

      const authenticatedHandler = withAuth(mockHandler);
      const response = await authenticatedHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(404);
      expect(responseData.error).toBe('User not found in database');
      expect(mockHandler).not.toHaveBeenCalled();
    });

    test('should handle database connection error', async () => {
      (connectDB as jest.Mock).mockRejectedValue(new Error('Database connection failed'));

      const authenticatedHandler = withAuth(mockHandler);
      const response = await authenticatedHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(500);
      expect(responseData.error).toBe('Authentication failed');
      expect(mockHandler).not.toHaveBeenCalled();
    });

    test('should handle Firebase admin error', async () => {
      (verifyIdToken as jest.Mock).mockRejectedValue(new Error('Firebase admin error'));

      const authenticatedHandler = withAuth(mockHandler);
      const response = await authenticatedHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(500);
      expect(responseData.error).toBe('Authentication failed');
      expect(mockHandler).not.toHaveBeenCalled();
    });

    test('should extract token correctly from Bearer header', async () => {
      mockRequest.headers = new Map([
        ['authorization', 'Bearer my-special-token-456'],
      ]) as any;

      const authenticatedHandler = withAuth(mockHandler);
      await authenticatedHandler(mockRequest as NextRequest);

      expect(verifyIdToken).toHaveBeenCalledWith('my-special-token-456');
    });
  });

  describe('withOptionalAuth', () => {
    test('should authenticate valid token and call handler', async () => {
      const optionalAuthHandler = withOptionalAuth(mockHandler);
      const response = await optionalAuthHandler(mockRequest as NextRequest);

      expect(verifyIdToken).toHaveBeenCalledWith('valid-token-123');
      expect(mockHandler).toHaveBeenCalled();

      const authenticatedReq = mockHandler.mock.calls[0][0] as AuthenticatedRequest;
      expect(authenticatedReq.user).toBeDefined();
    });

    test('should call handler without authentication when no token provided', async () => {
      mockRequest.headers = new Map() as any;

      const optionalAuthHandler = withOptionalAuth(mockHandler);
      const response = await optionalAuthHandler(mockRequest as NextRequest);

      expect(verifyIdToken).not.toHaveBeenCalled();
      expect(mockHandler).toHaveBeenCalled();

      const req = mockHandler.mock.calls[0][0] as AuthenticatedRequest;
      expect(req.user).toBeUndefined();
    });

    test('should call handler without authentication when token is invalid', async () => {
      (verifyIdToken as jest.Mock).mockRejectedValue(new Error('Invalid token'));

      const optionalAuthHandler = withOptionalAuth(mockHandler);
      const response = await optionalAuthHandler(mockRequest as NextRequest);

      expect(verifyIdToken).toHaveBeenCalled();
      expect(mockHandler).toHaveBeenCalled();

      const req = mockHandler.mock.calls[0][0] as AuthenticatedRequest;
      expect(req.user).toBeUndefined();
    });

    test('should call handler without authentication when user not found', async () => {
      (User.findOne as jest.Mock).mockResolvedValue(null);

      const optionalAuthHandler = withOptionalAuth(mockHandler);
      const response = await optionalAuthHandler(mockRequest as NextRequest);

      expect(mockHandler).toHaveBeenCalled();

      const req = mockHandler.mock.calls[0][0] as AuthenticatedRequest;
      expect(req.user).toBeUndefined();
    });

    test('should handle database errors gracefully', async () => {
      (connectDB as jest.Mock).mockRejectedValue(new Error('Database error'));

      const optionalAuthHandler = withOptionalAuth(mockHandler);
      const response = await optionalAuthHandler(mockRequest as NextRequest);

      expect(mockHandler).toHaveBeenCalled();

      const req = mockHandler.mock.calls[0][0] as AuthenticatedRequest;
      expect(req.user).toBeUndefined();
    });

    test('should handle middleware errors gracefully', async () => {
      mockHandler.mockRejectedValue(new Error('Handler error'));

      const optionalAuthHandler = withOptionalAuth(mockHandler);
      
      await expect(optionalAuthHandler(mockRequest as NextRequest)).rejects.toThrow('Handler error');
    });
  });

  describe('getAuthenticatedUser', () => {
    test('should return user data from authenticated request', () => {
      const authenticatedReq = {
        user: {
          uid: 'firebase-uid-123',
          email: 'test@example.com',
          name: 'Test User',
          plan: 'free',
          _id: 'user-id-123',
        },
      } as AuthenticatedRequest;

      const user = getAuthenticatedUser(authenticatedReq);

      expect(user).toEqual({
        uid: 'firebase-uid-123',
        email: 'test@example.com',
        name: 'Test User',
        plan: 'free',
        _id: 'user-id-123',
      });
    });

    test('should throw error when user not authenticated', () => {
      const unauthenticatedReq = {} as AuthenticatedRequest;

      expect(() => getAuthenticatedUser(unauthenticatedReq)).toThrow('User not authenticated');
    });

    test('should throw error when user is undefined', () => {
      const reqWithUndefinedUser = { user: undefined } as AuthenticatedRequest;

      expect(() => getAuthenticatedUser(reqWithUndefinedUser)).toThrow('User not authenticated');
    });
  });

  describe('requirePlan', () => {
    test('should allow access for exact plan match', () => {
      const freeUserReq = {
        user: { plan: 'free' },
      } as AuthenticatedRequest;

      expect(() => requirePlan(freeUserReq, 'free')).not.toThrow();
    });

    test('should allow access for higher plan', () => {
      const proUserReq = {
        user: { plan: 'pro' },
      } as AuthenticatedRequest;

      expect(() => requirePlan(proUserReq, 'free')).not.toThrow();
    });

    test('should allow enterprise user access to all plans', () => {
      const enterpriseUserReq = {
        user: { plan: 'enterprise' },
      } as AuthenticatedRequest;

      expect(() => requirePlan(enterpriseUserReq, 'free')).not.toThrow();
      expect(() => requirePlan(enterpriseUserReq, 'pro')).not.toThrow();
      expect(() => requirePlan(enterpriseUserReq, 'enterprise')).not.toThrow();
    });

    test('should reject access for insufficient plan', () => {
      const freeUserReq = {
        user: { plan: 'free' },
      } as AuthenticatedRequest;

      expect(() => requirePlan(freeUserReq, 'pro')).toThrow(
        'Plan upgrade required. Current: free, Required: pro'
      );
    });

    test('should reject pro user from enterprise features', () => {
      const proUserReq = {
        user: { plan: 'pro' },
      } as AuthenticatedRequest;

      expect(() => requirePlan(proUserReq, 'enterprise')).toThrow(
        'Plan upgrade required. Current: pro, Required: enterprise'
      );
    });

    test('should handle unknown plan gracefully', () => {
      const unknownPlanReq = {
        user: { plan: 'unknown' },
      } as AuthenticatedRequest;

      expect(() => requirePlan(unknownPlanReq, 'pro')).toThrow(
        'Plan upgrade required. Current: unknown, Required: pro'
      );
    });

    test('should throw error for unauthenticated user', () => {
      const unauthenticatedReq = {} as AuthenticatedRequest;

      expect(() => requirePlan(unauthenticatedReq, 'free')).toThrow('User not authenticated');
    });

    test('should return true for valid access', () => {
      const proUserReq = {
        user: { plan: 'pro' },
      } as AuthenticatedRequest;

      const result = requirePlan(proUserReq, 'free');
      expect(result).toBe(true);
    });
  });

  describe('Integration scenarios', () => {
    test('should handle complete authentication flow', async () => {
      const authenticatedHandler = withAuth(async (req: AuthenticatedRequest) => {
        const user = getAuthenticatedUser(req);
        requirePlan(req, 'free');
        
        return NextResponse.json({
          message: `Hello ${user.name}`,
          plan: user.plan,
        });
      });

      const response = await authenticatedHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(responseData).toEqual({
        message: 'Hello Test User',
        plan: 'free',
      });
    });

    test('should handle plan requirement failure in authenticated flow', async () => {
      const authenticatedHandler = withAuth(async (req: AuthenticatedRequest) => {
        requirePlan(req, 'pro'); // Free user trying to access pro feature
        return NextResponse.json({ success: true });
      });

      // This would throw an error in the handler, which would need to be caught
      // by the actual API route error handling
      await expect(authenticatedHandler(mockRequest as NextRequest)).rejects.toThrow(
        'Plan upgrade required. Current: free, Required: pro'
      );
    });

    test('should handle token expiration during request', async () => {
      (verifyIdToken as jest.Mock).mockRejectedValue(new Error('Token expired'));

      const authenticatedHandler = withAuth(mockHandler);
      const response = await authenticatedHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(500);
      expect(responseData.error).toBe('Authentication failed');
    });

    test('should handle user deletion between token issue and request', async () => {
      (User.findOne as jest.Mock).mockResolvedValue(null);

      const authenticatedHandler = withAuth(mockHandler);
      const response = await authenticatedHandler(mockRequest as NextRequest);
      const responseData = await response.json();

      expect(response.status).toBe(404);
      expect(responseData.error).toBe('User not found in database');
    });
  });

  describe('Edge cases', () => {
    test('should handle malformed authorization header', async () => {
      mockRequest.headers = new Map([
        ['authorization', 'Bearer'],
      ]) as any;

      const authenticatedHandler = withAuth(mockHandler);
      const response = await authenticatedHandler(mockRequest as NextRequest);

      expect(verifyIdToken).toHaveBeenCalledWith('');
    });

    test('should handle empty token', async () => {
      mockRequest.headers = new Map([
        ['authorization', 'Bearer '],
      ]) as any;

      const authenticatedHandler = withAuth(mockHandler);
      const response = await authenticatedHandler(mockRequest as NextRequest);

      expect(verifyIdToken).toHaveBeenCalledWith('');
    });

    test('should handle case-sensitive authorization header', async () => {
      mockRequest.headers = new Map([
        ['Authorization', 'Bearer valid-token-123'], // Capital A
      ]) as any;

      // Mock headers.get to be case-insensitive like real Headers
      const mockGet = jest.fn((key: string) => {
        if (key.toLowerCase() === 'authorization') {
          return 'Bearer valid-token-123';
        }
        return null;
      });
      mockRequest.headers!.get = mockGet;

      const authenticatedHandler = withAuth(mockHandler);
      await authenticatedHandler(mockRequest as NextRequest);

      expect(verifyIdToken).toHaveBeenCalledWith('valid-token-123');
    });
  });
});