'use client';

import { useState, useEffect, useCallback } from 'react';
import { useDashboard } from '@/lib/hooks/useDashboard';
import { useEmbed, EmbedCustomization } from '@/lib/hooks/useEmbed';
import CodeBlock from '@/components/CodeBlock';
import EmbedPreview from '@/components/EmbedPreview';

export default function EmbedPage() {
  const { chatbots, loading: chatbotsLoading } = useDashboard();
  const { 
    loading, 
    error, 
    generateEmbedScript, 
    rotateEmbedKey
  } = useEmbed();
  
  const [selectedChatbotId, setSelectedChatbotId] = useState<string>('');
  const [embedScript, setEmbedScript] = useState<{
    script: string;
    chatbotId: string;
    instructions: {
      html: string;
      testing: string;
    };
  } | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [customizations, setCustomizations] = useState<EmbedCustomization>({
    position: 'bottom-right',
    theme: 'default',
    showOnLoad: false,
  });

  // Select first active chatbot by default
  useEffect(() => {
    if (chatbots.length > 0 && !selectedChatbotId) {
      const activeChatbot = chatbots.find(bot => bot.isActive) || chatbots[0];
      setSelectedChatbotId(activeChatbot.chatbotId);
    }
  }, [chatbots, selectedChatbotId]);

  const loadEmbedScript = useCallback(async () => {
    if (!selectedChatbotId) return;
    
    const script = await generateEmbedScript(selectedChatbotId);
    if (script) {
      setEmbedScript(script);
    }
  }, [selectedChatbotId, generateEmbedScript]);

  // Load embed script when chatbot selection changes
  useEffect(() => {
    if (selectedChatbotId) {
      loadEmbedScript();
    }
  }, [selectedChatbotId, loadEmbedScript]);

  const handleRotateKey = async () => {
    if (!selectedChatbotId) return;
    
    const success = await rotateEmbedKey(selectedChatbotId);
    if (success) {
      // Reload the embed script with the new key
      await loadEmbedScript();
    }
  };

  const selectedChatbot = chatbots.find(bot => bot.chatbotId === selectedChatbotId);

  if (chatbotsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (chatbots.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="mx-auto h-12 w-12 text-gray-400">
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        </div>
        <h3 className="mt-2 text-sm font-medium text-gray-900">No chatbots</h3>
        <p className="mt-1 text-sm text-gray-500">
          Create a chatbot first to generate embed code.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Embed Code</h1>
        <p className="mt-2 text-gray-600">
          Get the embed script to add your chatbot to your website.
        </p>
      </div>

      {/* Chatbot Selection */}
      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-lg font-medium text-gray-900 mb-4">Select Chatbot</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {chatbots.map((chatbot) => (
            <div
              key={chatbot.chatbotId}
              className={`relative rounded-lg border p-4 cursor-pointer transition-colors ${
                selectedChatbotId === chatbot.chatbotId
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-300 hover:border-gray-400'
              }`}
              onClick={() => setSelectedChatbotId(chatbot.chatbotId)}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div
                    className="h-3 w-3 rounded-full mr-3"
                    style={{ backgroundColor: chatbot.branding.color }}
                  />
                  <div>
                    <h3 className="text-sm font-medium text-gray-900">
                      {chatbot.name}
                    </h3>
                    <p className="text-xs text-gray-500">
                      {chatbot.isActive ? 'Active' : 'Inactive'}
                    </p>
                  </div>
                </div>
                {selectedChatbotId === chatbot.chatbotId && (
                  <div className="text-blue-500">
                    <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">Error</h3>
              <p className="text-sm text-red-700 mt-1">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Embed Script Display */}
      {embedScript && selectedChatbot && (
        <div className="space-y-6">
          {/* Script Code */}
          <div className="bg-white shadow rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-medium text-gray-900">Embed Script</h2>
              <div className="flex space-x-2">
                <button
                  onClick={handleRotateKey}
                  disabled={loading}
                  className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-600 mr-2"></div>
                      Regenerating...
                    </>
                  ) : (
                    <>
                      <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      Regenerate Key
                    </>
                  )}
                </button>
              </div>
            </div>
            
            <CodeBlock 
              code={embedScript.script}
              title="HTML Embed Code"
              language="html"
            />
            
            <div className="mt-4 p-4 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-800">
                <strong>Instructions:</strong> {embedScript.instructions.html}
              </p>
            </div>
          </div>

          {/* Live Preview */}
          <div className="bg-white shadow rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-medium text-gray-900">Live Preview</h2>
              <button
                onClick={() => setShowPreview(!showPreview)}
                className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={showPreview ? "M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21" : "M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"} />
                </svg>
                {showPreview ? 'Hide Preview' : 'Show Preview'}
              </button>
            </div>
            
            {showPreview && (
              <EmbedPreview chatbotId={selectedChatbotId} />
            )}
            
            <div className="mt-4 text-sm text-gray-600">
              <p>
                The preview shows how your chatbot will appear on your website. 
                You can test the functionality by clicking the chat button in the preview.
              </p>
            </div>
          </div>

          {/* Customization Options */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Customization Options</h2>
            
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Widget Position
                </label>
                <select
                  value={customizations.position}
                  onChange={(e) => setCustomizations(prev => ({ ...prev, position: e.target.value }))}
                  className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                >
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-left">Bottom Left</option>
                  <option value="top-right">Top Right</option>
                  <option value="top-left">Top Left</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Theme
                </label>
                <select
                  value={customizations.theme}
                  onChange={(e) => setCustomizations(prev => ({ ...prev, theme: e.target.value }))}
                  className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                >
                  <option value="default">Default</option>
                  <option value="minimal">Minimal</option>
                  <option value="rounded">Rounded</option>
                </select>
              </div>
            </div>
            
            <div className="mt-4">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={customizations.showOnLoad}
                  onChange={(e) => setCustomizations(prev => ({ ...prev, showOnLoad: e.target.checked }))}
                  className="rounded border-gray-300 text-blue-600 shadow-sm focus:border-blue-300 focus:ring focus:ring-blue-200 focus:ring-opacity-50"
                />
                <span className="ml-2 text-sm text-gray-700">
                  Show chat widget expanded on page load
                </span>
              </label>
            </div>
            
            <div className="mt-4 p-4 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-800">
                <strong>Note:</strong> Advanced customization options are available in the chatbot settings. 
                You can modify colors, bot name, and behavior from the Settings page.
              </p>
            </div>
          </div>

          {/* Integration Instructions */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Integration Instructions</h2>
            
            <div className="space-y-6">
              <div>
                <h3 className="text-base font-medium text-gray-900 mb-2">Step 1: Copy the Embed Code</h3>
                <p className="text-sm text-gray-600">
                  Copy the embed script above and paste it into your website&apos;s HTML.
                </p>
              </div>
              
              <div>
                <h3 className="text-base font-medium text-gray-900 mb-2">Step 2: Add to Your Website</h3>
                <p className="text-sm text-gray-600 mb-2">
                  Place the script tag before the closing <code className="bg-gray-100 px-1 rounded">&lt;/body&gt;</code> tag in your HTML:
                </p>
                <CodeBlock
                  code={`<html>
  <head>
    <!-- Your head content -->
  </head>
  <body>
    <!-- Your page content -->
    
    <!-- Chatbot embed script -->
    ${embedScript.script}
  </body>
</html>`}
                  language="html"
                  title="Complete HTML Example"
                />
              </div>
              
              <div>
                <h3 className="text-base font-medium text-gray-900 mb-2">Step 3: Configure Origins</h3>
                <p className="text-sm text-gray-600 mb-2">
                  Make sure your website domain is added to the origin whitelist in your chatbot settings:
                </p>
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-sm font-mono text-gray-800">
                    Current origins: {selectedChatbot.originWhitelist.join(', ')}
                  </p>
                </div>
              </div>
              
              <div>
                <h3 className="text-base font-medium text-gray-900 mb-2">Step 4: Test the Integration</h3>
                <p className="text-sm text-gray-600">
                  Visit your website and look for the chat button in the bottom-right corner. 
                  Click it to test the chatbot functionality.
                </p>
              </div>
            </div>
          </div>

          {/* Troubleshooting Guide */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Troubleshooting Guide</h2>
            
            <div className="space-y-4">
              <div className="border-l-4 border-yellow-400 bg-yellow-50 p-4">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-yellow-800">
                      Widget not appearing?
                    </h3>
                    <div className="mt-2 text-sm text-yellow-700">
                      <ul className="list-disc list-inside space-y-1">
                        <li>Check that the script is placed before the closing &lt;/body&gt; tag</li>
                        <li>Verify your domain is in the origin whitelist</li>
                        <li>Check browser console for JavaScript errors</li>
                        <li>Ensure the chatbot is set to &quot;Active&quot; status</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="border-l-4 border-red-400 bg-red-50 p-4">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-red-800">
                      Getting &quot;Origin not authorized&quot; error?
                    </h3>
                    <div className="mt-2 text-sm text-red-700">
                      <ul className="list-disc list-inside space-y-1">
                        <li>Add your website domain to the origin whitelist in Settings</li>
                        <li>Use the exact domain format (e.g., https://example.com)</li>
                        <li>For testing, you can temporarily add &quot;*&quot; to allow all origins</li>
                        <li>Clear browser cache after updating origins</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="border-l-4 border-blue-400 bg-blue-50 p-4">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-blue-800">
                      Widget appears but doesn&apos;t respond?
                    </h3>
                    <div className="mt-2 text-sm text-blue-700">
                      <ul className="list-disc list-inside space-y-1">
                        <li>Check that your knowledge base has content</li>
                        <li>Verify API endpoints are accessible</li>
                        <li>Check network tab for failed requests</li>
                        <li>Try regenerating the embed key</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="border-l-4 border-green-400 bg-green-50 p-4">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-green-800">
                      Need help with advanced customization?
                    </h3>
                    <div className="mt-2 text-sm text-green-700">
                      <ul className="list-disc list-inside space-y-1">
                        <li>Use the Settings page to customize colors and branding</li>
                        <li>Modify the bot name and response tone</li>
                        <li>Add custom CSS to your website to further style the widget</li>
                        <li>Contact support for enterprise customization options</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}