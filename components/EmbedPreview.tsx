'use client';

import { useState, useEffect } from 'react';

interface EmbedPreviewProps {
  chatbotId: string;
  className?: string;
}

export default function EmbedPreview({ chatbotId, className = '' }: EmbedPreviewProps) {
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (chatbotId) {
      const baseUrl = window.location.origin;
      const url = `${baseUrl}/test-embed?chatbot=${chatbotId}`;
      setPreviewUrl(url);
      setIsLoading(false);
    } else {
      setError('No chatbot ID provided');
      setIsLoading(false);
    }
  }, [chatbotId]);

  const handleIframeLoad = () => {
    setIsLoading(false);
    setError(null);
  };

  const handleIframeError = () => {
    setIsLoading(false);
    setError('Failed to load preview');
  };

  if (error) {
    return (
      <div className={`border rounded-lg bg-red-50 border-red-200 ${className}`}>
        <div className="p-8 text-center">
          <div className="mx-auto h-12 w-12 text-red-400 mb-4">
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <h3 className="text-sm font-medium text-red-800">Preview Error</h3>
          <p className="text-sm text-red-600 mt-1">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`border rounded-lg overflow-hidden bg-white ${className}`}>
      {/* Browser Chrome */}
      <div className="bg-gray-50 px-4 py-3 border-b flex items-center space-x-2">
        <div className="flex space-x-1">
          <div className="w-3 h-3 bg-red-400 rounded-full"></div>
          <div className="w-3 h-3 bg-yellow-400 rounded-full"></div>
          <div className="w-3 h-3 bg-green-400 rounded-full"></div>
        </div>
        <div className="flex-1 mx-4">
          <div className="bg-white border rounded px-3 py-1 text-sm text-gray-600 font-mono truncate">
            {previewUrl}
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => window.open(previewUrl, '_blank')}
            className="text-gray-400 hover:text-gray-600 transition-colors"
            title="Open in new tab"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
          </button>
          <button
            onClick={() => {
              const iframe = document.querySelector(`iframe[src="${previewUrl}"]`) as HTMLIFrameElement;
              if (iframe) {
                iframe.src = iframe.src; // Reload iframe
                setIsLoading(true);
              }
            }}
            className="text-gray-400 hover:text-gray-600 transition-colors"
            title="Refresh preview"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="absolute inset-0 bg-white bg-opacity-75 flex items-center justify-center z-10">
          <div className="flex items-center space-x-2 text-gray-600">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
            <span className="text-sm">Loading preview...</span>
          </div>
        </div>
      )}

      {/* Preview Iframe */}
      <div className="relative">
        <iframe
          src={previewUrl}
          className="w-full h-96 border-0"
          title="Chatbot Preview"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          onLoad={handleIframeLoad}
          onError={handleIframeError}
        />
      </div>
    </div>
  );
}