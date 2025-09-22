'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

export default function TestEmbedPage() {
  const searchParams = useSearchParams();
  const chatbotId = searchParams.get('chatbot');
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!chatbotId) {
      setError('No chatbot ID provided');
      return;
    }

    // Create and load the embed script
    const script = document.createElement('script');
    script.src = '/embed.js';
    script.setAttribute('data-chatbot-id', chatbotId);
    script.setAttribute('data-api-base', window.location.origin);
    script.async = true;
    
    script.onload = () => {
      setScriptLoaded(true);
    };
    
    script.onerror = () => {
      setError('Failed to load chatbot script');
    };
    
    document.head.appendChild(script);
    
    // Cleanup
    return () => {
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
      
      // Remove widget if it exists
      const widgetContainer = document.getElementById('chatbot-widget-container');
      if (widgetContainer) {
        widgetContainer.remove();
      }
      
      // Clean up global widget reference
      if (window.ChatbotWidget) {
        delete window.ChatbotWidget;
      }
    };
  }, [chatbotId]);

  if (!chatbotId) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 text-red-400">
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <h3 className="mt-2 text-sm font-medium text-gray-900">Missing Chatbot ID</h3>
          <p className="mt-1 text-sm text-gray-500">
            Please provide a chatbot ID in the URL parameters.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold text-gray-900">
              Chatbot Preview
            </h1>
            <div className="flex items-center space-x-2">
              <div className={`h-3 w-3 rounded-full ${scriptLoaded ? 'bg-green-400' : 'bg-yellow-400'}`}></div>
              <span className="text-sm text-gray-600">
                {scriptLoaded ? 'Widget Loaded' : 'Loading Widget...'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Left Column - Sample Content */}
            <div className="space-y-6">
              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="px-4 py-5 sm:p-6">
                  <h3 className="text-lg leading-6 font-medium text-gray-900">
                    Welcome to Our Website
                  </h3>
                  <div className="mt-2 max-w-xl text-sm text-gray-500">
                    <p>
                      This is a sample page to demonstrate how your chatbot will appear on your website. 
                      The chat widget should appear in the bottom-right corner of the screen.
                    </p>
                  </div>
                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => {
                        if (window.ChatbotWidget) {
                          window.ChatbotWidget.open();
                        }
                      }}
                      className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    >
                      Open Chat Widget
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="px-4 py-5 sm:p-6">
                  <h3 className="text-lg leading-6 font-medium text-gray-900">
                    About Our Service
                  </h3>
                  <div className="mt-2 text-sm text-gray-500">
                    <p className="mb-3">
                      We provide excellent customer service and support. Our AI-powered chatbot 
                      can help answer your questions instantly.
                    </p>
                    <p className="mb-3">
                      Try asking questions like:
                    </p>
                    <ul className="list-disc list-inside space-y-1 text-gray-600">
                      <li>What are your business hours?</li>
                      <li>How can I contact support?</li>
                      <li>What services do you offer?</li>
                      <li>How do I get started?</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="px-4 py-5 sm:p-6">
                  <h3 className="text-lg leading-6 font-medium text-gray-900">
                    Features
                  </h3>
                  <div className="mt-2">
                    <dl className="space-y-3">
                      <div>
                        <dt className="text-sm font-medium text-gray-900">Instant Responses</dt>
                        <dd className="text-sm text-gray-500">Get answers to your questions immediately</dd>
                      </div>
                      <div>
                        <dt className="text-sm font-medium text-gray-900">24/7 Availability</dt>
                        <dd className="text-sm text-gray-500">Our chatbot is available around the clock</dd>
                      </div>
                      <div>
                        <dt className="text-sm font-medium text-gray-900">Smart Responses</dt>
                        <dd className="text-sm text-gray-500">AI-powered responses based on your knowledge base</dd>
                      </div>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column - Instructions */}
            <div className="space-y-6">
              <div className="bg-blue-50 overflow-hidden shadow rounded-lg">
                <div className="px-4 py-5 sm:p-6">
                  <h3 className="text-lg leading-6 font-medium text-blue-900">
                    Testing Instructions
                  </h3>
                  <div className="mt-2 text-sm text-blue-700">
                    <p className="mb-3">
                      This preview shows how your chatbot will appear on your website:
                    </p>
                    <ol className="list-decimal list-inside space-y-2">
                      <li>Look for the chat button in the bottom-right corner</li>
                      <li>Click the button to open the chat widget</li>
                      <li>Type a message to test the chatbot functionality</li>
                      <li>Try different types of questions</li>
                      <li>Test the widget&apos;s responsiveness on different screen sizes</li>
                    </ol>
                  </div>
                </div>
              </div>

              {error && (
                <div className="bg-red-50 overflow-hidden shadow rounded-lg">
                  <div className="px-4 py-5 sm:p-6">
                    <h3 className="text-lg leading-6 font-medium text-red-900">
                      Error Loading Widget
                    </h3>
                    <div className="mt-2 text-sm text-red-700">
                      <p>{error}</p>
                      <p className="mt-2">
                        Please check your chatbot configuration and try again.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-gray-50 overflow-hidden shadow rounded-lg">
                <div className="px-4 py-5 sm:p-6">
                  <h3 className="text-lg leading-6 font-medium text-gray-900">
                    Widget Status
                  </h3>
                  <div className="mt-2 text-sm text-gray-600">
                    <div className="space-y-2">
                      <div className="flex items-center">
                        <div className={`h-2 w-2 rounded-full mr-2 ${scriptLoaded ? 'bg-green-400' : 'bg-yellow-400'}`}></div>
                        <span>Script Loading: {scriptLoaded ? 'Complete' : 'In Progress'}</span>
                      </div>
                      <div className="flex items-center">
                        <div className="h-2 w-2 rounded-full mr-2 bg-blue-400"></div>
                        <span>Chatbot ID: {chatbotId}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="px-4 py-5 sm:p-6">
                  <h3 className="text-lg leading-6 font-medium text-gray-900">
                    Widget Controls
                  </h3>
                  <div className="mt-2 space-y-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (window.ChatbotWidget) {
                          window.ChatbotWidget.open();
                        }
                      }}
                      className="w-full inline-flex justify-center items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    >
                      Open Chat
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.ChatbotWidget) {
                          window.ChatbotWidget.close();
                        }
                      }}
                      className="w-full inline-flex justify-center items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    >
                      Close Chat
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.ChatbotWidget) {
                          window.ChatbotWidget.toggle();
                        }
                      }}
                      className="w-full inline-flex justify-center items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    >
                      Toggle Chat
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t">
        <div className="max-w-7xl mx-auto py-4 px-4 sm:px-6 lg:px-8">
          <p className="text-center text-sm text-gray-500">
            This is a preview page for testing your chatbot widget integration.
          </p>
        </div>
      </footer>
    </div>
  );
}

// Extend Window interface for TypeScript
declare global {
  interface Window {
    ChatbotWidget?: {
      open: () => void;
      close: () => void;
      toggle: () => void;
      sendMessage: (message: string) => void;
      isOpen: () => boolean;
      getMessages: () => unknown[];
      clearMessages: () => void;
    };
  }
}