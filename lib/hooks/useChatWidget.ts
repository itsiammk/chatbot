'use client';

import { useState, useCallback, useRef } from 'react';
import { ChatResponse } from '../../types';

interface ChatMessage {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: Date;
  source?: 'kb' | 'llm' | 'mixed';
}

interface UseChatWidgetProps {
  chatbotId: string;
  sessionId: string;
}

export function useChatWidget({ chatbotId, sessionId }: UseChatWidgetProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const abortControllerRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(async (message: string) => {
    if (!message.trim() || isLoading) return;

    // Cancel any ongoing request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const userMessage: ChatMessage = {
      id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      text: message.trim(),
      isUser: true,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);
    setIsTyping(true);
    setError(null);

    // Create new abort controller for this request
    abortControllerRef.current = new AbortController();

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chatbotId,
          sessionId,
          message: message.trim(),
        }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        let errorMessage = 'Failed to send message. Please try again.';
        
        if (response.status === 429) {
          errorMessage = 'Rate limit exceeded. Please wait a moment before sending another message.';
        } else if (response.status === 403) {
          errorMessage = 'This chatbot is not authorized for this website.';
        } else if (response.status === 404) {
          errorMessage = 'Chatbot not found. Please check the configuration.';
        } else if (response.status >= 500) {
          errorMessage = 'Service temporarily unavailable. Please try again later.';
        }
        
        throw new Error(errorMessage);
      }

      const data: ChatResponse = await response.json();
      
      const botMessage: ChatMessage = {
        id: `bot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        text: data.reply,
        isUser: false,
        timestamp: new Date(),
        source: data.source,
      };

      setMessages(prev => [...prev, botMessage]);
    } catch (err) {
      // Don't show error if request was aborted
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }

      const errorMessage = err instanceof Error ? err.message : 'An unexpected error occurred.';
      setError(errorMessage);
      
      const errorBotMessage: ChatMessage = {
        id: `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        text: errorMessage,
        isUser: false,
        timestamp: new Date(),
      };
      
      setMessages(prev => [...prev, errorBotMessage]);
    } finally {
      setIsLoading(false);
      setIsTyping(false);
      abortControllerRef.current = null;
    }
  }, [chatbotId, sessionId, isLoading]);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setError(null);
  }, []);

  const cancelRequest = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsLoading(false);
      setIsTyping(false);
    }
  }, []);

  return {
    messages,
    isLoading,
    isTyping,
    error,
    sendMessage,
    clearMessages,
    cancelRequest,
  };
}