'use client';

import { useState, useEffect } from 'react';
import { useAnalytics } from '@/lib/hooks/useAnalytics';
import { useDashboard } from '@/lib/hooks/useDashboard';
import { AnalyticsCharts } from '@/components/AnalyticsCharts';

export default function AnalyticsPage() {
  const { chatbots } = useDashboard();
  const [selectedChatbot, setSelectedChatbot] = useState<string>('');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('30');
  const [customDateRange, setCustomDateRange] = useState({
    startDate: '',
    endDate: ''
  });

  const { analytics, loading, error, fetchAnalytics, exportAnalytics, refreshAnalytics } = useAnalytics({
    chatbotId: selectedChatbot,
    period: selectedPeriod,
    startDate: customDateRange.startDate || undefined,
    endDate: customDateRange.endDate || undefined,
    autoRefresh: true,
    refreshInterval: 300000 // 5 minutes
  });

  // Set default chatbot when chatbots load
  useEffect(() => {
    if (chatbots.length > 0 && !selectedChatbot) {
      setSelectedChatbot(chatbots[0].chatbotId);
    }
  }, [chatbots, selectedChatbot]);

  // Fetch analytics when chatbot changes
  useEffect(() => {
    if (selectedChatbot) {
      fetchAnalytics(selectedChatbot);
    }
  }, [selectedChatbot, fetchAnalytics]);

  const handleExport = async (format: 'csv' | 'json') => {
    const success = await exportAnalytics(selectedChatbot, format);
    if (success) {
      // Could show a success toast here
      console.log(`Analytics exported as ${format.toUpperCase()}`);
    }
  };

  const handlePeriodChange = (period: string) => {
    setSelectedPeriod(period);
    if (period !== 'custom') {
      setCustomDateRange({ startDate: '', endDate: '' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Analytics</h1>
          <p className="mt-2 text-gray-600">
            Monitor your chatbot&apos;s performance and usage statistics.
          </p>
        </div>
        
        <div className="mt-4 sm:mt-0 flex flex-col sm:flex-row gap-3">
          <button
            onClick={refreshAnalytics}
            disabled={loading}
            className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
          
          <div className="flex gap-2">
            <button
              onClick={() => handleExport('csv')}
              disabled={loading || !analytics}
              className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
            >
              Export CSV
            </button>
            <button
              onClick={() => handleExport('json')}
              disabled={loading || !analytics}
              className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
            >
              Export JSON
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white shadow rounded-lg p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Chatbot Selection */}
          <div>
            <label htmlFor="chatbot-select" className="block text-sm font-medium text-gray-700 mb-2">
              Chatbot
            </label>
            <select
              id="chatbot-select"
              value={selectedChatbot}
              onChange={(e) => setSelectedChatbot(e.target.value)}
              className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
            >
              {chatbots.map((chatbot) => (
                <option key={chatbot.chatbotId} value={chatbot.chatbotId}>
                  {chatbot.name}
                </option>
              ))}
            </select>
          </div>

          {/* Period Selection */}
          <div>
            <label htmlFor="period-select" className="block text-sm font-medium text-gray-700 mb-2">
              Time Period
            </label>
            <select
              id="period-select"
              value={selectedPeriod}
              onChange={(e) => handlePeriodChange(e.target.value)}
              className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="custom">Custom range</option>
            </select>
          </div>

          {/* Custom Date Range */}
          {selectedPeriod === 'custom' && (
            <div className="md:col-span-1">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Date Range
              </label>
              <div className="flex gap-2">
                <input
                  type="date"
                  value={customDateRange.startDate}
                  onChange={(e) => setCustomDateRange(prev => ({ ...prev, startDate: e.target.value }))}
                  className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                />
                <input
                  type="date"
                  value={customDateRange.endDate}
                  onChange={(e) => setCustomDateRange(prev => ({ ...prev, endDate: e.target.value }))}
                  className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="bg-white shadow rounded-lg p-6">
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="ml-3 text-gray-600">Loading analytics...</span>
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">Error loading analytics</h3>
              <p className="mt-1 text-sm text-red-700">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Analytics Content */}
      {analytics && !loading && (
        <>
          {/* Key Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white overflow-hidden shadow rounded-lg">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <svg className="h-6 w-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">Total Chats</dt>
                      <dd className="text-lg font-medium text-gray-900">{analytics.totalStats.totalChats.toLocaleString()}</dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white overflow-hidden shadow rounded-lg">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <svg className="h-6 w-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">Unique Sessions</dt>
                      <dd className="text-lg font-medium text-gray-900">{analytics.totalStats.uniqueSessions.toLocaleString()}</dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white overflow-hidden shadow rounded-lg">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <svg className="h-6 w-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    </svg>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">Fallback Rate</dt>
                      <dd className="text-lg font-medium text-gray-900">{(analytics.totalStats.fallbackRate * 100).toFixed(1)}%</dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white overflow-hidden shadow rounded-lg">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <svg className="h-6 w-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">Avg Response Time</dt>
                      <dd className="text-lg font-medium text-gray-900">{analytics.totalStats.avgResponseTime}ms</dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Charts */}
          <AnalyticsCharts analytics={analytics} />

          {/* Usage Statistics */}
          <div className="bg-white shadow rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Usage Statistics</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <dt className="text-sm font-medium text-gray-500">Knowledge Base Responses</dt>
                <dd className="mt-1 text-2xl font-semibold text-green-600">
                  {analytics.totalStats.kbResponses.toLocaleString()}
                </dd>
                <dd className="text-sm text-gray-500">
                  {analytics.totalStats.totalChats > 0 
                    ? ((analytics.totalStats.kbResponses / analytics.totalStats.totalChats) * 100).toFixed(1)
                    : 0}% of total
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">AI Generated Responses</dt>
                <dd className="mt-1 text-2xl font-semibold text-blue-600">
                  {analytics.totalStats.llmResponses.toLocaleString()}
                </dd>
                <dd className="text-sm text-gray-500">
                  {analytics.totalStats.totalChats > 0 
                    ? ((analytics.totalStats.llmResponses / analytics.totalStats.totalChats) * 100).toFixed(1)
                    : 0}% of total
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Tokens Used</dt>
                <dd className="mt-1 text-2xl font-semibold text-purple-600">
                  {analytics.totalStats.totalTokensUsed.toLocaleString()}
                </dd>
                <dd className="text-sm text-gray-500">
                  Estimated cost: ${((analytics.totalStats.totalTokensUsed / 1000) * 0.002).toFixed(4)}
                </dd>
              </div>
            </div>
          </div>

          {/* Recent Activity */}
          {analytics.recentActivity.length > 0 && (
            <div className="bg-white shadow rounded-lg p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Recent Activity</h3>
              <div className="space-y-4">
                {analytics.recentActivity.slice(0, 5).map((activity) => (
                  <div key={activity._id} className="border-l-4 border-gray-200 pl-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="text-sm text-gray-600 truncate">
                          {activity.userMessage}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          {new Date(activity.createdAt).toLocaleString()} • 
                          <span className={`ml-1 px-2 py-1 rounded-full text-xs ${
                            activity.source === 'kb' ? 'bg-green-100 text-green-800' :
                            activity.source === 'llm' ? 'bg-blue-100 text-blue-800' :
                            'bg-yellow-100 text-yellow-800'
                          }`}>
                            {activity.source.toUpperCase()}
                          </span>
                        </p>
                      </div>
                      <div className="text-xs text-gray-500">
                        {activity.responseTime}ms
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Empty State */}
      {!analytics && !loading && !error && chatbots.length === 0 && (
        <div className="bg-white shadow rounded-lg p-6">
          <div className="text-center py-12">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">No chatbots found</h3>
            <p className="mt-1 text-sm text-gray-500">
              Create your first chatbot to start seeing analytics.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}