'use client';

import { useState, useEffect } from 'react';
import { ExclamationTriangleIcon, ChartBarIcon, CurrencyDollarIcon } from '@heroicons/react/24/outline';

interface UsageStats {
  chatbots: number;
  knowledgeItems: number;
  chatsThisMonth: number;
  geminiCallsThisMonth: number;
  geminiTokensThisMonth: number;
  estimatedCostThisMonth: number;
}

interface PlanLimits {
  maxChatbots: number;
  maxKnowledgeItems: number;
  maxChatsPerMonth: number;
  geminiCallsPerMonth: number;
}

interface UsageData {
  usage: UsageStats;
  limits: PlanLimits;
  percentages: {
    chatbots: number;
    knowledgeItems: number;
    chatsThisMonth: number;
    geminiCallsThisMonth: number;
  };
  recommendations: {
    shouldUpgrade: boolean;
    reasons: string[];
    recommendedPlan: string;
  };
  plan: string;
}

interface CostData {
  costSummary: {
    thisMonth: {
      totalCost: number;
      apiCalls: number;
      totalTokens: number;
    };
    projectedMonthly: number;
    costPerChat: number;
  };
  alerts: Array<{
    type: 'warning' | 'critical';
    message: string;
  }>;
  budgetStatus: 'safe' | 'warning' | 'critical';
  optimizationTips: string[];
}

