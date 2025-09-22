'use client';

import { useState, useEffect } from 'react';
import { XMarkIcon, ClockIcon, ChatBubbleLeftRightIcon } from '@heroicons/react/24/outline';
import { ConversationDetail } from '@/lib/hooks/useDashboard';

interface ConversationModalProps {
  isOpen: boolean;
  onClose: () => void;
  chatbotId: string;
  sessionId: string;
  onGetConversation: (chatbotId: string, sessionId: string) => Promise<ConversationDetail | null>;
}

export default function ConversationModal({
  isOpen,
  onClose,
  chatbotId,
  sessionId,
  onGetConversation,
}: ConversationModalProps) {
  const [conversation, setConversation] = useState<ConversationDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && chatbotId && sessionId) {
      loadConversation();
    }
  }, [isOpen, chatbotId, sessionId]);

  const loadConversation = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const data = await onGetConversation(chatbotId, sessionId);
      setConversation(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load conversation');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const formatResponseTime = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  const getSourceBadge = (source: 'kb' | 'llm' | 'mixed') => {
    const badges = {
      kb: { label: 'Knowledge Base', color: 'bg-green-100 text-green-800' },
      llm: { label: 'AI Generated', color: 'bg-blue-100 text-blue-800' },
      mixed: { label: 'Mixed', color: 'bg-purple-100 text-purple-800' },
    };
    
    const badge = badges[source];
    return (
      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${badge.color}`}>
        {badge.label}
      </span>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" onClick={onClose} />
        
        <div className="relative bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <div className="flex items-center space-x-3">
              <ChatBubbleLeftRightIcon className="h-6 w-6 text-gray-400" />
              <div>
                <h3 className="text-lg font-medium text-gray-900">
                  Conversation Details
                </h3>
                <p className="text-sm text-gray-500">
                  Session: {sessionId}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-500 transition-colors"
            >
              <XMarkIcon className="h-6 w-6" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
            {loading && (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                <span className="ml-3 text-gray-600">Loading conversation...</span>
              </div>
            )}

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-md p-4">
                <p className="text-red-800">{error}</p>
                <button
                  onClick={loadConversation}
                  className="mt-2 text-red-600 hover:text-red-500 text-sm font-medium"
                >
                  Try again
                </button>
              </div>
            )}

            {conversation && (
              <div className="space-y-6">
                {/* Conversation Summary */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                      <span className="text-gray-500">Messages:</span>
                      <p className="font-medium">{conversation.messageCount}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Started:</span>
                      <p className="font-medium">{formatDate(conversation.firstMessageAt)}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Last Activity:</span>
                      <p className="font-medium">{formatDate(conversation.lastMessageAt)}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Duration:</span>
                      <p className="font-medium">
                        {Math.round(
                          (new Date(conversation.lastMessageAt).getTime() - 
                           new Date(conversation.firstMessageAt).getTime()) / 60000
                        )} min
                      </p>
                    </div>
                  </div>
                </div>

                {/* Messages */}
                <div className="space-y-4">
                  {conversation.messages.map((message, index) => (
                    <div key={message._id} className="border border-gray-200 rounded-lg p-4">
                      {/* Message Header */}
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-medium text-gray-900">
                            Message {index + 1}
                          </span>
                          {getSourceBadge(message.source)}
                          {message.fallback && (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                              Fallback
                            </span>
                          )}
                        </div>
                        <div className="flex items-center space-x-4 text-xs text-gray-500">
                          <div className="flex items-center space-x-1">
                            <ClockIcon className="h-3 w-3" />
                            <span>{formatResponseTime(message.responseTime)}</span>
                          </div>
                          <span>{formatDate(message.createdAt)}</span>
                        </div>
                      </div>

                      {/* User Message */}
                      <div className="mb-3">
                        <div className="text-sm font-medium text-gray-700 mb-1">User:</div>
                        <div className="bg-gray-50 rounded-lg p-3 text-sm">
                          {message.userMessage}
                        </div>
                      </div>

                      {/* Bot Response */}
                      <div className="mb-3">
                        <div className="text-sm font-medium text-gray-700 mb-1">Bot:</div>
                        <div className="bg-blue-50 rounded-lg p-3 text-sm">
                          {message.botResponse}
                        </div>
                      </div>

                      {/* Metadata */}
                      {(message.confidence !== undefined || message.metadata) && (
                        <div className="border-t border-gray-100 pt-3 mt-3">
                          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-xs text-gray-500">
                            {message.confidence !== undefined && (
                              <div>
                                <span className="font-medium">Confidence:</span>
                                <span className="ml-1">{(message.confidence * 100).toFixed(1)}%</span>
                              </div>
                            )}
                            {message.metadata?.geminiTokensUsed && (
                              <div>
                                <span className="font-medium">Tokens Used:</span>
                                <span className="ml-1">{message.metadata.geminiTokensUsed}</span>
                              </div>
                            )}
                            {message.metadata?.knowledgeItemIds && message.metadata.knowledgeItemIds.length > 0 && (
                              <div>
                                <span className="font-medium">KB Items:</span>
                                <span className="ml-1">{message.metadata.knowledgeItemIds.length}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}