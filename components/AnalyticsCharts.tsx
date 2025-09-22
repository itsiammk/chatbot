'use client';

import { useMemo } from 'react';
import { AnalyticsData } from '@/lib/hooks/useAnalytics';

interface AnalyticsChartsProps {
  analytics: AnalyticsData;
}

export function AnalyticsCharts({ analytics }: AnalyticsChartsProps) {
  const chartData = useMemo(() => {
    // Prepare data for charts
    const dailyChartData = analytics.dailyStats.map(day => ({
      date: new Date(day._id.date).toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric' 
      }),
      totalChats: day.totalChats,
      kbResponses: day.kbResponses,
      llmResponses: day.llmResponses,
      fallbackRate: day.totalChats > 0 ? (day.fallbackCount / day.totalChats) * 100 : 0,
      avgResponseTime: Math.round(day.avgResponseTime || 0)
    }));

    const sourceData = analytics.sourceBreakdown.map(source => ({
      name: source._id === 'kb' ? 'Knowledge Base' : 
            source._id === 'llm' ? 'AI Generated' : 'Mixed',
      value: source.count,
      percentage: analytics.totalStats.totalChats > 0 
        ? (source.count / analytics.totalStats.totalChats) * 100 
        : 0
    }));

    const responseTimeData = analytics.responseTimeStats.map(bucket => {
      let label: string;
      if (typeof bucket._id === 'number') {
        if (bucket._id === 0) label = '0-500ms';
        else if (bucket._id === 500) label = '500ms-1s';
        else if (bucket._id === 1000) label = '1-2s';
        else if (bucket._id === 2000) label = '2-5s';
        else if (bucket._id === 5000) label = '5-10s';
        else if (bucket._id === 10000) label = '10s+';
        else label = 'Other';
      } else {
        label = String(bucket._id);
      }
      
      return {
        range: label,
        count: bucket.count,
        percentage: analytics.totalStats.totalChats > 0 
          ? (bucket.count / analytics.totalStats.totalChats) * 100 
          : 0
      };
    });

    return { dailyChartData, sourceData, responseTimeData };
  }, [analytics]);

  return (
    <div className="space-y-8">
      {/* Daily Chat Volume Chart */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Daily Chat Volume</h3>
        <div className="h-64">
          <SimpleBarChart 
            data={chartData.dailyChartData}
            xKey="date"
            yKey="totalChats"
            color="#3B82F6"
          />
        </div>
      </div>

      {/* Response Source Distribution */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Response Source Distribution</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="h-48">
            <SimplePieChart data={chartData.sourceData} />
          </div>
          <div className="space-y-3">
            {chartData.sourceData.map((item, index) => (
              <div key={item.name} className="flex items-center justify-between">
                <div className="flex items-center">
                  <div 
                    className="w-3 h-3 rounded-full mr-3"
                    style={{ backgroundColor: getSourceColor(index) }}
                  />
                  <span className="text-sm text-gray-700">{item.name}</span>
                </div>
                <div className="text-right">
                  <div className="text-sm font-medium text-gray-900">{item.value}</div>
                  <div className="text-xs text-gray-500">{item.percentage.toFixed(1)}%</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Fallback Rate Trend */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Fallback Rate Trend</h3>
        <div className="h-64">
          <SimpleLineChart 
            data={chartData.dailyChartData}
            xKey="date"
            yKey="fallbackRate"
            color="#EF4444"
            yAxisLabel="Fallback Rate (%)"
          />
        </div>
      </div>

      {/* Response Time Distribution */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Response Time Distribution</h3>
        <div className="space-y-3">
          {chartData.responseTimeData.map((item) => (
            <div key={item.range} className="flex items-center">
              <div className="w-20 text-sm text-gray-600">{item.range}</div>
              <div className="flex-1 mx-4">
                <div className="bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
              </div>
              <div className="w-16 text-right">
                <div className="text-sm font-medium text-gray-900">{item.count}</div>
                <div className="text-xs text-gray-500">{item.percentage.toFixed(1)}%</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Average Response Time Trend */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Average Response Time Trend</h3>
        <div className="h-64">
          <SimpleLineChart 
            data={chartData.dailyChartData}
            xKey="date"
            yKey="avgResponseTime"
            color="#10B981"
            yAxisLabel="Response Time (ms)"
          />
        </div>
      </div>
    </div>
  );
}

// Simple Bar Chart Component
function SimpleBarChart({ 
  data, 
  xKey, 
  yKey, 
  color = '#3B82F6' 
}: {
  data: Record<string, unknown>[];
  xKey: string;
  yKey: string;
  color?: string;
}) {
  const maxValue = Math.max(...data.map(d => d[yKey]));
  
  return (
    <div className="h-full flex items-end justify-between space-x-1 px-4 pb-8">
      {data.map((item, index) => (
        <div key={index} className="flex flex-col items-center flex-1">
          <div 
            className="w-full rounded-t transition-all duration-300 hover:opacity-80"
            style={{ 
              backgroundColor: color,
              height: `${maxValue > 0 ? (item[yKey] / maxValue) * 100 : 0}%`,
              minHeight: item[yKey] > 0 ? '4px' : '0px'
            }}
            title={`${item[xKey]}: ${item[yKey]}`}
          />
          <div className="text-xs text-gray-600 mt-2 text-center">
            {item[xKey]}
          </div>
        </div>
      ))}
    </div>
  );
}

// Simple Line Chart Component
function SimpleLineChart({ 
  data, 
  xKey, 
  yKey, 
  color = '#3B82F6',
  yAxisLabel = ''
}: {
  data: Record<string, unknown>[];
  xKey: string;
  yKey: string;
  color?: string;
  yAxisLabel?: string;
}) {
  const maxValue = Math.max(...data.map(d => d[yKey]));
  const minValue = Math.min(...data.map(d => d[yKey]));
  const range = maxValue - minValue;
  
  const points = data.map((item, index) => {
    const x = (index / (data.length - 1)) * 100;
    const y = range > 0 ? ((maxValue - item[yKey]) / range) * 80 + 10 : 50;
    return `${x},${y}`;
  }).join(' ');

  return (
    <div className="h-full relative">
      <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        <polyline
          fill="none"
          stroke={color}
          strokeWidth="0.5"
          points={points}
        />
        {data.map((item, index) => {
          const x = (index / (data.length - 1)) * 100;
          const y = range > 0 ? ((maxValue - item[yKey]) / range) * 80 + 10 : 50;
          return (
            <circle
              key={index}
              cx={x}
              cy={y}
              r="0.8"
              fill={color}
            >
              <title>{`${item[xKey]}: ${item[yKey]}${yAxisLabel ? ` ${yAxisLabel.replace(/[()]/g, '')}` : ''}`}</title>
            </circle>
          );
        })}
      </svg>
      <div className="absolute bottom-0 left-0 right-0 flex justify-between text-xs text-gray-600 px-2">
        {data.map((item, index) => (
          <span key={index} className={index % 2 === 0 ? '' : 'opacity-0'}>
            {item[xKey]}
          </span>
        ))}
      </div>
    </div>
  );
}

// Simple Pie Chart Component
function SimplePieChart({ data }: { data: Array<{ name: string; value: number; percentage: number }> }) {
  let cumulativePercentage = 0;
  
  return (
    <div className="h-full flex items-center justify-center">
      <svg className="w-32 h-32" viewBox="0 0 42 42">
        <circle
          cx="21"
          cy="21"
          r="15.915"
          fill="transparent"
          stroke="#E5E7EB"
          strokeWidth="3"
        />
        {data.map((item, index) => {
          const strokeDasharray = `${item.percentage} ${100 - item.percentage}`;
          const strokeDashoffset = -cumulativePercentage;
          cumulativePercentage += item.percentage;
          
          return (
            <circle
              key={item.name}
              cx="21"
              cy="21"
              r="15.915"
              fill="transparent"
              stroke={getSourceColor(index)}
              strokeWidth="3"
              strokeDasharray={strokeDasharray}
              strokeDashoffset={strokeDashoffset}
              transform="rotate(-90 21 21)"
            >
              <title>{`${item.name}: ${item.value} (${item.percentage.toFixed(1)}%)`}</title>
            </circle>
          );
        })}
      </svg>
    </div>
  );
}

function getSourceColor(index: number): string {
  const colors = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];
  return colors[index % colors.length];
}