'use client';

import { useState, useEffect } from 'react';
import { useAuth, useAuthenticatedFetch } from '../auth-wrapper';

interface UserProfile {
  id: string;
  email: string;
  name: string;
  plan: string;
  createdAt: string;
}

interface UserStats {
  chatbots: number;
  knowledgeItems: number;
  chatsThisMonth: number;
  geminiCallsThisMonth: number;
}

interface ChatbotSummary {
  id: string;
  chatbotId: string;
  name: string;
  isActive: boolean;
  createdAt: string;
}

interface UseAuthUserReturn {
  profile: UserProfile | null;
  stats: UserStats | null;
  chatbots: ChatbotSummary[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  syncUser: () => Promise<void>;
}

/**
 * Hook for managing authenticated user data
 */
export function useAuthUser(): UseAuthUserReturn {
  const { user, loading: authLoading } = useAuth();
  const { authenticatedFetch } = useAuthenticatedFetch();
  
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [chatbots, setChatbots] = useState<ChatbotSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUserData = async () => {
    if (!user) {
      setProfile(null);
      setStats(null);
      setChatbots([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const response = await authenticatedFetch('/api/auth/me');
      
      if (!response.ok) {
        throw new Error('Failed to fetch user data');
      }

      const data = await response.json();
      
      setProfile(data.user);
      setStats(data.stats);
      setChatbots(data.chatbots || []);
    } catch (err) {
      console.error('Error fetching user data:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch user data');
    } finally {
      setLoading(false);
    }
  };

  const syncUser = async () => {
    if (!user) return;

    try {
      setError(null);
      
      const response = await authenticatedFetch('/api/auth/sync', {
        method: 'POST',
      });
      
      if (!response.ok) {
        throw new Error('Failed to sync user data');
      }

      // Refetch user data after sync
      await fetchUserData();
    } catch (err) {
      console.error('Error syncing user:', err);
      setError(err instanceof Error ? err.message : 'Failed to sync user data');
    }
  };

  // Fetch user data when authentication state changes
  useEffect(() => {
    if (!authLoading) {
      fetchUserData();
    }
  }, [user, authLoading]);

  return {
    profile,
    stats,
    chatbots,
    loading: authLoading || loading,
    error,
    refetch: fetchUserData,
    syncUser,
  };
}