import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/lib/auth-wrapper';

export interface ChatbotStatus {
  _id: string;
  chatbotId: string;
  name: string;
  description: string;
  isActive: boolean;
  branding: {
    color: string;
    avatarUrl: string;
    botName: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ConversationPreview {
  sessionId: string;
  lastMessage: {
    userMessage: string;
    botResponse: string;
    source: 'kb' | 'llm' | 'mixed';
    createdAt: string;
  };
  messageCount: number;
  firstMessageAt: string;
  lastMessageAt: string;
}

export interface ConversationDetail {
  sessionId: string;
  chatbotId: string;
  messages: Array<{
    _id: string;
    userMessage: string;
    botResponse: string;
    source: 'kb' | 'llm' | 'mixed';
    confidence?: number;
    fallback: boolean;
    responseTime: number;
    createdAt: string;
    metadata?: {
      knowledgeItemIds?: string[];
      geminiTokensUsed?: number;
    };
  }>;
  messageCount: number;
  firstMessageAt: string;
  lastMessageAt: string;
}

export function useDashboard() {
  const { user } = useAuth();
  const [chatbots, setChatbots] = useState<ChatbotStatus[]>([]);
  const [recentConversations, setRecentConversations] = useState<ConversationPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch user's chatbots
  const fetchChatbots = useCallback(async () => {
    if (!user?._id) return;

    try {
      const response = await fetch(`/api/chatbot/${user._id}`, {
        headers: {
          'Authorization': `Bearer ${await user.getIdToken()}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch chatbots');
      }

      const data = await response.json();
      setChatbots(data.chatbots || []);
    } catch (err) {
      console.error('Error fetching chatbots:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch chatbots');
    }
  }, [user]);

  // Fetch recent conversations for the first active chatbot
  const fetchRecentConversations = useCallback(async (chatbotId?: string) => {
    if (!user?._id) return;

    const targetChatbot = chatbotId || chatbots.find(bot => bot.isActive)?.chatbotId;
    if (!targetChatbot) return;

    try {
      const response = await fetch(
        `/api/chatbot/${user._id}/${targetChatbot}/chats?type=conversations&limit=10`,
        {
          headers: {
            'Authorization': `Bearer ${await user.getIdToken()}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error('Failed to fetch conversations');
      }

      const data = await response.json();
      setRecentConversations(data.conversations || []);
    } catch (err) {
      console.error('Error fetching conversations:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch conversations');
    }
  }, [user, chatbots]);

  // Toggle chatbot status
  const toggleChatbotStatus = useCallback(async (chatbotId: string, isActive: boolean) => {
    if (!user?._id) return false;

    try {
      const response = await fetch(
        `/api/chatbot/${user._id}/${chatbotId}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${await user.getIdToken()}`,
          },
          body: JSON.stringify({ isActive }),
        }
      );

      if (!response.ok) {
        throw new Error('Failed to update chatbot status');
      }

      // Update local state
      setChatbots(prev => prev.map(bot => 
        bot.chatbotId === chatbotId 
          ? { ...bot, isActive, updatedAt: new Date().toISOString() }
          : bot
      ));

      return true;
    } catch (err) {
      console.error('Error updating chatbot status:', err);
      setError(err instanceof Error ? err.message : 'Failed to update chatbot status');
      return false;
    }
  }, [user]);

  // Get full conversation details
  const getConversationDetails = useCallback(async (
    chatbotId: string, 
    sessionId: string
  ): Promise<ConversationDetail | null> => {
    if (!user?._id) return null;

    try {
      const response = await fetch(
        `/api/chatbot/${user._id}/${chatbotId}/conversation/${sessionId}`,
        {
          headers: {
            'Authorization': `Bearer ${await user.getIdToken()}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error('Failed to fetch conversation details');
      }

      const data = await response.json();
      return data.conversation;
    } catch (err) {
      console.error('Error fetching conversation details:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch conversation details');
      return null;
    }
  }, [user]);

  // Refresh all data
  const refreshData = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      await fetchChatbots();
    } finally {
      setLoading(false);
    }
  }, [fetchChatbots]);

  // Initial data load
  useEffect(() => {
    if (user) {
      refreshData();
    }
  }, [user, refreshData]);

  // Load conversations when chatbots change
  useEffect(() => {
    if (chatbots.length > 0) {
      fetchRecentConversations();
    }
  }, [chatbots, fetchRecentConversations]);

  return {
    chatbots,
    recentConversations,
    loading,
    error,
    toggleChatbotStatus,
    getConversationDetails,
    refreshData,
    fetchRecentConversations,
  };
}