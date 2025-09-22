import { useState, useCallback } from 'react';
import { useAuth } from '@/lib/auth-wrapper';

export interface ChatbotSettings {
  _id: string;
  chatbotId: string;
  name: string;
  description: string;
  originWhitelist: string[];
  branding: {
    color: string;
    avatarUrl: string;
    botName: string;
  };
  settings: {
    fallbackThreshold: number;
    tone: 'formal' | 'casual' | 'playful';
  };
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateChatbotRequest {
  name?: string;
  description?: string;
  originWhitelist?: string[];
  branding?: {
    color?: string;
    avatarUrl?: string;
    botName?: string;
  };
  settings?: {
    fallbackThreshold?: number;
    tone?: 'formal' | 'casual' | 'playful';
  };
  isActive?: boolean;
}

export function useChatbotSettings() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchChatbotSettings = useCallback(async (chatbotId: string): Promise<ChatbotSettings | null> => {
    if (!user?._id) return null;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/chatbot/${user._id}/${chatbotId}`, {
        headers: {
          'Authorization': `Bearer ${await user.getIdToken()}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch chatbot settings');
      }

      const data = await response.json();
      return data.chatbot;
    } catch (err) {
      console.error('Error fetching chatbot settings:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch chatbot settings');
      return null;
    } finally {
      setLoading(false);
    }
  }, [user]);

  const updateChatbotSettings = useCallback(async (
    chatbotId: string, 
    updates: UpdateChatbotRequest
  ): Promise<ChatbotSettings | null> => {
    if (!user?._id) return null;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/chatbot/${user._id}/${chatbotId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`,
        },
        body: JSON.stringify(updates),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update chatbot settings');
      }

      const data = await response.json();
      return data.chatbot;
    } catch (err) {
      console.error('Error updating chatbot settings:', err);
      setError(err instanceof Error ? err.message : 'Failed to update chatbot settings');
      return null;
    } finally {
      setLoading(false);
    }
  }, [user]);

  const validateOrigin = useCallback((origin: string): boolean => {
    if (origin === '*') return true;
    
    try {
      new URL(origin);
      return true;
    } catch {
      return false;
    }
  }, []);

  const validateColor = useCallback((color: string): boolean => {
    return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(color);
  }, []);

  const validateSettings = useCallback((settings: Partial<UpdateChatbotRequest>): string[] => {
    const errors: string[] = [];

    if (settings.name !== undefined) {
      if (!settings.name || settings.name.trim().length === 0) {
        errors.push('Name is required');
      } else if (settings.name.length > 100) {
        errors.push('Name must be 100 characters or less');
      }
    }

    if (settings.description !== undefined && settings.description && settings.description.length > 500) {
      errors.push('Description must be 500 characters or less');
    }

    if (settings.originWhitelist !== undefined) {
      if (!Array.isArray(settings.originWhitelist) || settings.originWhitelist.length === 0) {
        errors.push('At least one origin must be specified');
      } else {
        for (const origin of settings.originWhitelist) {
          if (!validateOrigin(origin)) {
            errors.push(`Invalid origin format: ${origin}`);
          }
        }
      }
    }

    if (settings.branding?.color !== undefined && !validateColor(settings.branding.color)) {
      errors.push('Invalid hex color format');
    }

    if (settings.branding?.botName !== undefined) {
      if (settings.branding.botName && settings.branding.botName.length > 50) {
        errors.push('Bot name must be 50 characters or less');
      }
    }

    if (settings.settings?.fallbackThreshold !== undefined) {
      const threshold = settings.settings.fallbackThreshold;
      if (typeof threshold !== 'number' || threshold < 0 || threshold > 1) {
        errors.push('Fallback threshold must be a number between 0 and 1');
      }
    }

    if (settings.settings?.tone !== undefined) {
      if (!['formal', 'casual', 'playful'].includes(settings.settings.tone)) {
        errors.push('Tone must be one of: formal, casual, playful');
      }
    }

    return errors;
  }, [validateOrigin, validateColor]);

  return {
    loading,
    error,
    fetchChatbotSettings,
    updateChatbotSettings,
    validateOrigin,
    validateColor,
    validateSettings,
  };
}