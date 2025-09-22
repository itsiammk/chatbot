'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, User as FirebaseUser, signOut as firebaseSignOut } from 'firebase/auth';
import { getFirebaseAuth, getCurrentUserToken } from './firebase-client';

interface AuthWrapperProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  redirectTo?: string;
}

interface AuthContextType {
  user: FirebaseUser | null;
  loading: boolean;
  token: string | null;
  refreshToken: () => Promise<void>;
  signOut: () => Promise<void>;
}

/**
 * Auth context for sharing authentication state
 */
export const AuthContext = React.createContext<AuthContextType>({
  user: null,
  loading: true,
  token: null,
  refreshToken: async () => {},
  signOut: async () => {},
});

/**
 * Hook to use authentication context
 */
export function useAuth(): AuthContextType {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

/**
 * Authentication provider component
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);

  const refreshToken = async () => {
    if (user) {
      const newToken = await getCurrentUserToken(true);
      setToken(newToken);
    }
  };

  const signOut = async () => {
    const auth = getFirebaseAuth();
    
    if (!auth) {
      // Handle development mode sign out
      setUser(null);
      setToken(null);
      return;
    }
    
    await firebaseSignOut(auth);
  };

  useEffect(() => {
    const auth = getFirebaseAuth();
    
    // Handle development mode without Firebase
    if (!auth) {
      // Create a mock user for development
      const mockUser = {
        uid: 'dev-user-123',
        email: 'dev@example.com',
        displayName: 'Development User',
        emailVerified: true,
        getIdToken: async () => 'mock-dev-token',
      } as FirebaseUser;
      
      setUser(mockUser);
      setToken('mock-dev-token');
      setLoading(false);
      return;
    }
    
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      
      if (firebaseUser) {
        // Get ID token for API calls
        const idToken = await getCurrentUserToken();
        setToken(idToken);
      } else {
        setToken(null);
      }
      
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const value = {
    user,
    loading,
    token,
    refreshToken,
    signOut,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Protected route wrapper component
 * Redirects to login if user is not authenticated
 */
export function ProtectedRoute({ 
  children, 
  fallback = <div>Loading...</div>,
  redirectTo = '/login'
}: AuthWrapperProps) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.push(redirectTo);
    }
  }, [user, loading, router, redirectTo]);

  if (loading) {
    return <>{fallback}</>;
  }

  if (!user) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}

/**
 * Higher-order component for protecting pages
 */
export function withAuth<P extends object>(
  Component: React.ComponentType<P>,
  options: { redirectTo?: string; fallback?: React.ReactNode } = {}
) {
  return function AuthenticatedComponent(props: P) {
    return (
      <ProtectedRoute 
        redirectTo={options.redirectTo} 
        fallback={options.fallback}
      >
        <Component {...props} />
      </ProtectedRoute>
    );
  };
}

/**
 * Component for handling authentication loading states
 */
export function AuthGuard({ 
  children, 
  fallback = <div className="flex items-center justify-center min-h-screen">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
  </div>
}: AuthWrapperProps) {
  const { loading } = useAuth();

  if (loading) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}

/**
 * Hook for making authenticated API calls
 */
export function useAuthenticatedFetch() {
  const { token, refreshToken } = useAuth();

  const authenticatedFetch = async (
    url: string, 
    options: RequestInit = {}
  ): Promise<Response> => {
    if (!token) {
      throw new Error('No authentication token available');
    }

    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      ...options.headers,
    };

    const response = await fetch(url, {
      ...options,
      headers,
    });

    // If token expired, try to refresh and retry once
    if (response.status === 401) {
      await refreshToken();
      
      const newToken = await getCurrentUserToken(true);
      if (newToken) {
        const retryHeaders = {
          ...headers,
          'Authorization': `Bearer ${newToken}`,
        };

        return fetch(url, {
          ...options,
          headers: retryHeaders,
        });
      }
    }

    return response;
  };

  return { authenticatedFetch, token };
}

import React from 'react';