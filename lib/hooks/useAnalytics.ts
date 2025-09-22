import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/lib/auth-wrapper';

export interface DailyStats {
  _id: { date: string };
  totalChats: number;
  kbResponses: number;
  llmResponses: number;
  mixedResponses: number;
  fallbackCount: number;
  avgResponseTime: number;
  avgConfidence: number;
}

export interface TotalStats {
  totalChats: number;
  uniqueSessions: number;
  kbResponses: number;
  llmResponses: number;
  mixedResponses: number;
  fallbackCount: number;
  fallbackRate: number;
  avgResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  avgConfidence: number;
  totalTokensUsed: number;
}

export interface SourceBreakdown {
  _id: 'kb' | 'llm' | 'mixed';
  count: number;
  avgResponseTime: number;
  avgConfidence: number;
}

export interface ResponseTimeStats {
  _id: string | number;
  count: number;
  avgResponseTime: number;
}

export interface RecentActivity {
  _id: string;
  userMessage: string;
  botResponse: string;
  source: 'kb' | 'llm' | 'mixed';
  responseTime: number;
  createdAt: string;
  sessionId: string;
}

export interface AnalyticsData {
  period: {
    start: string;
    end: string;
    days: number;
  };
  dailyStats: DailyStats[];
  totalStats: TotalStats;
  sourceBreakdown: SourceBreakdown[];
  responseTimeStats: ResponseTimeStats[];
  recentActivity: RecentActivity[];
}

export interface UseAnalyticsOptions {
  chatbotId?: string;
  period?: string; // days
  startDate?: string;
  endDate?: string;
  autoRefresh?: boolean;
  refreshInterval?: number; // milliseconds
}

export function useAnalytics(options: UseAnalyticsOptions = {}) {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    chatbotId,
    period = '30',
    startDate,
    endDate,
    autoRefresh = false,
    refreshInterval = 60000 // 1 minute
  } = options;

  const fetchAnalytics = useCallback(async (targetChatbotId?: string) => {
    if (!user || (!targetChatbotId && !chatbotId)) {
      return;
    }

    const id = targetChatbotId || chatbotId;
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (period) params.append('period', period);
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);

      const response = await fetch(
        `/api/analytics/${id}?${params.toString()}`,
        {
          headers: {
            'Authorization': `Bearer ${await user.getIdToken()}`,
          },
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch analytics');
      }

      const data = await response.json();
      setAnalytics(data.analytics);
    } catch (err) {
      console.error('Error fetching analytics:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch analytics');
    } finally {
      setLoading(false);
    }
  }, [user, chatbotId, period, startDate, endDate]);

  const exportAnalytics = useCallback(async (
    targetChatbotId?: string,
    format: 'csv' | 'json' = 'csv'
  ) => {
    if (!analytics || (!targetChatbotId && !chatbotId)) {
      return;
    }

    try {
      const id = targetChatbotId || chatbotId;
      let content: string;
      let filename: string;
      let mimeType: string;

      if (format === 'csv') {
        content = generateCSV(analytics);
        filename = `analytics-${id}-${new Date().toISOString().split('T')[0]}.csv`;
        mimeType = 'text/csv';
      } else {
        content = JSON.stringify(analytics, null, 2);
        filename = `analytics-${id}-${new Date().toISOString().split('T')[0]}.json`;
        mimeType = 'application/json';
      }

      // Create and trigger download
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      return true;
    } catch (err) {
      console.error('Error exporting analytics:', err);
      setError(err instanceof Error ? err.message : 'Failed to export analytics');
      return false;
    }
  }, [analytics, chatbotId]);

  const refreshAnalytics = useCallback(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  // Initial load
  useEffect(() => {
    if (user && chatbotId) {
      fetchAnalytics();
    }
  }, [user, chatbotId, fetchAnalytics]);

  // Auto refresh
  useEffect(() => {
    if (!autoRefresh || !chatbotId) return;

    const interval = setInterval(() => {
      fetchAnalytics();
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [autoRefresh, refreshInterval, chatbotId, fetchAnalytics]);

  return {
    analytics,
    loading,
    error,
    fetchAnalytics,
    exportAnalytics,
    refreshAnalytics,
  };
}

function generateCSV(analytics: AnalyticsData): string {
  const lines: string[] = [];
  
  // Header
  lines.push('Analytics Export');
  lines.push(`Period: ${analytics.period.start} to ${analytics.period.end}`);
  lines.push('');
  
  // Total Stats
  lines.push('Total Statistics');
  lines.push('Metric,Value');
  lines.push(`Total Chats,${analytics.totalStats.totalChats}`);
  lines.push(`Unique Sessions,${analytics.totalStats.uniqueSessions}`);
  lines.push(`Knowledge Base Responses,${analytics.totalStats.kbResponses}`);
  lines.push(`AI Responses,${analytics.totalStats.llmResponses}`);
  lines.push(`Mixed Responses,${analytics.totalStats.mixedResponses}`);
  lines.push(`Fallback Rate,${(analytics.totalStats.fallbackRate * 100).toFixed(2)}%`);
  lines.push(`Average Response Time,${analytics.totalStats.avgResponseTime}ms`);
  lines.push(`Average Confidence,${analytics.totalStats.avgConfidence}`);
  lines.push(`Total Tokens Used,${analytics.totalStats.totalTokensUsed}`);
  lines.push('');
  
  // Daily Stats
  lines.push('Daily Statistics');
  lines.push('Date,Total Chats,KB Responses,AI Responses,Mixed Responses,Fallback Count,Avg Response Time,Avg Confidence');
  analytics.dailyStats.forEach(day => {
    lines.push([
      day._id.date,
      day.totalChats,
      day.kbResponses,
      day.llmResponses,
      day.mixedResponses,
      day.fallbackCount,
      Math.round(day.avgResponseTime),
      day.avgConfidence?.toFixed(3) || 'N/A'
    ].join(','));
  });
  lines.push('');
  
  // Source Breakdown
  lines.push('Source Breakdown');
  lines.push('Source,Count,Avg Response Time,Avg Confidence');
  analytics.sourceBreakdown.forEach(source => {
    lines.push([
      source._id,
      source.count,
      Math.round(source.avgResponseTime),
      source.avgConfidence?.toFixed(3) || 'N/A'
    ].join(','));
  });
  
  return lines.join('\n');
}