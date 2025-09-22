'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { 
  RefreshCw, 
  AlertTriangle, 
  Sparkles, 
  TrendingUp, 
  Bot, 
  MessageSquare, 
  Users, 
  Zap,
  Plus,
  BarChart3,
  Database,
  Settings
} from 'lucide-react';
import { useAuth } from '@/lib/auth-wrapper';
import { useDashboard } from '@/lib/hooks/useDashboard';
import OnboardingModal from '@/components/OnboardingModal';
import ConversationModal from '@/components/ConversationModal';
import { StatsCards } from '@/components/dashboard/stats-cards';
import { ChatbotGrid } from '@/components/dashboard/chatbot-grid';
import { RecentActivity } from '@/components/dashboard/recent-activity';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default function DashboardPage() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [hasCheckedOnboarding, setHasCheckedOnboarding] = useState(false);
  const [selectedConversation, setSelectedConversation] = useState<{
    chatbotId: string;
    sessionId: string;
  } | null>(null);

  const {
    chatbots,
    recentConversations,
    loading,
    error,
    toggleChatbotStatus,
    getConversationDetails,
    refreshData,
  } = useDashboard();

  // Check for onboarding parameter
  useEffect(() => {
    if (!hasCheckedOnboarding && searchParams.get('onboarding') === 'true') {
      setHasCheckedOnboarding(true);
      setShowOnboarding(true);
      
      // Clean up URL
      const url = new URL(window.location.href);
      url.searchParams.delete('onboarding');
      window.history.replaceState({}, '', url.toString());
    }
  }, [searchParams, hasCheckedOnboarding]);

  const handleOnboardingComplete = (chatbotId: string) => {
    setShowOnboarding(false);
    refreshData();
  };

  const handleOnboardingClose = () => {
    setShowOnboarding(false);
  };

  const handleStatusToggle = async (chatbotId: string, currentStatus: boolean) => {
    const success = await toggleChatbotStatus(chatbotId, !currentStatus);
    if (success) {
      // Status updated successfully
    }
  };

  const handleViewConversation = (sessionId: string) => {
    const activeChatbot = chatbots.find(bot => bot.isActive);
    if (activeChatbot) {
      setSelectedConversation({
        chatbotId: activeChatbot.chatbotId,
        sessionId,
      });
    }
  };

  // Calculate stats
  const stats = {
    totalChatbots: chatbots.length,
    activeChatbots: chatbots.filter(bot => bot.isActive).length,
    totalConversations: recentConversations.length,
    totalMessages: recentConversations.reduce((sum, conv) => sum + conv.messageCount, 0),
    responseTime: "1.2s",
    uptime: "99.9%"
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto">
            <RefreshCw className="w-8 h-8 text-primary animate-spin" />
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-semibold">Loading Dashboard</h3>
            <p className="text-muted-foreground">Fetching your latest data...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold">
            <span className="gradient-text">Welcome back</span>
            <span className="text-foreground">, {user?.displayName || user?.email?.split('@')[0] || 'there'}!</span>
          </h1>
          <p className="text-muted-foreground">
            Here's what's happening with your AI assistants today.
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <Badge variant="secondary" className="glass border-white/20">
            <div className="w-2 h-2 bg-green-400 rounded-full mr-2 animate-pulse" />
            All Systems Operational
          </Badge>
          <Button 
            onClick={refreshData} 
            variant="outline" 
            size="sm"
            className="glass border-white/20 hover:bg-white/10"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <Card className="border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/50">
          <CardContent className="flex items-center space-x-2 pt-6">
            <AlertTriangle className="h-5 w-5 text-red-500" />
            <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
          </CardContent>
        </Card>
      )}

      {/* Stats Cards */}
      <StatsCards stats={stats} />

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Chatbots Section - Takes 2 columns */}
        <div className="lg:col-span-2">
          <ChatbotGrid 
            chatbots={chatbots}
            onToggleStatus={handleStatusToggle}
            onCreateNew={() => setShowOnboarding(true)}
          />
        </div>

        {/* Recent Activity - Takes 1 column */}
        <div className="lg:col-span-1">
          <RecentActivity 
            conversations={recentConversations}
            onViewConversation={handleViewConversation}
          />
        </div>
      </div>

      {/* Quick Actions */}
      <Card className="gradient-card border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <span>Quick Actions</span>
          </CardTitle>
          <CardDescription>
            Common tasks to help you get the most out of your chatbots
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Button 
              variant="outline" 
              className="h-auto p-4 flex flex-col items-center space-y-2 glass border-white/20 hover:bg-white/10"
              onClick={() => setShowOnboarding(true)}
            >
              <div className="w-8 h-8 bg-blue-500/10 rounded-lg flex items-center justify-center">
                <Plus className="h-4 w-4 text-blue-500" />
              </div>
              <div className="text-center">
                <div className="font-medium">Create Chatbot</div>
                <div className="text-xs text-muted-foreground">Add a new AI assistant</div>
              </div>
            </Button>
            
            <Button 
              variant="outline" 
              className="h-auto p-4 flex flex-col items-center space-y-2 glass border-white/20 hover:bg-white/10"
            >
              <div className="w-8 h-8 bg-green-500/10 rounded-lg flex items-center justify-center">
                <BarChart3 className="h-4 w-4 text-green-500" />
              </div>
              <div className="text-center">
                <div className="font-medium">View Analytics</div>
                <div className="text-xs text-muted-foreground">Check performance</div>
              </div>
            </Button>
            
            <Button 
              variant="outline" 
              className="h-auto p-4 flex flex-col items-center space-y-2 glass border-white/20 hover:bg-white/10"
            >
              <div className="w-8 h-8 bg-purple-500/10 rounded-lg flex items-center justify-center">
                <Database className="h-4 w-4 text-purple-500" />
              </div>
              <div className="text-center">
                <div className="font-medium">Knowledge Base</div>
                <div className="text-xs text-muted-foreground">Manage content</div>
              </div>
            </Button>
            
            <Button 
              variant="outline" 
              className="h-auto p-4 flex flex-col items-center space-y-2 glass border-white/20 hover:bg-white/10"
            >
              <div className="w-8 h-8 bg-orange-500/10 rounded-lg flex items-center justify-center">
                <Settings className="h-4 w-4 text-orange-500" />
              </div>
              <div className="text-center">
                <div className="font-medium">Settings</div>
                <div className="text-xs text-muted-foreground">Configure options</div>
              </div>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Modals */}
      <OnboardingModal
        isOpen={showOnboarding}
        onClose={handleOnboardingClose}
        onComplete={handleOnboardingComplete}
      />

      {selectedConversation && (
        <ConversationModal
          isOpen={true}
          onClose={() => setSelectedConversation(null)}
          chatbotId={selectedConversation.chatbotId}
          sessionId={selectedConversation.sessionId}
          onGetConversation={getConversationDetails}
        />
      )}
    </div>
  );
}