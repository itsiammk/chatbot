'use client';

import React, { useEffect, useState } from 'react';
import { ChatWidget } from './';
import { EmbedConfigResponse } from '../types';

interface EmbedScriptProps {
  chatbotId: string;
}

export default function EmbedScript({ chatbotId }: EmbedScriptProps) {
  const [config, setConfig] = useState<EmbedConfigResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadConfig = async () => {
      try {
        const response = await fetch(`/api/embed/config/${chatbotId}`, {
          headers: {
            'Origin': window.location.origin,
          },
        });

        if (!response.ok) {
          if (response.status === 403) {
            throw new Error('This chatbot is not authorized for this website.');
          } else if (response.status === 404) {
            throw new Error('Chatbot not found.');
          } else {
            throw new Error('Failed to load chatbot configuration.');
          }
        }

        const configData: EmbedConfigResponse = await response.json();
        setConfig(configData);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load chatbot.';
        setError(errorMessage);
        console.error('Embed script error:', err);
      } finally {
        setLoading(false);
      }
    };

    if (chatbotId) {
      loadConfig();
    } else {
      setError('No chatbot ID provided.');
      setLoading(false);
    }
  }, [chatbotId]);

  if (loading) {
    return null; // Don't show anything while loading
  }

  if (error) {
    // Show minimal error indicator
    return (
      <div className="fixed bottom-4 right-4 z-50">
        <div className="bg-red-500 text-white text-xs px-3 py-2 rounded-lg shadow-lg max-w-xs">
          Chat unavailable: {error}
        </div>
      </div>
    );
  }

  if (!config) {
    return null;
  }

  return <ChatWidget chatbotId={chatbotId} config={config} />;
}