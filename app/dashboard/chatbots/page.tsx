'use client';

import { useState } from 'react';
import { Plus, Search, Filter, MoreVertical, Power, Settings, Eye, Copy, ExternalLink, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth-wrapper';
import { useDashboard } from '@/lib/hooks/useDashboard';
import OnboardingModal from '@/components/OnboardingModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export default function ChatbotsPage() {
  const { user } = useAuth();
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingStates, setLoadingStates] = useState<Record<string, boolean>>({});

  const {
    chatbots,
    loading,
    error,
    toggleChatbotStatus,
    refreshData,
  } = useDashboard();

  const handleToggleStatus = async (chatbotId: string, currentStatus: boolean) => {
    setLoadingStates(prev => ({ ...prev, [chatbotId]: true }));
    await toggleChatbotStatus(chatbotId, currentStatus);
    setLoadingStates(prev => ({ ...prev, [chatbotId]: false }));
  };

  const handleOnboardingComplete = (chatbotId: string) => {
    setShowOnboarding(false);
    refreshData();
  };

  const filteredChatbots = chatbots.filter(chatbot =>
    chatbot.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    chatbot.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    chatbot.chatbotId.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-semibold">Loading Chatbots</h3>
            <p className="text-muted-foreground">Fetching your AI assistants...</p>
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
          <h1 className="text-3xl font-bold gradient-text">Your Chatbots</h1>
          <p className="text-muted-foreground">
            Manage and monitor your AI assistants
          </p>
        </div>
        <Button 
          onClick={() => setShowOnboarding(true)}
          className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg neon-blue"
        >
          <Plus className="mr-2 h-4 w-4" />
          Create New Chatbot
        </Button>
      </div>

      {/* Search and Filters */}
      <div className="flex items-center space-x-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search chatbots..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-background/50 border-border/50 focus:border-primary/50"
          />
        </div>
        <Button variant="outline" className="glass border-white/20 hover:bg-white/10">
          <Filter className="mr-2 h-4 w-4" />
          Filter
        </Button>
      </div>

      {/* Error Display */}
      {error && (
        <Card className="border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/50">
          <CardContent className="flex items-center space-x-2 pt-6">
            <div className="h-4 w-4 text-red-500">⚠️</div>
            <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
          </CardContent>
        </Card>
      )}

      {/* Chatbots Grid */}
      {filteredChatbots.length === 0 ? (
        <Card className="gradient-card border-border/50 text-center py-12">
          <CardContent className="space-y-4">
            <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto">
              <Plus className="w-8 h-8 text-primary" />
            </div>
            <div className="space-y-2">
              <CardTitle className="text-xl">
                {searchQuery ? 'No chatbots found' : 'No chatbots yet'}
              </CardTitle>
              <CardDescription className="max-w-sm mx-auto">
                {searchQuery 
                  ? `No chatbots match "${searchQuery}". Try a different search term.`
                  : 'Get started by creating your first AI-powered chatbot. It only takes a few minutes!'
                }
              </CardDescription>
            </div>
            {!searchQuery && (
              <Button 
                onClick={() => setShowOnboarding(true)}
                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg neon-blue"
              >
                <Plus className="mr-2 h-4 w-4" />
                Create Your First Chatbot
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredChatbots.map((chatbot) => (
            <Card 
              key={chatbot._id} 
              className="gradient-card border-border/50 hover:shadow-lg transition-all duration-300 hover:-translate-y-1 group relative overflow-hidden"
            >
              {/* Status indicator */}
              <div className={`absolute top-0 left-0 w-full h-1 ${
                chatbot.isActive ? 'bg-gradient-to-r from-green-500 to-emerald-500' : 'bg-gray-300 dark:bg-gray-600'
              }`} />
              
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-3">
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={chatbot.branding.avatarUrl} />
                      <AvatarFallback 
                        className="text-white font-semibold"
                        style={{ backgroundColor: chatbot.branding.color }}
                      >
                        {chatbot.branding.botName?.[0] || chatbot.name[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-lg font-semibold truncate">
                        {chatbot.name}
                      </CardTitle>
                      <CardDescription className="text-xs text-muted-foreground">
                        ID: {chatbot.chatbotId}
                      </CardDescription>
                    </div>
                  </div>
                  
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="glass border-white/20 backdrop-blur-xl">
                      <DropdownMenuItem>
                        <Eye className="mr-2 h-4 w-4" />
                        View Details
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        <Settings className="mr-2 h-4 w-4" />
                        Settings
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        <Copy className="mr-2 h-4 w-4" />
                        Copy Embed Code
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        <ExternalLink className="mr-2 h-4 w-4" />
                        Test Widget
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-red-600">
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {chatbot.description}
                </p>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-4 text-center">
                  <div className="space-y-1">
                    <div className="text-lg font-semibold">0</div>
                    <div className="text-xs text-muted-foreground">Conversations</div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-lg font-semibold">0</div>
                    <div className="text-xs text-muted-foreground">Messages</div>
                  </div>
                </div>

                {/* Status and Toggle */}
                <div className="flex items-center justify-between pt-2 border-t border-border/50">
                  <div className="flex items-center space-x-2">
                    <Badge 
                      variant={chatbot.isActive ? "default" : "secondary"}
                      className={chatbot.isActive 
                        ? "bg-green-500/10 text-green-600 border-green-500/20" 
                        : "bg-gray-500/10 text-gray-600 border-gray-500/20"
                      }
                    >
                      {chatbot.isActive ? 'Live' : 'Offline'}
                    </Badge>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Switch
                      checked={chatbot.isActive}
                      onCheckedChange={() => handleToggleStatus(chatbot.chatbotId, chatbot.isActive)}
                      disabled={loadingStates[chatbot.chatbotId]}
                      className="data-[state=checked]:bg-green-500"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Onboarding Modal */}
      <OnboardingModal
        isOpen={showOnboarding}
        onClose={() => setShowOnboarding(false)}
        onComplete={handleOnboardingComplete}
      />
    </div>
  );
}