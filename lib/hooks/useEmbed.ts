import { useState, useCallback } from 'react';
import { useAuth } from '@/lib/auth-wrapper';

export interface EmbedScript {
  script: string;
  chatbotId: string;
  instructions: {
    html: string;
    testing: string;
  };
}

export interface EmbedCustomization {
  position: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  theme: 'default' | 'minimal' | 'rounded';
  showOnLoad: boolean;
}

export function useEmbed() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateEmbedScript = useCallback(async (chatbotId: string): Promise<EmbedScript | null> => {
    if (!user || !chatbotId) return null;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/embed/script/${chatbotId}`, {
        headers: {
          'Authorization': `Bearer ${await user.getIdToken()}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate embed script');
      }

      const data = await response.json();
      return data;
    } catch (err) {
      console.error('Error generating embed script:', err);
      setError(err instanceof Error ? err.message : 'Failed to generate embed script');
      return null;
    } finally {
      setLoading(false);
    }
  }, [user]);

  const rotateEmbedKey = useCallback(async (chatbotId: string): Promise<boolean> => {
    if (!user || !chatbotId) return false;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/embed/rotate-key/${chatbotId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${await user.getIdToken()}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to rotate embed key');
      }

      return true;
    } catch (err) {
      console.error('Error rotating embed key:', err);
      setError(err instanceof Error ? err.message : 'Failed to rotate embed key');
      return false;
    } finally {
      setLoading(false);
    }
  }, [user]);

  const generateCustomizedScript = useCallback((
    baseScript: string, 
    _customizations: EmbedCustomization
  ): string => {
    // For now, return the base script as customizations would require
    // modifications to the embed.js file itself
    // In a full implementation, you might inject custom CSS or configuration
    return baseScript;
  }, []);

  const copyToClipboard = useCallback(async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (err) {
      console.error('Failed to copy to clipboard:', err);
      // Fallback for older browsers
      try {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        const result = document.execCommand('copy');
        document.body.removeChild(textArea);
        return result;
      } catch (fallbackErr) {
        console.error('Fallback copy failed:', fallbackErr);
        return false;
      }
    }
  }, []);

  const validateOrigin = useCallback((origin: string): boolean => {
    if (origin === '*') return true;
    
    try {
      new URL(origin);
      return true;
    } catch {
      // Check if it's a valid domain pattern
      const domainPattern = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
      return domainPattern.test(origin);
    }
  }, []);

  const generatePreviewUrl = useCallback((chatbotId: string): string => {
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
    return `${baseUrl}/test-embed?chatbot=${chatbotId}`;
  }, []);

  return {
    loading,
    error,
    generateEmbedScript,
    rotateEmbedKey,
    generateCustomizedScript,
    copyToClipboard,
    validateOrigin,
    generatePreviewUrl,
  };
}