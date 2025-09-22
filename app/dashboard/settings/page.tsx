'use client';

import { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { useAuth } from '@/lib/auth-wrapper';
import { useDashboard } from '@/lib/hooks/useDashboard';
import { useChatbotSettings, ChatbotSettings } from '@/lib/hooks/useChatbotSettings';
import { plans } from '@/lib/config';

interface FormData {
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
}

export default function SettingsPage() {
  const { user } = useAuth();
  const { chatbots, loading: dashboardLoading } = useDashboard();
  const { 
    fetchChatbotSettings, 
    updateChatbotSettings, 
    validateSettings,
    loading: settingsLoading,
    error: settingsError 
  } = useChatbotSettings();
  
  const [selectedChatbot, setSelectedChatbot] = useState<ChatbotSettings | null>(null);
  const [formData, setFormData] = useState<FormData | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [newOrigin, setNewOrigin] = useState('');

  // Select first chatbot when chatbots load
  useEffect(() => {
    if (chatbots.length > 0 && !selectedChatbot) {
      fetchChatbotDetails(chatbots[0].chatbotId);
    }
  }, [chatbots, selectedChatbot]);

  // Update error state when settings error changes
  useEffect(() => {
    if (settingsError) {
      setError(settingsError);
    }
  }, [settingsError]);

  const fetchChatbotDetails = useCallback(async (chatbotId: string) => {
    setError(null);
    
    const chatbot = await fetchChatbotSettings(chatbotId);
    if (chatbot) {
      setSelectedChatbot(chatbot);
      setFormData({
        name: chatbot.name,
        description: chatbot.description,
        originWhitelist: [...chatbot.originWhitelist],
        branding: { ...chatbot.branding },
        settings: { ...chatbot.settings },
        isActive: chatbot.isActive,
      });
    }
  }, [fetchChatbotSettings]);

  const handleSave = async () => {
    if (!selectedChatbot || !formData) return;

    // Validate form data
    const validationErrors = validateSettings(formData);
    if (validationErrors.length > 0) {
      setError(validationErrors.join(', '));
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    const updatedChatbot = await updateChatbotSettings(selectedChatbot.chatbotId, formData);
    
    if (updatedChatbot) {
      setSelectedChatbot(updatedChatbot);
      setSuccess('Settings saved successfully!');
      
      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(null), 3000);
    }
    
    setSaving(false);
  };

  const handleInputChange = (field: string, value: string | number | boolean | string[]) => {
    if (!formData) return;

    setFormData(prev => {
      if (!prev) return null;
      
      if (field.includes('.')) {
        const [parent, child] = field.split('.');
        const parentValue = prev[parent as keyof FormData];
        if (typeof parentValue === 'object' && parentValue !== null) {
          return {
            ...prev,
            [parent]: {
              ...parentValue,
              [child]: value,
            },
          };
        }
      }
      
      return {
        ...prev,
        [field]: value,
      };
    });
  };

  const addOrigin = () => {
    if (!newOrigin.trim() || !formData) return;

    const trimmedOrigin = newOrigin.trim();
    if (formData.originWhitelist.includes(trimmedOrigin)) {
      setError('Origin already exists in whitelist');
      return;
    }

    // Validate using the hook's validation function
    const validationErrors = validateSettings({ originWhitelist: [trimmedOrigin] });
    if (validationErrors.length > 0) {
      setError('Invalid URL format. Use * for all origins or a valid URL like https://example.com');
      return;
    }

    setFormData(prev => prev ? {
      ...prev,
      originWhitelist: [...prev.originWhitelist, trimmedOrigin],
    } : null);
    setNewOrigin('');
    setError(null);
  };

  const removeOrigin = (index: number) => {
    if (!formData) return;
    
    setFormData(prev => prev ? {
      ...prev,
      originWhitelist: prev.originWhitelist.filter((_, i) => i !== index),
    } : null);
  };

  const getPlanLimits = () => {
    if (!user) return plans.free;
    return plans[user.plan as keyof typeof plans] || plans.free;
  };

  const planLimits = getPlanLimits();

  if (dashboardLoading || settingsLoading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (chatbots.length === 0) {
    return (
      <div className="text-center py-12">
        <h2 className="text-xl font-semibold text-gray-900 mb-2">No Chatbots Found</h2>
        <p className="text-gray-600">Create a chatbot first to access settings.</p>
      </div>
    );
  }

  if (!selectedChatbot || !formData) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="text-center">
          <p className="text-gray-600">Loading chatbot settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Settings</h1>
        <p className="mt-2 text-gray-600">
          Configure your chatbot settings and customize its behavior.
        </p>
      </div>

      {/* Chatbot Selection */}
      {chatbots.length > 1 && (
        <div className="bg-white shadow rounded-lg p-6 mb-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Select Chatbot</h2>
          <select
            value={selectedChatbot.chatbotId}
            onChange={(e) => fetchChatbotDetails(e.target.value)}
            className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          >
            {chatbots.map((chatbot) => (
              <option key={chatbot.chatbotId} value={chatbot.chatbotId}>
                {chatbot.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Error/Success Messages */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4 mb-6">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          </div>
        </div>
      )}

      {success && (
        <div className="bg-green-50 border border-green-200 rounded-md p-4 mb-6">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-green-800">{success}</p>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-6">
        {/* Basic Configuration */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Basic Configuration</h2>
          
          <div className="grid grid-cols-1 gap-6">
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                Chatbot Name
              </label>
              <input
                type="text"
                id="name"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                placeholder="My Awesome Chatbot"
                maxLength={100}
              />
              <p className="mt-1 text-sm text-gray-500">
                {formData.name.length}/100 characters
              </p>
            </div>

            <div>
              <label htmlFor="description" className="block text-sm font-medium text-gray-700">
                Description
              </label>
              <textarea
                id="description"
                value={formData.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                rows={3}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                placeholder="A helpful chatbot for customer support..."
                maxLength={500}
              />
              <p className="mt-1 text-sm text-gray-500">
                {formData.description.length}/500 characters
              </p>
            </div>

            <div>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) => handleInputChange('isActive', e.target.checked)}
                  className="rounded border-gray-300 text-blue-600 shadow-sm focus:border-blue-300 focus:ring focus:ring-blue-200 focus:ring-opacity-50"
                />
                <span className="ml-2 text-sm text-gray-700">Chatbot is active</span>
              </label>
              <p className="mt-1 text-sm text-gray-500">
                When inactive, the chatbot will not respond to messages
              </p>
            </div>
          </div>
        </div>

        {/* Branding Customization */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Branding</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="botName" className="block text-sm font-medium text-gray-700">
                Bot Display Name
              </label>
              <input
                type="text"
                id="botName"
                value={formData.branding.botName}
                onChange={(e) => handleInputChange('branding.botName', e.target.value)}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                placeholder="Assistant"
                maxLength={50}
              />
              <p className="mt-1 text-sm text-gray-500">
                Name shown to users in the chat widget
              </p>
            </div>

            <div>
              <label htmlFor="color" className="block text-sm font-medium text-gray-700">
                Primary Color
              </label>
              <div className="mt-1 flex items-center space-x-3">
                <input
                  type="color"
                  id="color"
                  value={formData.branding.color}
                  onChange={(e) => handleInputChange('branding.color', e.target.value)}
                  className="h-10 w-20 border border-gray-300 rounded-md cursor-pointer"
                />
                <input
                  type="text"
                  value={formData.branding.color}
                  onChange={(e) => handleInputChange('branding.color', e.target.value)}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  placeholder="#3B82F6"
                  pattern="^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$"
                />
              </div>
              <p className="mt-1 text-sm text-gray-500">
                Color used for the chat widget and buttons
              </p>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="avatarUrl" className="block text-sm font-medium text-gray-700">
                Avatar URL
              </label>
              <input
                type="url"
                id="avatarUrl"
                value={formData.branding.avatarUrl}
                onChange={(e) => handleInputChange('branding.avatarUrl', e.target.value)}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                placeholder="https://example.com/avatar.png"
              />
              <p className="mt-1 text-sm text-gray-500">
                URL to an image for the bot avatar (leave empty for default)
              </p>
            </div>
          </div>

          {/* Preview */}
          <div className="mt-6 p-4 bg-gray-50 rounded-lg">
            <h3 className="text-sm font-medium text-gray-700 mb-3">Preview</h3>
            <div className="flex items-center space-x-3">
              <div 
                className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium"
                style={{ backgroundColor: formData.branding.color }}
              >
                {formData.branding.avatarUrl ? (
                  <Image 
                    src={formData.branding.avatarUrl} 
                    alt="Bot avatar" 
                    width={32}
                    height={32}
                    className="w-8 h-8 rounded-full object-cover"
                    onError={(e) => {
                      const target = e.currentTarget as HTMLImageElement;
                      target.style.display = 'none';
                      const nextElement = target.nextElementSibling as HTMLElement;
                      if (nextElement) {
                        nextElement.style.display = 'block';
                      }
                    }}
                  />
                ) : null}
                <span style={{ display: formData.branding.avatarUrl ? 'none' : 'block' }}>
                  {formData.branding.botName.charAt(0).toUpperCase()}
                </span>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">{formData.branding.botName}</p>
                <p className="text-xs text-gray-500">How can I help you today?</p>
              </div>
            </div>
          </div>
        </div>

        {/* Behavior Settings */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Behavior Settings</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="tone" className="block text-sm font-medium text-gray-700">
                Reply Tone
              </label>
              <select
                id="tone"
                value={formData.settings.tone}
                onChange={(e) => handleInputChange('settings.tone', e.target.value)}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="formal">Formal - Professional and polite</option>
                <option value="casual">Casual - Friendly and conversational</option>
                <option value="playful">Playful - Fun and energetic</option>
              </select>
            </div>

            <div>
              <label htmlFor="fallbackThreshold" className="block text-sm font-medium text-gray-700">
                Knowledge Base Confidence Threshold
              </label>
              <div className="mt-1">
                <input
                  type="range"
                  id="fallbackThreshold"
                  min="0"
                  max="1"
                  step="0.1"
                  value={formData.settings.fallbackThreshold}
                  onChange={(e) => handleInputChange('settings.fallbackThreshold', parseFloat(e.target.value))}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>0.0 (Low)</span>
                  <span className="font-medium">{formData.settings.fallbackThreshold.toFixed(1)}</span>
                  <span>1.0 (High)</span>
                </div>
              </div>
              <p className="mt-1 text-sm text-gray-500">
                Higher values require better matches before using knowledge base answers
              </p>
            </div>
          </div>
        </div>

        {/* Origin Whitelist */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Allowed Origins</h2>
          <p className="text-sm text-gray-600 mb-4">
            Specify which websites can embed your chatbot. Use * to allow all origins (not recommended for production).
          </p>
          
          <div className="space-y-4">
            <div className="flex space-x-2">
              <input
                type="text"
                value={newOrigin}
                onChange={(e) => setNewOrigin(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && addOrigin()}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                placeholder="https://example.com or *"
              />
              <button
                type="button"
                onClick={addOrigin}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                Add
              </button>
            </div>

            <div className="space-y-2">
              {formData.originWhitelist.map((origin, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-md">
                  <span className="text-sm font-mono text-gray-900">{origin}</span>
                  <button
                    type="button"
                    onClick={() => removeOrigin(index)}
                    className="text-red-600 hover:text-red-800 focus:outline-none"
                    disabled={formData.originWhitelist.length === 1}
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>

            {formData.originWhitelist.length === 1 && (
              <p className="text-sm text-gray-500">
                At least one origin must be specified
              </p>
            )}
          </div>
        </div>

        {/* Plan Information */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Plan & Usage</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-blue-50 p-4 rounded-lg">
              <h3 className="text-sm font-medium text-blue-900">Current Plan</h3>
              <p className="text-2xl font-bold text-blue-600 capitalize">{user?.plan || 'free'}</p>
            </div>

            <div className="bg-green-50 p-4 rounded-lg">
              <h3 className="text-sm font-medium text-green-900">Chatbots</h3>
              <p className="text-2xl font-bold text-green-600">
                {chatbots.length}/{planLimits.maxChatbots === -1 ? '∞' : planLimits.maxChatbots}
              </p>
            </div>

            <div className="bg-yellow-50 p-4 rounded-lg">
              <h3 className="text-sm font-medium text-yellow-900">Knowledge Items</h3>
              <p className="text-2xl font-bold text-yellow-600">
                0/{planLimits.maxKnowledgeItems === -1 ? '∞' : planLimits.maxKnowledgeItems}
              </p>
            </div>

            <div className="bg-purple-50 p-4 rounded-lg">
              <h3 className="text-sm font-medium text-purple-900">Monthly Chats</h3>
              <p className="text-2xl font-bold text-purple-600">
                0/{planLimits.maxChatsPerMonth === -1 ? '∞' : planLimits.maxChatsPerMonth}
              </p>
            </div>
          </div>

          {user?.plan === 'free' && (
            <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-md">
              <div className="flex">
                <div className="flex-shrink-0">
                  <svg className="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-blue-800">Upgrade to Pro</h3>
                  <p className="mt-1 text-sm text-blue-700">
                    Get more chatbots, knowledge items, and unlimited monthly chats.
                  </p>
                  <div className="mt-2">
                    <button className="text-sm bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700">
                      Upgrade Now
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Save Button */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>
    </div>
  );
}