export default function UsageMonitor() {
  const [usageData, setUsageData] = useState<UsageData | null>(null);
  const [costData, setCostData] = useState<CostData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'usage' | 'costs'>('usage');

  useEffect(() => {
    fetchUsageData();
    fetchCostData();
  }, []);

  const fetchUsageData = async () => {
    try {
      const response = await fetch('/api/usage');
      if (!response.ok) {
        throw new Error('Failed to fetch usage data');
      }
      const data = await response.json();
      setUsageData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    }
  };

  const fetchCostData = async () => {
    try {
      const response = await fetch('/api/usage/costs');
      if (!response.ok) {
        throw new Error('Failed to fetch cost data');
      }
      const data = await response.json();
      setCostData(data);
    } catch (err) {
      console.error('Error fetching cost data:', err);
      // Cost data is optional, don't set error state
    } finally {
      setLoading(false);
    }
  };

  const formatLimit = (limit: number): string => {
    return limit === -1 ? 'Unlimited' : limit.toLocaleString();
  };

  const getUsageColor = (percentage: number): string => {
    if (percentage >= 90) return 'text-red-600 bg-red-100';
    if (percentage >= 75) return 'text-yellow-600 bg-yellow-100';
    return 'text-green-600 bg-green-100';
  };

  const getBudgetStatusColor = (status: string): string => {
    switch (status) {
      case 'critical': return 'text-red-600 bg-red-100';
      case 'warning': return 'text-yellow-600 bg-yellow-100';
      default: return 'text-green-600 bg-green-100';
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="space-y-3">
            <div className="h-3 bg-gray-200 rounded"></div>
            <div className="h-3 bg-gray-200 rounded w-5/6"></div>
            <div className="h-3 bg-gray-200 rounded w-4/6"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <div className="flex">
          <ExclamationTriangleIcon className="h-5 w-5 text-red-400" />
          <div className="ml-3">
            <h3 className="text-sm font-medium text-red-800">Error loading usage data</h3>
            <p className="text-sm text-red-700 mt-1">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (!usageData) {
    return null;
  }

  return (
    <div className="bg-white rounded-lg shadow">
      {/* Tab Navigation */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex">
          <button
            onClick={() => setActiveTab('usage')}
            className={`py-2 px-4 border-b-2 font-medium text-sm ${
              activeTab === 'usage'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <ChartBarIcon className="h-4 w-4 inline mr-2" />
            Usage & Limits
          </button>
          {costData && (
            <button
              onClick={() => setActiveTab('costs')}
              className={`py-2 px-4 border-b-2 font-medium text-sm ${
                activeTab === 'costs'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <CurrencyDollarIcon className="h-4 w-4 inline mr-2" />
              Cost Monitoring
            </button>
          )}
        </nav>
      </div>

      <div className="p-6">
        {activeTab === 'usage' && (
          <div className="space-y-6">
            {/* Plan Info */}
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-gray-900">
                Current Plan: <span className="capitalize text-blue-600">{usageData.plan}</span>
              </h3>
              {usageData.recommendations.shouldUpgrade && (
                <button className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700">
                  Upgrade to {usageData.recommendations.recommendedPlan}
                </button>
              )}
            </div>

            {/* Usage Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Chatbots */}
              <div className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">Chatbots</span>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getUsageColor(usageData.percentages.chatbots)}`}>
                    {usageData.percentages.chatbots}%
                  </span>
                </div>
                <div className="text-2xl font-bold text-gray-900">
                  {usageData.usage.chatbots} / {formatLimit(usageData.limits.maxChatbots)}
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                  <div
                    className={`h-2 rounded-full ${
                      usageData.percentages.chatbots >= 90 ? 'bg-red-500' :
                      usageData.percentages.chatbots >= 75 ? 'bg-yellow-500' : 'bg-green-500'
                    }`}
                    style={{ width: `${Math.min(usageData.percentages.chatbots, 100)}%` }}
                  ></div>
                </div>
              </div>

              {/* Knowledge Items */}
              <div className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">Knowledge Items</span>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getUsageColor(usageData.percentages.knowledgeItems)}`}>
                    {usageData.percentages.knowledgeItems}%
                  </span>
                </div>
                <div className="text-2xl font-bold text-gray-900">
                  {usageData.usage.knowledgeItems} / {formatLimit(usageData.limits.maxKnowledgeItems)}
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                  <div
                    className={`h-2 rounded-full ${
                      usageData.percentages.knowledgeItems >= 90 ? 'bg-red-500' :
                      usageData.percentages.knowledgeItems >= 75 ? 'bg-yellow-500' : 'bg-green-500'
                    }`}
                    style={{ width: `${Math.min(usageData.percentages.knowledgeItems, 100)}%` }}
                  ></div>
                </div>
              </div>

              {/* Monthly Chats */}
              <div className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">Chats This Month</span>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getUsageColor(usageData.percentages.chatsThisMonth)}`}>
                    {usageData.percentages.chatsThisMonth}%
                  </span>
                </div>
                <div className="text-2xl font-bold text-gray-900">
                  {usageData.usage.chatsThisMonth} / {formatLimit(usageData.limits.maxChatsPerMonth)}
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                  <div
                    className={`h-2 rounded-full ${
                      usageData.percentages.chatsThisMonth >= 90 ? 'bg-red-500' :
                      usageData.percentages.chatsThisMonth >= 75 ? 'bg-yellow-500' : 'bg-green-500'
                    }`}
                    style={{ width: `${Math.min(usageData.percentages.chatsThisMonth, 100)}%` }}
                  ></div>
                </div>
              </div>

              {/* AI Responses */}
              <div className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">AI Responses</span>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getUsageColor(usageData.percentages.geminiCallsThisMonth)}`}>
                    {usageData.percentages.geminiCallsThisMonth}%
                  </span>
                </div>
                <div className="text-2xl font-bold text-gray-900">
                  {usageData.usage.geminiCallsThisMonth} / {formatLimit(usageData.limits.geminiCallsPerMonth)}
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                  <div
                    className={`h-2 rounded-full ${
                      usageData.percentages.geminiCallsThisMonth >= 90 ? 'bg-red-500' :
                      usageData.percentages.geminiCallsThisMonth >= 75 ? 'bg-yellow-500' : 'bg-green-500'
                    }`}
                    style={{ width: `${Math.min(usageData.percentages.geminiCallsThisMonth, 100)}%` }}
                  ></div>
                </div>
              </div>
            </div>

            {/* Upgrade Recommendations */}
            {usageData.recommendations.shouldUpgrade && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <div className="flex">
                  <ExclamationTriangleIcon className="h-5 w-5 text-yellow-400" />
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-yellow-800">Upgrade Recommended</h3>
                    <div className="mt-2 text-sm text-yellow-700">
                      <ul className="list-disc list-inside space-y-1">
                        {usageData.recommendations.reasons.map((reason, index) => (
                          <li key={index}>{reason}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="mt-3">
                      <button className="bg-yellow-600 text-white px-3 py-1 rounded text-sm font-medium hover:bg-yellow-700">
                        Upgrade to {usageData.recommendations.recommendedPlan}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'costs' && costData && (
          <div className="space-y-6">
            {/* Cost Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="border rounded-lg p-4">
                <div className="text-sm font-medium text-gray-700 mb-1">This Month</div>
                <div className="text-2xl font-bold text-gray-900">
                  ${costData.costSummary.thisMonth.totalCost.toFixed(3)}
                </div>
                <div className="text-xs text-gray-500">
                  {costData.costSummary.thisMonth.apiCalls} API calls
                </div>
              </div>

              <div className="border rounded-lg p-4">
                <div className="text-sm font-medium text-gray-700 mb-1">Projected Monthly</div>
                <div className="text-2xl font-bold text-gray-900">
                  ${costData.costSummary.projectedMonthly.toFixed(2)}
                </div>
                <div className="text-xs text-gray-500">Based on current usage</div>
              </div>

              <div className="border rounded-lg p-4">
                <div className="text-sm font-medium text-gray-700 mb-1">Cost per Chat</div>
                <div className="text-2xl font-bold text-gray-900">
                  ${costData.costSummary.costPerChat.toFixed(4)}
                </div>
                <div className="text-xs text-gray-500">Average this month</div>
              </div>
            </div>

            {/* Budget Status */}
            <div className={`rounded-lg p-4 ${getBudgetStatusColor(costData.budgetStatus)}`}>
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  {costData.budgetStatus === 'critical' ? (
                    <ExclamationTriangleIcon className="h-5 w-5" />
                  ) : costData.budgetStatus === 'warning' ? (
                    <ExclamationTriangleIcon className="h-5 w-5" />
                  ) : (
                    <ChartBarIcon className="h-5 w-5" />
                  )}
                </div>
                <div className="ml-3">
                  <h3 className="text-sm font-medium">
                    Budget Status: {costData.budgetStatus.charAt(0).toUpperCase() + costData.budgetStatus.slice(1)}
                  </h3>
                </div>
              </div>
            </div>

            {/* Cost Alerts */}
            {costData.alerts.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium text-gray-900">Cost Alerts</h4>
                {costData.alerts.map((alert, index) => (
                  <div
                    key={index}
                    className={`p-3 rounded-md ${
                      alert.type === 'critical' ? 'bg-red-50 text-red-700' : 'bg-yellow-50 text-yellow-700'
                    }`}
                  >
                    {alert.message}
                  </div>
                ))}
              </div>
            )}

            {/* Optimization Tips */}
            {costData.optimizationTips.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-900 mb-2">Cost Optimization Tips</h4>
                <ul className="space-y-1 text-sm text-gray-600">
                  {costData.optimizationTips.map((tip, index) => (
                    <li key={index} className="flex items-start">
                      <span className="text-blue-500 mr-2">•</span>
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}