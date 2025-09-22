'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { clsx } from 'clsx';
import { EmbedConfigResponse } from '../types';
import { useChatWidget } from '../lib/hooks/useChatWidget';
import { ErrorBoundary } from './ErrorBoundary';
import { ChatWidgetErrorFallback } from './ErrorFallback';
import { logger } from '@/lib/logger';

interface ChatWidgetProps {
  chatbotId: string;
  config: EmbedConfigResponse;
  className?: string;
}

function ChatWidgetInner({ chatbotId, config, className }: ChatWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [sessionId] = useState(() => `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const chatPanelRef = useRef<HTMLDivElement>(null);

  const {
    messages,
    isLoading,
    isTyping,
    error,
    sendMessage,
    clearMessages,
    cancelRequest,
  } = useChatWidget({ chatbotId, sessionId });

  // Log widget interactions
  useEffect(() => {
    logger.business('Chat widget initialized', {
      chatbotId,
      sessionId,
    });
  }, [chatbotId, sessionId]);

  // Auto-scroll to bottom when new messages arrive
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Focus input when chat opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = inputRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
    }
  }, [inputValue]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputValue.trim()) {
      logger.business('User sent message', {
        chatbotId,
        sessionId,
        messageLength: inputValue.length,
      });
      sendMessage(inputValue);
      setInputValue('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (inputValue.trim()) {
        sendMessage(inputValue);
        setInputValue('');
      }
    }
  };

  const toggleChat = () => {
    const newIsOpen = !isOpen;
    setIsOpen(newIsOpen);
    
    logger.business('Chat widget toggled', {
      chatbotId,
      sessionId,
      isOpen: newIsOpen,
    });
    
    if (!newIsOpen) {
      // Cancel any ongoing request when closing
      cancelRequest();
    }
  };

  return (
    <div className={clsx('fixed bottom-4 right-4 z-50', className)}>
      {/* Chat Panel */}
      {isOpen && (
        <div
          ref={chatPanelRef}
          className="fixed inset-0 bg-white flex flex-col overflow-hidden sm:relative sm:inset-auto sm:mb-4 sm:w-80 sm:h-96 sm:rounded-lg sm:shadow-2xl sm:border sm:border-gray-200"
          role="dialog"
          aria-labelledby="chat-title"
          aria-describedby="chat-description"
        >
          {/* Header */}
          <div 
            className="flex items-center justify-between p-4 border-b border-gray-200"
            style={{ backgroundColor: config.branding.color || '#3B82F6' }}
          >
            <div className="flex items-center space-x-3">
              {config.branding.avatarUrl && (
                <img
                  src={config.branding.avatarUrl}
                  alt={`${config.botName} avatar`}
                  className="w-8 h-8 rounded-full"
                />
              )}
              <div>
                <h3 id="chat-title" className="text-white font-medium text-sm">
                  {config.botName}
                </h3>
                <p id="chat-description" className="text-white/80 text-xs">
                  Online now
                </p>
              </div>
            </div>
            <button
              onClick={toggleChat}
              className="text-white/80 hover:text-white transition-colors p-1"
              aria-label="Close chat"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Error Display */}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-sm text-red-800">{error}</p>
                    <button
                      onClick={() => window.location.reload()}
                      className="mt-2 text-xs text-red-600 hover:text-red-500 underline"
                    >
                      Try refreshing the page
                    </button>
                  </div>
                </div>
              </div>
            )}

            {messages.length === 0 && !error && (
              <div className="text-center text-gray-500 text-sm">
                <p>👋 Hi! How can I help you today?</p>
              </div>
            )}
            
            {messages.map((message) => (
              <div
                key={message.id}
                className={clsx(
                  'flex',
                  message.isUser ? 'justify-end' : 'justify-start'
                )}
              >
                <div
                  className={clsx(
                    'max-w-xs px-3 py-2 rounded-lg text-sm',
                    message.isUser
                      ? 'bg-blue-500 text-white rounded-br-sm'
                      : 'bg-gray-100 text-gray-800 rounded-bl-sm'
                  )}
                >
                  <p className="whitespace-pre-wrap break-words">{message.text}</p>
                  {!message.isUser && message.source && (
                    <div className="mt-1 text-xs opacity-70">
                      {message.source === 'kb' ? '📚 Knowledge Base' : '🤖 AI Assistant'}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Typing Indicator */}
            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-gray-100 rounded-lg rounded-bl-sm px-3 py-2">
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="p-4 border-t border-gray-200">
            <div className="flex space-x-2">
              <textarea
                ref={inputRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type your message... (Shift+Enter for new line)"
                className="flex-1 resize-none border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent min-h-[40px] max-h-[120px]"
                rows={1}
                disabled={isLoading}
                aria-label="Type your message"
                style={{ height: 'auto' }}
              />
              <button
                type="submit"
                disabled={!inputValue.trim() || isLoading}
                className={clsx(
                  'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                  inputValue.trim() && !isLoading
                    ? 'bg-blue-500 text-white hover:bg-blue-600'
                    : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                )}
                aria-label="Send message"
              >
                {isLoading ? (
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Floating Button */}
      <button
        onClick={toggleChat}
        className={clsx(
          'w-14 h-14 rounded-full shadow-lg transition-all duration-200 flex items-center justify-center',
          'hover:scale-110 focus:outline-none focus:ring-4 focus:ring-blue-300',
          isOpen ? 'bg-gray-500 hover:bg-gray-600' : 'hover:shadow-xl'
        )}
        style={{ 
          backgroundColor: isOpen ? undefined : (config.branding.color || '#3B82F6')
        }}
        aria-label={isOpen ? 'Close chat' : 'Open chat'}
        aria-expanded={isOpen}
      >
        {isOpen ? (
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        )}
      </button>

      {/* Live region for screen readers */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {messages.length > 0 && !messages[messages.length - 1].isUser && (
          `New message from ${config.botName}: ${messages[messages.length - 1].text}`
        )}
      </div>
    </div>
  );
}

export default function ChatWidget(props: ChatWidgetProps) {
  return (
    <ErrorBoundary
      fallback={<ChatWidgetErrorFallback />}
      onError={(error, errorInfo) => {
        logger.error('Chat widget error boundary triggered', {
          chatbotId: props.chatbotId,
          error: error.message,
          componentStack: errorInfo.componentStack,
        });
      }}
    >
      <ChatWidgetInner {...props} />
    </ErrorBoundary>
  );
}